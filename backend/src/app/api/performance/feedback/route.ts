import { NextRequest } from "next/server";
import { requireApiPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { apiSuccess, apiError } from "@/utils/api-response";
import { feedbackRequestSchema } from "@/modules/performance/schemas/performance.schema";
import {
  createFeedbackRequest,
  listFeedbackRequests,
} from "@/modules/performance/services/feedback-pip.service";

export async function GET() {
  try {
    const actor = await requireApiPermission(PERMISSIONS.PERFORMANCE_SELF);
    const list = await listFeedbackRequests(actor);
    return apiSuccess(list);
  } catch (error) {
    return apiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    await requireApiPermission(PERMISSIONS.PERFORMANCE_REVIEW);
    const body = await request.json();
    const parsed = feedbackRequestSchema.parse(body);
    const created = await createFeedbackRequest(parsed);
    return apiSuccess(created, { status: 201 });
  } catch (error) {
    return apiError(error);
  }
}
