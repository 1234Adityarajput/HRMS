import { NextRequest } from "next/server";
import { requireApiAuth } from "@/middleware/auth-guard";
import { listPayrollPaymentsForAdmin } from "@/modules/payroll/services/payroll-operations.service";
import { apiError, apiSuccess } from "@/utils/api-response";

export async function GET(request: NextRequest) {
  try {
    const actor = await requireApiAuth();
    const payrollRunId =
      request.nextUrl.searchParams.get("payrollRunId") ?? undefined;
    const data = await listPayrollPaymentsForAdmin(actor, payrollRunId);
    return apiSuccess(data);
  } catch (error) {
    return apiError(error);
  }
}
