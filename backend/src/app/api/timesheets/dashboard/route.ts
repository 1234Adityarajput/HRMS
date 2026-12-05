import { requireApiPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { apiSuccess, apiError } from "@/utils/api-response";
import { getTimesheetDashboard } from "@/modules/timesheets/services/timesheet-reports.service";

export async function GET() {
  try {
    const actor = await requireApiPermission(PERMISSIONS.TIMESHEET_SELF);
    const data = await getTimesheetDashboard(actor);
    return apiSuccess(data);
  } catch (error) {
    return apiError(error);
  }
}
