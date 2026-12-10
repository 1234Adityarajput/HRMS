import { prisma } from "@/lib/db/prisma";
import {
  generateSecureToken,
  hashPassword,
  hashToken,
  verifyPassword,
} from "@/lib/auth/password";
import {
  changePasswordSchema,
  forgotPasswordSchema,
  loginCredentialsSchema,
  resetPasswordSchema,
} from "@/modules/auth/schemas/auth.schema";
import {
  recordAuditLog,
  recordLoginActivity,
} from "@/modules/audit/services/audit.service";
import {
  findActiveUserByEmail,
  findUserForAuthentication,
  updateUserLastLogin,
} from "@/repositories/user.repository";
import { BadRequestError, UnauthorizedError } from "@/utils/errors";
import { AUTH_RATE_LIMIT, rateLimiter } from "@/utils/rate-limit";
import type { AuthenticatedUser } from "@/types/auth";

export interface RequestMetadata {
  ipAddress?: string | null;
  userAgent?: string | null;
}

export async function authenticateCredentials(
  rawEmail: unknown,
  rawPassword: unknown,
  meta: RequestMetadata = {},
  rawRememberMe?: unknown
): Promise<(AuthenticatedUser & { rememberMe: boolean }) | null> {
  const parsed = loginCredentialsSchema.safeParse({
    email: rawEmail,
    password: rawPassword,
    rememberMe: rawRememberMe,
  });

  if (!parsed.success) {
    return null;
  }

  const { email, password, rememberMe } = parsed.data;
  const rateKey = `auth:login:${email}:${meta.ipAddress ?? "unknown"}`;
  const limit = rateLimiter.check(rateKey, AUTH_RATE_LIMIT);

  if (!limit.allowed) {
    await recordLoginActivity({
      email,
      status: "FAILED_RATE_LIMITED",
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      failureReason: "Exceeded login attempt threshold",
    });
    return null;
  }

  const user = await findUserForAuthentication(email);

  if (!user) {
    await recordLoginActivity({
      email,
      status: "FAILED_INVALID_CREDENTIALS",
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      failureReason: "Account not found",
    });
    return null;
  }

  const isPasswordValid = await verifyPassword(password, user.passwordHash);
  if (!isPasswordValid) {
    await Promise.all([
      recordLoginActivity({
        userId: user.id,
        email,
        status: "FAILED_INVALID_CREDENTIALS",
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        failureReason: "Invalid password",
      }),
      recordAuditLog({
        actorUserId: user.id,
        actorEmail: user.email,
        actorRole: user.role.code,
        action: "LOGIN_FAILURE",
        entityType: "User",
        entityId: user.id,
        summary: `Failed login attempt for ${user.email}`,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      }),
    ]);
    return null;
  }

  if (user.status !== "ACTIVE") {
    await Promise.all([
      recordLoginActivity({
        userId: user.id,
        email,
        status: "FAILED_INACTIVE_ACCOUNT",
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        failureReason: `Account status is ${user.status}`,
      }),
      recordAuditLog({
        actorUserId: user.id,
        actorEmail: user.email,
        actorRole: user.role.code,
        action: "LOGIN_FAILURE",
        entityType: "User",
        entityId: user.id,
        summary: `Blocked login for non-active account (${user.status})`,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      }),
    ]);
    return null;
  }

  rateLimiter.reset(rateKey);

  await Promise.all([
    updateUserLastLogin(user.id),
    recordLoginActivity({
      userId: user.id,
      email: user.email,
      status: "SUCCESS",
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    }),
    recordAuditLog({
      actorUserId: user.id,
      actorEmail: user.email,
      actorRole: user.role.code,
      action: "LOGIN_SUCCESS",
      entityType: "User",
      entityId: user.id,
      summary: `User ${user.email} signed in successfully`,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    }),
  ]);

  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role.code,
    status: user.status,
    employeeId: user.employee?.id ?? null,
    mustChangePassword: user.mustChangePassword,
    rememberMe,
  };
}

export async function requestPasswordReset(
  emailInput: string,
  meta: RequestMetadata = {}
): Promise<{ accepted: true }> {
  const { email } = forgotPasswordSchema.parse({ email: emailInput });

  const rateKey = `auth:reset:${email}:${meta.ipAddress ?? "unknown"}`;
  rateLimiter.assertAllowed(rateKey, AUTH_RATE_LIMIT);

  const user = await findActiveUserByEmail(email);

  if (!user || user.status !== "ACTIVE") {
    return { accepted: true };
  }

  const rawToken = generateSecureToken(32);
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + 30 * 60 * 1000);

  await prisma.$transaction([
    prisma.passwordResetToken.updateMany({
      where: { userId: user.id, usedAt: null },
      data: { usedAt: new Date() },
    }),
    prisma.passwordResetToken.create({
      data: {
        userId: user.id,
        tokenHash,
        expiresAt,
      },
    }),
  ]);

  await recordAuditLog({
    actorUserId: user.id,
    actorEmail: user.email,
    actorRole: user.role.code,
    action: "PASSWORD_RESET_REQUEST",
    entityType: "User",
    entityId: user.id,
    summary: `Password reset token generated for ${user.email}`,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });

  return { accepted: true };
}

export async function changePasswordWithVerification(
  rawInput: unknown,
  meta: RequestMetadata = {}
): Promise<{ changed: true }> {
  const parsed = changePasswordSchema.parse(rawInput);

  const rateKey = `auth:change:${parsed.email}:${meta.ipAddress ?? "unknown"}`;
  rateLimiter.assertAllowed(rateKey, AUTH_RATE_LIMIT);

  const user = await findUserForAuthentication(parsed.email);
  if (!user || user.status !== "ACTIVE") {
    throw new UnauthorizedError("Invalid work email or current password.");
  }

  const oldValid = await verifyPassword(parsed.oldPassword, user.passwordHash);
  if (!oldValid) {
    throw new UnauthorizedError("Current password is incorrect.");
  }

  const newHash = await hashPassword(parsed.newPassword);

  await prisma.$transaction([
    prisma.user.update({
      where: { id: user.id },
      data: {
        passwordHash: newHash,
        mustChangePassword: false,
        passwordChangedAt: new Date(),
      },
    }),
    prisma.auditLog.create({
      data: {
        actorUserId: user.id,
        actorEmail: user.email,
        actorRole: user.role.code,
        action: "PASSWORD_RESET_COMPLETE",
        entityType: "User",
        entityId: user.id,
        summary: `User ${user.email} (${user.role.code}) changed their password`,
        ipAddress: meta.ipAddress ?? null,
        userAgent: meta.userAgent ?? null,
      },
    }),
  ]);

  return { changed: true };
}

export async function completePasswordReset(
  input: { token: string; newPassword: string },
  meta: RequestMetadata = {}
): Promise<{ reset: true }> {
  const { token, newPassword } = resetPasswordSchema.parse(input);
  const tokenHash = hashToken(token);

  const resetRecord = await prisma.passwordResetToken.findUnique({
    where: { tokenHash },
    include: {
      user: {
        select: {
          id: true,
          email: true,
          status: true,
          role: { select: { code: true } },
        },
      },
    },
  });

  if (
    !resetRecord ||
    resetRecord.usedAt !== null ||
    resetRecord.expiresAt.getTime() <= Date.now()
  ) {
    throw new BadRequestError("Password reset token is invalid or has expired");
  }

  if (resetRecord.user.status !== "ACTIVE") {
    throw new BadRequestError("Account is not active");
  }

  const passwordHash = await hashPassword(newPassword);
  const now = new Date();

  await prisma.$transaction([
    prisma.user.update({
      where: { id: resetRecord.user.id },
      data: {
        passwordHash,
        passwordChangedAt: now,
        mustChangePassword: false,
      },
    }),
    prisma.passwordResetToken.update({
      where: { id: resetRecord.id },
      data: { usedAt: now },
    }),
  ]);

  await recordAuditLog({
    actorUserId: resetRecord.user.id,
    actorEmail: resetRecord.user.email,
    actorRole: resetRecord.user.role.code,
    action: "PASSWORD_RESET_COMPLETE",
    entityType: "User",
    entityId: resetRecord.user.id,
    summary: `Password reset completed for ${resetRecord.user.email}`,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });

  return { reset: true };
}
