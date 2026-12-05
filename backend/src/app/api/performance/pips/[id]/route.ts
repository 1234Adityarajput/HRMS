import { NextRequest } from "next/server";
import { requireApiPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { apiSuccess, apiError } from "@/utils/api-response";
import { updatePipSchema } from "@/modules/performance/schemas/performance.schema";
import { updatePipStatus } from "@/modules/performance/services/feedback-pip.service";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireApiPermission(PERMISSIONS.PERFORMANCE_PIP_MANAGE);
    const { id } = await context.params;
    const body = await request.json();
    const parsed = updatePipSchema.parse(body);
    const updated = await updatePipStatus(actor, id, parsed.status);
    return apiSuccess(updated);
  } catch (error) {
    return apiError(error);
  }
}
