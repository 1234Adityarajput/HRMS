import { requireApiAuth } from "@/middleware/auth-guard";
import { getOrgDashboardForActor } from "@/modules/org/services/org-chart-reports.service";
import { apiError, apiSuccess } from "@/utils/api-response";

export async function GET() {
  try {
    const actor = await requireApiAuth();
    const data = await getOrgDashboardForActor(actor);
    return apiSuccess(data);
  } catch (error) {
    return apiError(error);
  }
}
