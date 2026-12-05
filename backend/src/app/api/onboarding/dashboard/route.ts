import { requireApiPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { apiSuccess, apiError } from "@/utils/api-response";
import { getOnboardingDashboard } from "@/modules/onboarding/services/onboarding.service";

export async function GET() {
  try {
    await requireApiPermission(PERMISSIONS.ONBOARDING_READ);
    const data = await getOnboardingDashboard();
    return apiSuccess(data);
  } catch (error) {
    return apiError(error);
  }
}
