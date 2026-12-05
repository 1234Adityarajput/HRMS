import { NextRequest } from "next/server";
import { requireApiAuth } from "@/middleware/auth-guard";
import { calculatePayrollRun } from "@/modules/payroll/services/payroll-run.service";
import { apiError, apiSuccess } from "@/utils/api-response";
import { extractRequestMetadata } from "@/utils/request";

export async function POST(request: NextRequest) {
  try {
    const actor = await requireApiAuth();
    const body = await request.json();
    const meta = extractRequestMetadata(request);
    const run = await calculatePayrollRun(actor, body, meta);
    return apiSuccess(run, {
      status: 201,
      message: "Payroll calculated from attendance, leaves, overtime, bonuses, advances & statutory configs",
    });
  } catch (error) {
    return apiError(error);
  }
}
