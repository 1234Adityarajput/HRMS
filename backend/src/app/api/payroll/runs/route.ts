import { requireApiAuth } from "@/middleware/auth-guard";
import { listPayrollRuns } from "@/modules/payroll/services/payroll-run.service";
import { apiError, apiSuccess } from "@/utils/api-response";

export async function GET() {
  try {
    const actor = await requireApiAuth();
    const data = await listPayrollRuns(actor);
    return apiSuccess(data);
  } catch (error) {
    return apiError(error);
  }
}
