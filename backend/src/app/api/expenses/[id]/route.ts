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
    const claim = await prisma.expenseClaim.findUnique({
      where: { id },
      select: { id: true, employeeId: true },
    });
    if (!claim) throw new NotFoundError("Expense claim not found.");
    const isPrivileged = isFullAccessRole(actor.role) || actor.role === "MANAGER";
    if (!isPrivileged && claim.employeeId !== actor.employeeId) {
      throw new ForbiddenError("You cannot delete this expense claim.");
    }
    await prisma.expenseClaim.delete({ where: { id } });
    return apiSuccess({ deleted: true, id }, { message: "Expense claim deleted" });
  } catch (error) {
    return apiError(error);
  }
}
