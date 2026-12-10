import { isFullAccessRole } from "@/types/auth";
import { NextRequest } from "next/server";
import { requireApiPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { apiSuccess, apiError } from "@/utils/api-response";
import { getProjectDashboard } from "@/modules/projects/services/project-analytics.service";

export async function GET(request: NextRequest) {
  try {
    const actor = await requireApiPermission(PERMISSIONS.PROJECT_READ);

    const data = await getProjectDashboard(actor);
    return apiSuccess(data);
  } catch (error) {
    return apiError(error);
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { requireApiAuth } = await import("@/middleware/auth-guard");
    const actor = await requireApiAuth();
    if (!isFullAccessRole(actor.role) && actor.role !== "MANAGER") {
      return apiError(new Error("Forbidden: Admin or Manager access required"));
    }
    const { id } = await context.params;
    const { prisma } = await import("@/lib/db/prisma");
    await prisma.project.delete({ where: { id } });
    return apiSuccess({ deleted: true, id }, { message: "Project deleted" });
  } catch (error) {
    return apiError(error);
  }
}
