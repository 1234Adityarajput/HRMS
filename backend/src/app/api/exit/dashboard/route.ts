import { requireApiPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { apiSuccess, apiError } from "@/utils/api-response";
import { getExitDashboard } from "@/modules/exit/services/exit.service";

export async function GET() {
  try {
    const actor = await requireApiPermission(PERMISSIONS.EXIT_SELF);
    const data = await getExitDashboard(actor);
    return apiSuccess(data);
  } catch (error) {
    return apiError(error);
  }
}
