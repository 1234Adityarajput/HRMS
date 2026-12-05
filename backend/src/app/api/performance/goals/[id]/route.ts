import { NextRequest } from "next/server";
import { requireApiPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { apiSuccess, apiError } from "@/utils/api-response";
import { updateGoalSchema } from "@/modules/performance/schemas/performance.schema";
import { updateGoal } from "@/modules/performance/services/performance.service";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireApiPermission(PERMISSIONS.PERFORMANCE_SELF);
    const { id } = await context.params;
    const body = await request.json();
    const parsed = updateGoalSchema.parse(body);
    const updated = await updateGoal(actor, id, parsed);
    return apiSuccess(updated);
  } catch (error) {
    return apiError(error);
  }
}
