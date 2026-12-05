import { NextRequest } from "next/server";
import { requireApiAuth } from "@/middleware/auth-guard";
import { updateEmployeePayrollProfile } from "@/modules/payroll/services/salary-statutory.service";
import { apiError, apiSuccess } from "@/utils/api-response";
import { extractRequestMetadata } from "@/utils/request";

export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ employeeId: string }> }
) {
  try {
    const actor = await requireApiAuth();
    const { employeeId } = await context.params;
    const body = await request.json();
    const meta = extractRequestMetadata(request);
    const updated = await updateEmployeePayrollProfile(
      actor,
      employeeId,
      body,
      meta
    );
    return apiSuccess(updated, {
      message: "Employee payroll & statutory profile updated successfully",
    });
  } catch (error) {
    return apiError(error);
  }
}
