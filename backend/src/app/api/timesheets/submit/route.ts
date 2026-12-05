import { NextRequest } from "next/server";
import { requireApiPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { apiSuccess, apiError } from "@/utils/api-response";
import { submitTimesheetSchema } from "@/modules/timesheets/schemas/timesheet.schema";
import { submitTimesheet } from "@/modules/timesheets/services/timesheet.service";

export async function POST(request: NextRequest) {
  try {
    const actor = await requireApiPermission(PERMISSIONS.TIMESHEET_SELF);
    const body = await request.json();
    const parsed = submitTimesheetSchema.parse(body);
    const ts = await submitTimesheet(actor, parsed);
    return apiSuccess(ts, { status: 201 });
  } catch (error) {
    return apiError(error);
  }
}
