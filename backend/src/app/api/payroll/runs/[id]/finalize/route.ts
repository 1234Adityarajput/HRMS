import { NextRequest } from "next/server";
import { requireApiAuth } from "@/middleware/auth-guard";
import { finalizePayrollRun } from "@/modules/payroll/services/payroll-run.service";
import { apiError, apiSuccess } from "@/utils/api-response";
import { extractRequestMetadata } from "@/utils/request";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireApiAuth();
    const { id } = await context.params;
    const body = await request.json().catch(() => ({}));
    const meta = extractRequestMetadata(request);
    const finalized = await finalizePayrollRun(actor, id, body, meta);
    return apiSuccess(finalized, {
      message:
        "Payroll run finalized! Payslips generated, loan repayments posted, and bank payment queue created.",
    });
  } catch (error) {
    return apiError(error);
  }
}
