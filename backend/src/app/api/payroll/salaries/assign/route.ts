import { NextRequest } from "next/server";
import { requireApiAuth } from "@/middleware/auth-guard";
import { assignEmployeeSalary } from "@/modules/payroll/services/salary-statutory.service";
import { apiError, apiSuccess } from "@/utils/api-response";
import { extractRequestMetadata } from "@/utils/request";

export async function POST(request: NextRequest) {
  try {
    const actor = await requireApiAuth();
    const body = await request.json();
    const meta = extractRequestMetadata(request);
    const created = await assignEmployeeSalary(actor, body, meta);
    return apiSuccess(created, {
      status: 201,
      message: "Salary structure assigned to employee successfully",
    });
  } catch (error) {
    return apiError(error);
  }
}
