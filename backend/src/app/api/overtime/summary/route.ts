import { NextRequest } from "next/server";
import { requireApiAuth } from "@/middleware/auth-guard";
import { getOvertimeSummaryForActor } from "@/modules/attendance/services/regularization-overtime.service";
import { apiError, apiSuccess } from "@/utils/api-response";

export async function GET(request: NextRequest) {
  try {
    const actor = await requireApiAuth();
    const { searchParams } = new URL(request.url);
    const month = searchParams.get("month") ?? undefined;
    const summary = await getOvertimeSummaryForActor(actor, month);
    return apiSuccess(summary);
  } catch (error) {
    return apiError(error);
  }
}
