import { NextRequest } from "next/server";
import { requireApiAuth } from "@/middleware/auth-guard";
import { getOrgChartForActor } from "@/modules/org/services/org-chart-reports.service";
import { apiError, apiSuccess } from "@/utils/api-response";

export async function GET(request: NextRequest) {
  try {
    const actor = await requireApiAuth();
    const sp = request.nextUrl.searchParams;
    const data = await getOrgChartForActor(actor, {
      branchId: sp.get("branchId") ?? undefined,
      departmentId: sp.get("departmentId") ?? undefined,
      search: sp.get("search") ?? undefined,
    });
    return apiSuccess(data);
  } catch (error) {
    return apiError(error);
  }
}
