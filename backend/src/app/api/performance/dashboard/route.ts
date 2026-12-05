import { requireApiPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { apiSuccess, apiError } from "@/utils/api-response";
import { getPerformanceDashboard } from "@/modules/performance/services/performance.service";

export async function GET() {
  try {
    const actor = await requireApiPermission(PERMISSIONS.PERFORMANCE_SELF);
    const data = await getPerformanceDashboard(actor);
    return apiSuccess(data);
  } catch (error) {
    return apiError(error);
  }
}
