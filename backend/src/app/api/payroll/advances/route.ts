import { NextRequest } from "next/server";
import { requireApiAuth } from "@/middleware/auth-guard";
import {
  createSalaryAdvanceForActor,
  listAdvancesAndLoansForActor,
} from "@/modules/payroll/services/payroll-operations.service";
import { apiError, apiSuccess } from "@/utils/api-response";
import { extractRequestMetadata } from "@/utils/request";

export async function GET(request: NextRequest) {
  try {
    const actor = await requireApiAuth();
    const employeeId = request.nextUrl.searchParams.get("employeeId") ?? undefined;
    const data = await listAdvancesAndLoansForActor(actor, employeeId);
    return apiSuccess(data);
  } catch (error) {
    return apiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const actor = await requireApiAuth();
    const body = await request.json();
    const meta = extractRequestMetadata(request);
    const created = await createSalaryAdvanceForActor(actor, body, meta);
    return apiSuccess(created, {
      status: 201,
      message: "Salary advance request submitted successfully",
    });
  } catch (error) {
    return apiError(error);
  }
}
