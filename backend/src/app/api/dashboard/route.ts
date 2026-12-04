import { requireApiAuth } from "@/middleware/auth-guard";
import { getDashboardForActor } from "@/modules/dashboard/services/dashboard.service";
import { apiError, apiSuccess } from "@/utils/api-response";

export async function GET() {
  try {
    const actor = await requireApiAuth();
    const dashboard = await getDashboardForActor(actor);
    return apiSuccess(dashboard);
  } catch (error) {
    return apiError(error);
  }
}
