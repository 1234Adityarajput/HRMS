import { NextRequest } from "next/server";
import { requireApiAuth } from "@/middleware/auth-guard";
import { getLeaveCalendarForActor } from "@/modules/leaves/services/leave-dashboard-report.service";
import { apiError, apiSuccess } from "@/utils/api-response";

export async function GET(request: NextRequest) {
  try {
    const actor = await requireApiAuth();
    const sp = request.nextUrl.searchParams;
    const scopeParam = sp.get("scope");
    const scope =
      scopeParam === "self" || scopeParam === "team" || scopeParam === "company"
        ? scopeParam
        : undefined;

    const data = await getLeaveCalendarForActor(actor, {
      scope,
      startDate: sp.get("startDate") ?? undefined,
      endDate: sp.get("endDate") ?? undefined,
      departmentId: sp.get("departmentId") ?? undefined,
    });
    return apiSuccess(data);
  } catch (error) {
    return apiError(error);
  }
}
