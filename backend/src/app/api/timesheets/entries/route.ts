import { NextRequest } from "next/server";
import { requireApiPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { apiSuccess, apiError } from "@/utils/api-response";
import { timesheetEntrySchema } from "@/modules/timesheets/schemas/timesheet.schema";
import {
  createTimesheetEntry,
  listTimesheetEntries,
} from "@/modules/timesheets/services/timesheet.service";

export async function GET(request: NextRequest) {
  try {
    const actor = await requireApiPermission(PERMISSIONS.TIMESHEET_SELF);
    const { searchParams } = new URL(request.url);
    const data = await listTimesheetEntries(actor, {
      employeeId: searchParams.get("employeeId") ?? undefined,
      projectId: searchParams.get("projectId") ?? undefined,
      startDate: searchParams.get("startDate") ?? undefined,
      endDate: searchParams.get("endDate") ?? undefined,
      status: searchParams.get("status") ?? undefined,
    });
    return apiSuccess(data);
  } catch (error) {
    return apiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const actor = await requireApiPermission(PERMISSIONS.TIMESHEET_SELF);
    const body = await request.json();
    const parsed = timesheetEntrySchema.parse(body);
    const entry = await createTimesheetEntry(actor, parsed);
    return apiSuccess(entry, { status: 201 });
  } catch (error) {
    return apiError(error);
  }
}
