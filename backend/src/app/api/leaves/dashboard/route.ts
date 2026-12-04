import { requireApiAuth } from "@/middleware/auth-guard";
import { getLeaveDashboardForActor } from "@/modules/leaves/services/leave-dashboard-report.service";
import { apiError, apiSuccess } from "@/utils/api-response";

export async function GET() {
  try {
    const actor = await requireApiAuth();
    const data = await getLeaveDashboardForActor(actor);
    return apiSuccess(data);
  } catch (error) {
    return apiError(error);
  }
}
