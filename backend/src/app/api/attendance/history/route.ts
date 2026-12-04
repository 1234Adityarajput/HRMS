import { NextRequest } from "next/server";
import { requireApiAuth } from "@/middleware/auth-guard";
import { getAttendanceHistoryForActor } from "@/modules/attendance/services/attendance.service";
import { apiError, apiSuccess } from "@/utils/api-response";

export async function GET(request: NextRequest) {
  try {
    const actor = await requireApiAuth();
    const sp = request.nextUrl.searchParams;

    const result = await getAttendanceHistoryForActor(actor, {
      page: sp.get("page") ?? undefined,
      pageSize: sp.get("pageSize") ?? undefined,
      employeeId: sp.get("employeeId") ?? undefined,
      departmentId: sp.get("departmentId") ?? undefined,
      status: sp.get("status") ?? undefined,
      startDate: sp.get("startDate") ?? undefined,
      endDate: sp.get("endDate") ?? undefined,
      month: sp.get("month") ?? undefined,
      search: sp.get("search") ?? undefined,
      sortBy: sp.get("sortBy") ?? undefined,
      sortOrder: sp.get("sortOrder") ?? undefined,
    });

    return apiSuccess(result.items, { pagination: result.pagination });
  } catch (error) {
    return apiError(error);
  }
}
