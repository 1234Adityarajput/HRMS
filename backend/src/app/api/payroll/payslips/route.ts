import { NextRequest } from "next/server";
import { requireApiAuth } from "@/middleware/auth-guard";
import { listPayslipsForActor } from "@/modules/payroll/services/payroll-run.service";
import { apiError, apiSuccess } from "@/utils/api-response";

export async function GET(request: NextRequest) {
  try {
    const actor = await requireApiAuth();
    const employeeId = request.nextUrl.searchParams.get("employeeId") ?? undefined;
    const data = await listPayslipsForActor(actor, employeeId);
    return apiSuccess(data);
  } catch (error) {
    return apiError(error);
  }
}
