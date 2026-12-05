import { NextRequest } from "next/server";
import { requireApiAuth } from "@/middleware/auth-guard";
import { getEmployeeSalaryHistoryForActor } from "@/modules/payroll/services/salary-statutory.service";
import { apiError, apiSuccess } from "@/utils/api-response";

export async function GET(request: NextRequest) {
  try {
    const actor = await requireApiAuth();
    const employeeId = request.nextUrl.searchParams.get("employeeId") ?? undefined;
    const data = await getEmployeeSalaryHistoryForActor(actor, employeeId);
    return apiSuccess(data);
  } catch (error) {
    return apiError(error);
  }
}
