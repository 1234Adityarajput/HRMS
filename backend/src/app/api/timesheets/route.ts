import { NextRequest } from "next/server";
import { requireApiPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { apiSuccess, apiError } from "@/utils/api-response";
import { listTimesheets } from "@/modules/timesheets/services/timesheet.service";

export async function GET(request: NextRequest) {
  try {
    const actor = await requireApiPermission(PERMISSIONS.TIMESHEET_SELF);
    const { searchParams } = new URL(request.url);
    const data = await listTimesheets(actor, {
      status: searchParams.get("status") ?? undefined,
      employeeId: searchParams.get("employeeId") ?? undefined,
    });
    return apiSuccess(data);
  } catch (error) {
    return apiError(error);
  }
}
