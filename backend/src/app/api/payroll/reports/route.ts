import { NextRequest, NextResponse } from "next/server";
import { requireApiAuth } from "@/middleware/auth-guard";
import { generatePayrollReport } from "@/modules/payroll/services/payroll-operations.service";
import { apiError, apiSuccess } from "@/utils/api-response";

export async function GET(request: NextRequest) {
  try {
    const actor = await requireApiAuth();
    const sp = request.nextUrl.searchParams;
    const result = await generatePayrollReport(actor, {
      reportType: sp.get("reportType") ?? "monthly_payroll",
      monthKey: sp.get("monthKey") ?? undefined,
      financialYear: sp.get("financialYear") ?? undefined,
      departmentId: sp.get("departmentId") ?? undefined,
      employeeId: sp.get("employeeId") ?? undefined,
      format: sp.get("format") ?? "json",
    });

    if ("buffer" in result) {
      return new NextResponse(new Uint8Array(result.buffer), {
        status: 200,
        headers: {
          "Content-Type": result.mimeType,
          "Content-Disposition": `attachment; filename="${result.filename}"`,
        },
      });
    }

    return apiSuccess(result);
  } catch (error) {
    return apiError(error);
  }
}
