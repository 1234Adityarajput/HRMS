import { NextRequest } from "next/server";
import { requireApiPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { apiSuccess, apiError } from "@/utils/api-response";
import { allocateAssetSchema } from "@/modules/assets/schemas/asset.schema";
import { allocateAsset } from "@/modules/assets/services/asset.service";

export async function POST(request: NextRequest) {
  try {
    const actor = await requireApiPermission(PERMISSIONS.ASSET_MANAGE);
    const body = await request.json();
    const parsed = allocateAssetSchema.parse(body);
    const alloc = await allocateAsset(actor, parsed);
    return apiSuccess(alloc, { status: 201 });
  } catch (error) {
    return apiError(error);
  }
}
