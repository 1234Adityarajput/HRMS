import { NextRequest } from "next/server";
import { requireApiPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { apiSuccess, apiError } from "@/utils/api-response";
import { interviewFeedbackSchema } from "@/modules/recruitment/schemas/recruitment.schema";
import { submitInterviewFeedback } from "@/modules/recruitment/services/hiring.service";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireApiPermission(PERMISSIONS.RECRUITMENT_INTERVIEW);
    const { id } = await context.params;
    const body = await request.json();
    const parsed = interviewFeedbackSchema.parse(body);
    const feedback = await submitInterviewFeedback(actor, id, parsed);
    return apiSuccess(feedback, { status: 201 });
  } catch (error) {
    return apiError(error);
  }
}
