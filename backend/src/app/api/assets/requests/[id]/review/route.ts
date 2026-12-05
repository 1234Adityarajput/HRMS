import { NextRequest } from "next/server";
import { requireApiPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { apiSuccess, apiError } from "@/utils/api-response";
import { reviewAssetRequestSchema } from "@/modules/assets/schemas/asset.schema";
import { reviewAssetRequest } from "@/modules/assets/services/asset.service";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireApiPermission(PERMISSIONS.ASSET_APPROVE);
    const { id } = await context.params;
    const body = await request.json();
    const parsed = reviewAssetRequestSchema.parse(body);
    const updated = await reviewAssetRequest(
      actor,
      id,
      parsed.status,
      parsed.reviewComment
    );
    return apiSuccess(updated);
  } catch (error) {
    return apiError(error);
  }
}
