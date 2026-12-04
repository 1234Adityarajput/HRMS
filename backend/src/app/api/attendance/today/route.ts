import { requireApiAuth } from "@/middleware/auth-guard";
import { getTodayAttendanceForActor } from "@/modules/attendance/services/attendance.service";
import { apiError, apiSuccess } from "@/utils/api-response";

export async function GET() {
  try {
    const actor = await requireApiAuth();
    const data = await getTodayAttendanceForActor(actor);
    return apiSuccess(data);
  } catch (error) {
    return apiError(error);
  }
}
