import { NextRequest } from "next/server";
import { requireApiPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { apiSuccess, apiError } from "@/utils/api-response";
import { stopTimer } from "@/modules/timesheets/services/timer.service";

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireApiPermission(PERMISSIONS.TIMESHEET_SELF);
    const { id } = await context.params;
    const result = await stopTimer(actor, id);
    return apiSuccess(result);
  } catch (error) {
    return apiError(error);
  }
}
