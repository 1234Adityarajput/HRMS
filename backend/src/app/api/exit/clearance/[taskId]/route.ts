import { NextRequest } from "next/server";
import { requireApiPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { apiSuccess, apiError } from "@/utils/api-response";
import { updateClearanceTaskSchema } from "@/modules/exit/schemas/exit.schema";
import { updateClearanceTask } from "@/modules/exit/services/exit.service";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ taskId: string }> }
) {
  try {
    const actor = await requireApiPermission(PERMISSIONS.EXIT_MANAGE);
    const { taskId } = await context.params;
    const body = await request.json();
    const parsed = updateClearanceTaskSchema.parse(body);
    const updated = await updateClearanceTask(
      actor,
      taskId,
      parsed.status,
      parsed.remarks
    );
    return apiSuccess(updated);
  } catch (error) {
    return apiError(error);
  }
}
