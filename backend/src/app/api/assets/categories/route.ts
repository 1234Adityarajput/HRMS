import { NextRequest } from "next/server";
import { requireApiPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { apiSuccess, apiError } from "@/utils/api-response";
import { createAssetCategorySchema } from "@/modules/assets/schemas/asset.schema";
import {
  createAssetCategory,
  listAssetCategories,
} from "@/modules/assets/services/asset.service";

export async function GET() {
  try {
    await requireApiPermission(PERMISSIONS.ASSET_READ);
    const data = await listAssetCategories();
    return apiSuccess(data);
  } catch (error) {
    return apiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    await requireApiPermission(PERMISSIONS.ASSET_MANAGE);
    const body = await request.json();
    const parsed = createAssetCategorySchema.parse(body);
    const cat = await createAssetCategory(parsed);
    return apiSuccess(cat, { status: 201 });
  } catch (error) {
    return apiError(error);
  }
}
