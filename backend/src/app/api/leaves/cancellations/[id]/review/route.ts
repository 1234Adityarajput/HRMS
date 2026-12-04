import { NextRequest } from "next/server";
import { requireApiAuth } from "@/middleware/auth-guard";
import { reviewLeaveCancellation } from "@/modules/leaves/services/leave-application.service";
import { apiError, apiSuccess } from "@/utils/api-response";
import { extractRequestMetadata } from "@/utils/request";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireApiAuth();
    const { id } = await context.params;
    const body = await request.json();
    const meta = extractRequestMetadata(request);
    const updated = await reviewLeaveCancellation(actor, id, body, meta);
    return apiSuccess(updated, {
      message: "Leave cancellation decision recorded",
    });
  } catch (error) {
    return apiError(error);
  }
}
