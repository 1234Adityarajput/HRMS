import { NextRequest, NextResponse } from "next/server";
import { requireApiAuth } from "@/middleware/auth-guard";
import { generateAttendanceReport } from "@/modules/attendance/services/report.service";
import { apiError, apiSuccess } from "@/utils/api-response";

export async function GET(request: NextRequest) {
  try {
    const actor = await requireApiAuth();
    const sp = request.nextUrl.searchParams;

    const result = await generateAttendanceReport(actor, {
      reportType: sp.get("reportType") ?? "daily",
      startDate: sp.get("startDate") ?? undefined,
      endDate: sp.get("endDate") ?? undefined,
      month: sp.get("month") ?? undefined,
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
