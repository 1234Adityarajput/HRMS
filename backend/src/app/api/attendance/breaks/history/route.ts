import { NextRequest } from "next/server";
import { requireApiAuth } from "@/middleware/auth-guard";
import { getBreakHistoryForActor } from "@/modules/attendance/services/attendance.service";
import { apiError, apiSuccess } from "@/utils/api-response";
import { uuidSchema } from "@/validators/common";

export async function GET(request: NextRequest) {
  try {
    const actor = await requireApiAuth();
    const empParam = request.nextUrl.searchParams.get("employeeId");
    const employeeId = empParam ? uuidSchema.parse(empParam) : undefined;
    const history = await getBreakHistoryForActor(actor, employeeId);
    return apiSuccess(history);
  } catch (error) {
    return apiError(error);
  }
}
