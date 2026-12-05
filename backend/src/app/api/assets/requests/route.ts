import { NextRequest } from "next/server";
import { requireApiPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { apiSuccess, apiError } from "@/utils/api-response";
import { createAssetRequestSchema } from "@/modules/assets/schemas/asset.schema";
import {
  createAssetRequest,
  listAssetRequests,
} from "@/modules/assets/services/asset.service";

export async function GET() {
  try {
    const actor = await requireApiPermission(PERMISSIONS.ASSET_SELF);
    const data = await listAssetRequests(actor);
    return apiSuccess(data);
  } catch (error) {
    return apiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const actor = await requireApiPermission(PERMISSIONS.ASSET_SELF);
    const body = await request.json();
    const parsed = createAssetRequestSchema.parse(body);
    const req = await createAssetRequest(actor, parsed);
    return apiSuccess(req, { status: 201 });
  } catch (error) {
    return apiError(error);
  }
}
