import { requireApiPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { apiSuccess, apiError } from "@/utils/api-response";
import { getAssetDashboard } from "@/modules/assets/services/asset.service";

export async function GET() {
  try {
    await requireApiPermission(PERMISSIONS.ASSET_READ);
    const data = await getAssetDashboard();
    return apiSuccess(data);
  } catch (error) {
    return apiError(error);
  }
}
