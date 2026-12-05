import { NextRequest } from "next/server";
import { requireApiAuth } from "@/middleware/auth-guard";
import { updateSalaryComponent } from "@/modules/payroll/services/salary-statutory.service";
import { apiError, apiSuccess } from "@/utils/api-response";
import { extractRequestMetadata } from "@/utils/request";

export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireApiAuth();
    const { id } = await context.params;
    const body = await request.json();
    const meta = extractRequestMetadata(request);
    const updated = await updateSalaryComponent(actor, id, body, meta);
    return apiSuccess(updated, {
      message: "Salary component updated successfully",
    });
  } catch (error) {
    return apiError(error);
  }
}
