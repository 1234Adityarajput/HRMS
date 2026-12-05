import { NextRequest } from "next/server";
import { requireApiPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { apiSuccess, apiError } from "@/utils/api-response";
import { selfAssessmentSchema } from "@/modules/performance/schemas/performance.schema";
import { submitSelfAssessment } from "@/modules/performance/services/performance.service";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireApiPermission(PERMISSIONS.PERFORMANCE_SELF);
    const { id } = await context.params;
    const body = await request.json();
    const parsed = selfAssessmentSchema.parse(body);
    const updated = await submitSelfAssessment(actor, id, parsed);
    return apiSuccess(updated);
  } catch (error) {
    return apiError(error);
  }
}
