import { NextRequest } from "next/server";
import { requireApiAuth } from "@/middleware/auth-guard";
import { getAttendanceSummaryForActor } from "@/modules/attendance/services/attendance.service";
import { apiError, apiSuccess } from "@/utils/api-response";

export async function GET(request: NextRequest) {
  try {
    const actor = await requireApiAuth();
    const sp = request.nextUrl.searchParams;
    const summary = await getAttendanceSummaryForActor(actor, {
      employeeId: sp.get("employeeId") ?? undefined,
      month: sp.get("month") ?? undefined,
    });
    return apiSuccess(summary);
  } catch (error) {
    return apiError(error);
  }
}
