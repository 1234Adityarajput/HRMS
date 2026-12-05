import { NextRequest, NextResponse } from "next/server";
import { requireApiPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { apiError } from "@/utils/api-response";
import { exportReportCsv } from "@/modules/reports/services/reports.service";

export async function GET(request: NextRequest) {
  try {
    const actor = await requireApiPermission(PERMISSIONS.DASHBOARD_VIEW);
    const { searchParams } = new URL(request.url);
    const category = searchParams.get("category") ?? "all";
    const csv = await exportReportCsv(actor, category);
    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="hrms-${category}-report.csv"`,
      },
    });
  } catch (error) {
    return apiError(error);
  }
}
