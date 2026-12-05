import { NextRequest } from "next/server";
import { requireApiPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { apiSuccess, apiError } from "@/utils/api-response";
import { resumeTimer } from "@/modules/timesheets/services/timer.service";

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireApiPermission(PERMISSIONS.TIMESHEET_SELF);
    const { id } = await context.params;
    const session = await resumeTimer(actor, id);
    return apiSuccess(session);
  } catch (error) {
    return apiError(error);
  }
}
