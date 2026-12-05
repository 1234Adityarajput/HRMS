import { NextRequest } from "next/server";
import { requireApiAuth } from "@/middleware/auth-guard";
import { createEmployeeLoanForActor } from "@/modules/payroll/services/payroll-operations.service";
import { apiError, apiSuccess } from "@/utils/api-response";
import { extractRequestMetadata } from "@/utils/request";

export async function POST(request: NextRequest) {
  try {
    const actor = await requireApiAuth();
    const body = await request.json();
    const meta = extractRequestMetadata(request);
    const created = await createEmployeeLoanForActor(actor, body, meta);
    return apiSuccess(created, {
      status: 201,
      message: "Employee loan request submitted successfully",
    });
  } catch (error) {
    return apiError(error);
  }
}
