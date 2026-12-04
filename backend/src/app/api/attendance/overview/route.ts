import { NextRequest } from "next/server";
import { requireApiAuth } from "@/middleware/auth-guard";
import { getAttendanceOverviewForActor } from "@/modules/attendance/services/attendance.service";
import { apiError, apiSuccess } from "@/utils/api-response";

export async function GET(request: NextRequest) {
  try {
    const actor = await requireApiAuth();
    const dateParam = request.nextUrl.searchParams.get("date") ?? undefined;
    const overview = await getAttendanceOverviewForActor(actor, dateParam);
    return apiSuccess(overview);
  } catch (error) {
    return apiError(error);
  }
}
