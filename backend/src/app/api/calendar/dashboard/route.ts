import { requireApiPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { apiSuccess, apiError } from "@/utils/api-response";
import { getCalendarDashboard } from "@/modules/calendar/services/calendar.service";

export async function GET() {
  try {
    const actor = await requireApiPermission(PERMISSIONS.CALENDAR_READ);
    const data = await getCalendarDashboard(actor);
    return apiSuccess(data);
  } catch (error) {
    return apiError(error);
  }
}
