import { NextRequest } from "next/server";
import { requireApiPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { apiSuccess, apiError } from "@/utils/api-response";
import { getAttendanceReconciliation } from "@/modules/timesheets/services/timesheet-reports.service";

export async function GET(request: NextRequest) {
  try {
    const actor = await requireApiPermission(PERMISSIONS.TIMESHEET_SELF);
    const { searchParams } = new URL(request.url);
    const data = await getAttendanceReconciliation(actor, {
      startDate: searchParams.get("startDate") ?? undefined,
      endDate: searchParams.get("endDate") ?? undefined,
      employeeId: searchParams.get("employeeId") ?? undefined,
    });
    return apiSuccess(data);
  } catch (error) {
    return apiError(error);
  }
}
