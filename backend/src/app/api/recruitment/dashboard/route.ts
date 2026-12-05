import { requireApiPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { apiSuccess, apiError } from "@/utils/api-response";
import { getRecruitmentDashboard } from "@/modules/recruitment/services/recruitment.service";

export async function GET() {
  try {
    await requireApiPermission(PERMISSIONS.RECRUITMENT_READ);
    const data = await getRecruitmentDashboard();
    return apiSuccess(data);
  } catch (error) {
    return apiError(error);
  }
}
