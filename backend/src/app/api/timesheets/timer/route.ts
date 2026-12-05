import { NextRequest } from "next/server";
import { requireApiPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { apiSuccess, apiError } from "@/utils/api-response";
import { startTimerSchema } from "@/modules/timesheets/schemas/timesheet.schema";
import {
  getActiveTimer,
  startTimer,
} from "@/modules/timesheets/services/timer.service";

export async function GET() {
  try {
    const actor = await requireApiPermission(PERMISSIONS.TIMESHEET_SELF);
    const session = await getActiveTimer(actor);
    return apiSuccess(session);
  } catch (error) {
    return apiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const actor = await requireApiPermission(PERMISSIONS.TIMESHEET_SELF);
    const body = await request.json();
    const parsed = startTimerSchema.parse(body);
    const session = await startTimer(actor, parsed);
    return apiSuccess(session, { status: 201 });
  } catch (error) {
    return apiError(error);
  }
}
