import { NextRequest } from "next/server";
import { requireApiPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { apiSuccess, apiError } from "@/utils/api-response";
import { activateOnboardedEmployee } from "@/modules/onboarding/services/onboarding.service";

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireApiPermission(PERMISSIONS.ONBOARDING_ACTIVATE);
    const { id } = await context.params;
    const updated = await activateOnboardedEmployee(actor, id);
    return apiSuccess(updated);
  } catch (error) {
    return apiError(error);
  }
}
