import { NextRequest, NextResponse } from "next/server";
import { requireApiAuth } from "@/middleware/auth-guard";
import { exportBankTransferSheet } from "@/modules/payroll/services/payroll-operations.service";
import { ValidationError } from "@/utils/errors";
import { apiError } from "@/utils/api-response";
import { extractRequestMetadata } from "@/utils/request";

export async function GET(request: NextRequest) {
  try {
    const actor = await requireApiAuth();
    const sp = request.nextUrl.searchParams;
    const payrollRunId = sp.get("payrollRunId");
    if (!payrollRunId) {
      throw new ValidationError("payrollRunId query parameter is required");
    }
    const format = sp.get("format") === "xlsx" ? "xlsx" : "csv";
    const meta = extractRequestMetadata(request);
    const result = await exportBankTransferSheet(
      actor,
      payrollRunId,
      format,
      meta
    );

    return new NextResponse(new Uint8Array(result.buffer), {
      status: 200,
      headers: {
        "Content-Type": result.mimeType,
        "Content-Disposition": `attachment; filename="${result.filename}"`,
      },
    });
  } catch (error) {
    return apiError(error);
  }
}
