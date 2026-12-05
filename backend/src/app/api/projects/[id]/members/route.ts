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
