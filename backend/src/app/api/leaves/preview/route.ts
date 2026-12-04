import { NextRequest } from "next/server";
import { requireApiAuth } from "@/middleware/auth-guard";
import { previewLeaveForActor } from "@/modules/leaves/services/leave-application.service";
import { apiError, apiSuccess } from "@/utils/api-response";

export async function POST(request: NextRequest) {
  try {
    const actor = await requireApiAuth();
    const body = await request.json();
    const preview = await previewLeaveForActor(actor, body);
    return apiSuccess(preview);
  } catch (error) {
    return apiError(error);
  }
}
