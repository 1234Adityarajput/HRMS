import { NextRequest } from "next/server";
import { requireApiPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { apiSuccess, apiError } from "@/utils/api-response";
import { feedbackResponseSchema } from "@/modules/performance/schemas/performance.schema";
import { submitFeedbackResponse } from "@/modules/performance/services/feedback-pip.service";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireApiPermission(PERMISSIONS.PERFORMANCE_SELF);
    const { id } = await context.params;
    const body = await request.json();
    const parsed = feedbackResponseSchema.parse(body);
    const response = await submitFeedbackResponse(actor, id, parsed);
    return apiSuccess(response, { status: 201 });
  } catch (error) {
    return apiError(error);
  }
}
