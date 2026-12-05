import { NextRequest } from "next/server";
import { requireApiAuth } from "@/middleware/auth-guard";
import { updatePayrollPaymentStatus } from "@/modules/payroll/services/payroll-operations.service";
import { apiError, apiSuccess } from "@/utils/api-response";
import { extractRequestMetadata } from "@/utils/request";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireApiAuth();
    const { id } = await context.params;
    const body = await request.json();
    const meta = extractRequestMetadata(request);
    const updated = await updatePayrollPaymentStatus(actor, id, body, meta);
    return apiSuccess(updated, {
      message: "Payroll payment status updated successfully",
    });
  } catch (error) {
    return apiError(error);
  }
}
