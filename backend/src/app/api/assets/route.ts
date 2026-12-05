import { NextRequest } from "next/server";
import { requireApiPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { apiSuccess, apiError } from "@/utils/api-response";
import { createAssetSchema } from "@/modules/assets/schemas/asset.schema";
import {
  createAsset,
  listAssets,
} from "@/modules/assets/services/asset.service";

export async function GET(request: NextRequest) {
  try {
    await requireApiPermission(PERMISSIONS.ASSET_READ);
    const { searchParams } = new URL(request.url);
    const data = await listAssets(searchParams.get("search") ?? undefined);
    return apiSuccess(data);
  } catch (error) {
    return apiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const actor = await requireApiPermission(PERMISSIONS.ASSET_MANAGE);
    const body = await request.json();
    const parsed = createAssetSchema.parse(body);
    const asset = await createAsset(actor, parsed);
    return apiSuccess(asset, { status: 201 });
  } catch (error) {
    return apiError(error);
  }
}
