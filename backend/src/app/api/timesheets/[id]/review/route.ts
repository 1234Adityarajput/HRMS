import { NextRequest } from "next/server";
import { requireApiPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { apiSuccess, apiError } from "@/utils/api-response";
import { reviewTimesheetSchema } from "@/modules/timesheets/schemas/timesheet.schema";
import { reviewTimesheet } from "@/modules/timesheets/services/timesheet.service";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireApiPermission(PERMISSIONS.TIMESHEET_APPROVE);
    const { id } = await context.params;
    const body = await request.json();
    const parsed = reviewTimesheetSchema.parse(body);
    const updated = await reviewTimesheet(actor, id, parsed);
    return apiSuccess(updated);
  } catch (error) {
    return apiError(error);
  }
}
