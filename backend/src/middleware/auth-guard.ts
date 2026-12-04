import { auth } from "@/auth";
import { prisma } from "@/lib/db/prisma";
import {
  assertRole,
  hasPermission,
  type PermissionCode,
} from "@/lib/permissions/rbac";
import { checkRoleHasDbPermission } from "@/repositories/role.repository";
import type { AuthenticatedUser, SystemRole } from "@/types/auth";
import { ForbiddenError, UnauthorizedError } from "@/utils/errors";

export async function getServerSessionUser(): Promise<AuthenticatedUser | null> {
  const session = await auth();
  if (!session?.user?.id) {
    return null;
  }

  // Re-verify live user status & role from PostgreSQL so deactivated users are rejected immediately
  try {
    const liveUser = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: {
        id: true,
        email: true,
        name: true,
        status: true,
        mustChangePassword: true,
        role: { select: { code: true } },
        employee: { select: { id: true } },
      },
    });

    if (!liveUser) {
      return null;
    }

    return {
      id: liveUser.id,
      email: liveUser.email,
      name: liveUser.name,
      role: liveUser.role.code,
      status: liveUser.status,
      employeeId: liveUser.employee?.id ?? null,
      mustChangePassword: liveUser.mustChangePassword,
    };
  } catch {
    return {
      id: session.user.id,
      email: session.user.email,
      name: session.user.name,
      role: session.user.role,
      status: session.user.status,
      employeeId: session.user.employeeId ?? null,
      mustChangePassword: session.user.mustChangePassword ?? false,
    };
  }
}

export async function requireApiAuth(): Promise<AuthenticatedUser> {
  const user = await getServerSessionUser();
  if (!user) {
    throw new UnauthorizedError("Authentication required");
  }
  if (user.status !== "ACTIVE") {
    throw new ForbiddenError("Your account is not active");
  }
  return user;
}

export async function requireApiRole(
  allowedRoles: readonly SystemRole[]
): Promise<AuthenticatedUser> {
  const user = await requireApiAuth();
  assertRole(user.role, allowedRoles);
  return user;
}

export async function requireApiPermission(
  permission: PermissionCode
): Promise<AuthenticatedUser> {
  const user = await requireApiAuth();

  const dbAllowed = await checkRoleHasDbPermission(user.role, permission);
  const allowed =
    dbAllowed !== null ? dbAllowed : hasPermission(user.role, permission);

  if (!allowed) {
    throw new ForbiddenError(`Missing required permission: ${permission}`);
  }

  return user;
}
