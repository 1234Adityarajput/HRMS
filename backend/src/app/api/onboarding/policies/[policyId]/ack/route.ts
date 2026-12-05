import { NextRequest } from "next/server";
import { requireApiPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { apiSuccess, apiError } from "@/utils/api-response";
import { acknowledgePolicy } from "@/modules/onboarding/services/onboarding.service";

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ policyId: string }> }
) {
  try {
    await requireApiPermission(PERMISSIONS.ONBOARDING_SELF);
    const { policyId } = await context.params;
    const policy = await acknowledgePolicy(policyId);
    return apiSuccess(policy);
  } catch (error) {
    return apiError(error);
  }
}
