import { NextRequest } from "next/server";
import { z } from "zod";
import { hashPassword } from "@/lib/auth/password";
import { prisma } from "@/lib/db/prisma";
import { requireApiAuth } from "@/middleware/auth-guard";
import { recordAuditLog } from "@/modules/audit/services/audit.service";
import { apiError, apiSuccess } from "@/utils/api-response";
import { ForbiddenError, NotFoundError } from "@/utils/errors";
import { extractRequestMetadata } from "@/utils/request";
import { passwordPolicySchema } from "@/validators/common";

const superAdminSetPasswordSchema = z.object({
  newPassword: passwordPolicySchema,
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireApiAuth();
    if (actor.role !== "SUPER_ADMIN") {
      throw new ForbiddenError(
        "Only Super Admin can reset passwords for system accounts."
      );
    }

    const { id } = await context.params;
    const body = await request.json();
    const { newPassword } = superAdminSetPasswordSchema.parse(body);

    const target = await prisma.user.findUnique({
      where: { id },
      select: { id: true, email: true, role: { select: { code: true } } },
    });
    if (!target) {
      throw new NotFoundError("User account not found.");
    }

    const passwordHash = await hashPassword(newPassword);
    const meta = extractRequestMetadata(request);

    await prisma.user.update({
      where: { id },
      data: {
        passwordHash,
        passwordChangedAt: new Date(),
        mustChangePassword: false,
      },
    });

    await recordAuditLog({
      actorUserId: actor.id,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: "PASSWORD_RESET_COMPLETE",
      entityType: "User",
      entityId: target.id,
      summary: `Super Admin updated password for ${target.email} (${target.role.code})`,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return apiSuccess(
      { updated: true, userId: target.id, email: target.email },
      { message: `Password updated for ${target.email}` }
    );
  } catch (error) {
    return apiError(error);
  }
}
