import { NextRequest } from "next/server";
import { requireApiPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { apiSuccess, apiError } from "@/utils/api-response";
import { timesheetPolicySchema } from "@/modules/timesheets/schemas/timesheet.schema";
import {
  getOrCreateTimesheetPolicy,
  updateTimesheetPolicy,
} from "@/modules/timesheets/services/timesheet.service";

export async function GET() {
  try {
    await requireApiPermission(PERMISSIONS.TIMESHEET_SELF);
    const policy = await getOrCreateTimesheetPolicy();
    return apiSuccess(policy);
  } catch (error) {
    return apiError(error);
  }
}

export async function PUT(request: NextRequest) {
  try {
    const actor = await requireApiPermission(PERMISSIONS.TIMESHEET_POLICY_MANAGE);
    const body = await request.json();
    const parsed = timesheetPolicySchema.parse(body);
    const policy = await updateTimesheetPolicy(actor, parsed);
    return apiSuccess(policy);
  } catch (error) {
    return apiError(error);
  }
}
