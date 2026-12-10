import { isFullAccessRole } from "@/types/auth";
import { NextRequest } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requireApiAuth } from "@/middleware/auth-guard";
import { apiError, apiSuccess } from "@/utils/api-response";
import { ForbiddenError } from "@/utils/errors";

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireApiAuth();
    if (!isFullAccessRole(actor.role) && actor.role !== "MANAGER") {
      throw new ForbiddenError("Admin or Manager access required.");
    }
    const { id } = await context.params;
    await prisma.companyDocument.delete({ where: { id } });
    return apiSuccess({ deleted: true, id }, { message: "Company document deleted" });
  } catch (error) {
    return apiError(error);
  }
}
