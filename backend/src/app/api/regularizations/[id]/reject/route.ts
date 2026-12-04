import { NextRequest } from "next/server";
import { requireApiAuth } from "@/middleware/auth-guard";
import { rejectRegularizationRequest } from "@/modules/attendance/services/regularization-overtime.service";
import { apiError, apiSuccess } from "@/utils/api-response";
import { extractRequestMetadata } from "@/utils/request";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireApiAuth();
    const { id } = await context.params;
    const raw = await request.json().catch(() => ({}));
    const meta = extractRequestMetadata(request);

    const updated = await rejectRegularizationRequest(actor, id, raw, meta);
    return apiSuccess(updated, {
      message: "Regularization request rejected",
    });
  } catch (error) {
    return apiError(error);
  }
}
