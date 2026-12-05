import { NextRequest } from "next/server";
import { requireApiPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { apiSuccess, apiError } from "@/utils/api-response";
import { updateCycleStatusSchema } from "@/modules/performance/schemas/performance.schema";
import { updateCycleStatus } from "@/modules/performance/services/performance.service";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireApiPermission(PERMISSIONS.PERFORMANCE_MANAGE);
    const { id } = await context.params;
    const body = await request.json();
    const parsed = updateCycleStatusSchema.parse(body);
    const updated = await updateCycleStatus(actor, id, parsed.status);
    return apiSuccess(updated);
  } catch (error) {
    return apiError(error);
  }
}
