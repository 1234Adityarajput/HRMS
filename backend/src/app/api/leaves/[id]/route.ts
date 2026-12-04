import { NextRequest } from "next/server";
import { requireApiAuth } from "@/middleware/auth-guard";
import { getLeaveApplicationDetailForActor } from "@/modules/leaves/services/leave-application.service";
import { apiError, apiSuccess } from "@/utils/api-response";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireApiAuth();
    const { id } = await context.params;
    const detail = await getLeaveApplicationDetailForActor(actor, id);
    return apiSuccess(detail);
  } catch (error) {
    return apiError(error);
  }
}
