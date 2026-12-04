import { requireApiAuth } from "@/middleware/auth-guard";
import { getTeamShiftSchedule } from "@/modules/shifts/services/shift.service";
import { apiError, apiSuccess } from "@/utils/api-response";

export async function GET() {
  try {
    const actor = await requireApiAuth();
    const schedule = await getTeamShiftSchedule(actor);
    return apiSuccess(schedule);
  } catch (error) {
    return apiError(error);
  }
}
