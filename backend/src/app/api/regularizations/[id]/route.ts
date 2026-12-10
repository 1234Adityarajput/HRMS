import { isFullAccessRole } from "@/types/auth";
import { NextRequest } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requireApiAuth } from "@/middleware/auth-guard";
import { apiError, apiSuccess } from "@/utils/api-response";
import { ForbiddenError, NotFoundError } from "@/utils/errors";

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireApiAuth();
    const { id } = await context.params;

    const existing = await prisma.attendanceRegularization.findUnique({
      where: { id },
      select: { id: true, employeeId: true, status: true },
    });
    if (!existing) {
      throw new NotFoundError("Regularization request not found.");
    }

    const isPrivileged = isFullAccessRole(actor.role) || actor.role === "MANAGER";
    const isOwnerPending =
      actor.employeeId === existing.employeeId && existing.status === "PENDING";

    if (!isPrivileged && !isOwnerPending) {
      throw new ForbiddenError("You cannot delete this regularization request.");
    }

    await prisma.attendanceRegularization.delete({ where: { id } });
    return apiSuccess(
      { deleted: true, id },
      { message: "Regularization request deleted" }
    );
  } catch (error) {
    return apiError(error);
  }
}
