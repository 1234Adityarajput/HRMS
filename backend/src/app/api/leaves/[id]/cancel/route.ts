import { NextRequest } from "next/server";
import { requireApiAuth } from "@/middleware/auth-guard";
import { requestLeaveCancellation } from "@/modules/leaves/services/leave-application.service";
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
    const result = await requestLeaveCancellation(actor, id, body, meta);
    return apiSuccess(result, {
      status: 201,
      message:
        result.application.status === "CANCELLED"
          ? "Leave cancelled and balance restored"
          : "Leave cancellation request submitted for approval",
    });
  } catch (error) {
    return apiError(error);
  }
}
