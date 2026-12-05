import { NextRequest } from "next/server";
import { requireApiPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { apiSuccess, apiError } from "@/utils/api-response";
import { getEmployeeWorkload } from "@/modules/projects/services/project-analytics.service";

export async function GET(request: NextRequest) {
  try {
    const actor = await requireApiPermission(PERMISSIONS.WORKLOAD_READ);

    const { searchParams } = new URL(request.url);
    const workload = await getEmployeeWorkload(actor, {
      departmentId: searchParams.get("departmentId") ?? undefined,
    });
    return apiSuccess(workload);
  } catch (error) {
    return apiError(error);
  }
}
