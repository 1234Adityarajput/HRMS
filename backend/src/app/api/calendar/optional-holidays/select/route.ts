import { NextRequest } from "next/server";
import { requireApiPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { apiSuccess, apiError } from "@/utils/api-response";
import { selectOptionalHolidaySchema } from "@/modules/calendar/schemas/calendar.schema";
import { selectOptionalHoliday } from "@/modules/calendar/services/calendar.service";

export async function POST(request: NextRequest) {
  try {
    const actor = await requireApiPermission(PERMISSIONS.CALENDAR_READ);
    const body = await request.json();
    const parsed = selectOptionalHolidaySchema.parse(body);
    const selection = await selectOptionalHoliday(actor, parsed.holidayId);
    return apiSuccess(selection, { status: 201 });
  } catch (error) {
    return apiError(error);
  }
}
