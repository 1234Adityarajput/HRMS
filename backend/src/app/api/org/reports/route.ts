import { NextRequest, NextResponse } from "next/server";
import { requireApiAuth } from "@/middleware/auth-guard";
import { generateOrgReportForActor } from "@/modules/org/services/org-chart-reports.service";
import { apiError, apiSuccess } from "@/utils/api-response";

export async function GET(request: NextRequest) {
  try {
    const actor = await requireApiAuth();
    const sp = request.nextUrl.searchParams;
    const result = await generateOrgReportForActor(actor, {
      reportType: sp.get("reportType") ?? "department_distribution",
      branchId: sp.get("branchId") ?? undefined,
      departmentId: sp.get("departmentId") ?? undefined,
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
