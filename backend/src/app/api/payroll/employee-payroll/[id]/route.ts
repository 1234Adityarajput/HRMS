import { NextRequest } from "next/server";
import { requireApiAuth } from "@/middleware/auth-guard";
import { getEmployeePayrollDetailForActor } from "@/modules/payroll/services/payroll-run.service";
import { apiError, apiSuccess } from "@/utils/api-response";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireApiAuth();
    const { id } = await context.params;
    const data = await getEmployeePayrollDetailForActor(actor, id);
    return apiSuccess(data);
  } catch (error) {
    return apiError(error);
  }
}
