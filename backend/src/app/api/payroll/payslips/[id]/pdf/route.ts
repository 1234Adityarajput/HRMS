import { NextRequest, NextResponse } from "next/server";
import { requireApiAuth } from "@/middleware/auth-guard";
import { renderPayslipPdf } from "@/modules/payroll/services/payroll-run.service";
import { apiError } from "@/utils/api-response";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireApiAuth();
    const { id } = await context.params;
    const { buffer, filename } = await renderPayslipPdf(actor, id);
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch (error) {
    return apiError(error);
  }
}
