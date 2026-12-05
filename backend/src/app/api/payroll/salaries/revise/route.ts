import { NextRequest } from "next/server";
import { requireApiAuth } from "@/middleware/auth-guard";
import { reviseEmployeeSalary } from "@/modules/payroll/services/salary-statutory.service";
import { apiError, apiSuccess } from "@/utils/api-response";
import { extractRequestMetadata } from "@/utils/request";

export async function POST(request: NextRequest) {
  try {
    const actor = await requireApiAuth();
    const body = await request.json();
    const meta = extractRequestMetadata(request);
    const revised = await reviseEmployeeSalary(actor, body, meta);
    return apiSuccess(revised, {
      status: 201,
      message: "Salary revision applied successfully while preserving history",
    });
  } catch (error) {
    return apiError(error);
  }
}
