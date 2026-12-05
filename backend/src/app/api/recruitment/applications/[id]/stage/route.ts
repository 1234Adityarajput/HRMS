import { NextRequest } from "next/server";
import { requireApiPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { apiSuccess, apiError } from "@/utils/api-response";
import { updateApplicationStageSchema } from "@/modules/recruitment/schemas/recruitment.schema";
import { updateApplicationStage } from "@/modules/recruitment/services/recruitment.service";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireApiPermission(PERMISSIONS.RECRUITMENT_MANAGE);
    const { id } = await context.params;
    const body = await request.json();
    const parsed = updateApplicationStageSchema.parse(body);
    const updated = await updateApplicationStage(
      actor,
      id,
      parsed.stage,
      parsed.notes
    );
    return apiSuccess(updated);
  } catch (error) {
    return apiError(error);
  }
}
