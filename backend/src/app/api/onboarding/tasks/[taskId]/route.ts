import { NextRequest } from "next/server";
import { requireApiPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { apiSuccess, apiError } from "@/utils/api-response";
import { toggleOnboardingTask } from "@/modules/onboarding/services/onboarding.service";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ taskId: string }> }
) {
  try {
    const actor = await requireApiPermission(PERMISSIONS.ONBOARDING_SELF);
    const { taskId } = await context.params;
    const body = await request.json();
    const updated = await toggleOnboardingTask(
      actor,
      taskId,
      Boolean(body.isCompleted)
    );
    return apiSuccess(updated);
  } catch (error) {
    return apiError(error);
  }
}
