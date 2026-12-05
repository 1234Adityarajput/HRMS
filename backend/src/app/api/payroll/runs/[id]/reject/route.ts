import { NextRequest } from "next/server";
import { requireApiAuth } from "@/middleware/auth-guard";
import { rejectPayrollRun } from "@/modules/payroll/services/payroll-run.service";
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
    const updated = await rejectPayrollRun(actor, id, body, meta);
    return apiSuccess(updated, {
      message: "Payroll run rejected and returned for recalculation",
    });
  } catch (error) {
    return apiError(error);
  }
}
