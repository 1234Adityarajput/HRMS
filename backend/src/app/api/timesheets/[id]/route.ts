import { NextRequest } from "next/server";
import { requireApiPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { apiSuccess, apiError } from "@/utils/api-response";
import { getTimesheetById } from "@/modules/timesheets/services/timesheet.service";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireApiPermission(PERMISSIONS.TIMESHEET_SELF);
    const { id } = await context.params;
    const ts = await getTimesheetById(actor, id);
    return apiSuccess(ts);
  } catch (error) {
    return apiError(error);
  }
}
