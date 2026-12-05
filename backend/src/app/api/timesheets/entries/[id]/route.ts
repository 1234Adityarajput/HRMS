import { NextRequest } from "next/server";
import { requireApiPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { apiSuccess, apiError } from "@/utils/api-response";
import { updateTimesheetEntrySchema } from "@/modules/timesheets/schemas/timesheet.schema";
import {
  deleteTimesheetEntry,
  updateTimesheetEntry,
} from "@/modules/timesheets/services/timesheet.service";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireApiPermission(PERMISSIONS.TIMESHEET_SELF);
    const { id } = await context.params;
    const body = await request.json();
    const parsed = updateTimesheetEntrySchema.parse(body);
    const updated = await updateTimesheetEntry(actor, id, parsed);
    return apiSuccess(updated);
  } catch (error) {
    return apiError(error);
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireApiPermission(PERMISSIONS.TIMESHEET_SELF);
    const { id } = await context.params;
    const result = await deleteTimesheetEntry(actor, id);
    return apiSuccess(result);
  } catch (error) {
    return apiError(error);
  }
}
