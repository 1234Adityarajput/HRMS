import { requireApiAuth } from "@/middleware/auth-guard";
import { getRolesAndPermissions } from "@/modules/roles/services/role.service";
import { apiError, apiSuccess } from "@/utils/api-response";

export async function GET() {
  try {
    const actor = await requireApiAuth();
    const data = await getRolesAndPermissions(actor);
    return apiSuccess(data);
  } catch (error) {
    return apiError(error);
  }
}
