import { NextRequest } from "next/server";
import { requireApiPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { apiSuccess, apiError } from "@/utils/api-response";
import { returnAsset } from "@/modules/assets/services/asset.service";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireApiPermission(PERMISSIONS.ASSET_MANAGE);
    const { id } = await context.params;
    const body = await request.json().catch(() => ({}));
    const updated = await returnAsset(actor, id, body.conditionIn ?? "GOOD");
    return apiSuccess(updated);
  } catch (error) {
    return apiError(error);
  }
}
