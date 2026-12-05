import { NextRequest } from "next/server";
import { requireApiPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { apiSuccess, apiError } from "@/utils/api-response";
import { registerForEvent } from "@/modules/calendar/services/calendar.service";

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireApiPermission(PERMISSIONS.CALENDAR_READ);
    const { id } = await context.params;
    const reg = await registerForEvent(actor, id);
    return apiSuccess(reg, { status: 201 });
  } catch (error) {
    return apiError(error);
  }
}
