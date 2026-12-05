import { NextRequest } from "next/server";
import { requireApiPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { apiSuccess, apiError } from "@/utils/api-response";
import { createCompanyEventSchema } from "@/modules/calendar/schemas/calendar.schema";
import { createCompanyEvent } from "@/modules/calendar/services/calendar.service";

export async function POST(request: NextRequest) {
  try {
    const actor = await requireApiPermission(PERMISSIONS.EVENT_MANAGE);
    const body = await request.json();
    const parsed = createCompanyEventSchema.parse(body);
    const event = await createCompanyEvent(actor, parsed);
    return apiSuccess(event, { status: 201 });
  } catch (error) {
    return apiError(error);
  }
}
