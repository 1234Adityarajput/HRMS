import { NextRequest } from "next/server";
import { requireApiAuth } from "@/middleware/auth-guard";
import { getPayrollDashboardForAdmin } from "@/modules/payroll/services/payroll-run.service";
import { apiError, apiSuccess } from "@/utils/api-response";

export async function GET(request: NextRequest) {
  try {
    const actor = await requireApiAuth();
    const sp = request.nextUrl.searchParams;
    const data = await getPayrollDashboardForAdmin(actor, {
      monthKey: sp.get("monthKey") ?? undefined,
      financialYear: sp.get("financialYear") ?? undefined,
      departmentId: sp.get("departmentId") ?? undefined,
      status: sp.get("status") ?? undefined,
    });
    return apiSuccess(data);
  } catch (error) {
    return apiError(error);
  }
}
