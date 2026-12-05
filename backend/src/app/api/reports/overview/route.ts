import { requireApiPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { apiSuccess, apiError } from "@/utils/api-response";
import { getReportsOverview } from "@/modules/reports/services/reports.service";

export async function GET() {
  try {
    await requireApiPermission(PERMISSIONS.DASHBOARD_VIEW);
    const data = await getReportsOverview();
    return apiSuccess(data);
  } catch (error) {
    return apiError(error);
  }
}
