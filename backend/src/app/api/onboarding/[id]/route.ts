import { NextRequest } from "next/server";
import { requireApiPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { apiSuccess, apiError } from "@/utils/api-response";
import { getOnboardingById } from "@/modules/onboarding/services/onboarding.service";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireApiPermission(PERMISSIONS.ONBOARDING_SELF);
    const { id } = await context.params;
    const ob = await getOnboardingById(actor, id);
    return apiSuccess(ob);
  } catch (error) {
    return apiError(error);
  }
}
