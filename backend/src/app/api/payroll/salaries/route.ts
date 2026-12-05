import { requireApiAuth } from "@/middleware/auth-guard";
import { listEmployeeSalariesForAdmin } from "@/modules/payroll/services/salary-statutory.service";
import { apiError, apiSuccess } from "@/utils/api-response";

export async function GET() {
  try {
    const actor = await requireApiAuth();
    const data = await listEmployeeSalariesForAdmin(actor);
    return apiSuccess(data);
  } catch (error) {
    return apiError(error);
  }
}
