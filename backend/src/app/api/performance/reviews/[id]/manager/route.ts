import { NextRequest } from "next/server";
import { requireApiPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { apiSuccess, apiError } from "@/utils/api-response";
import { managerReviewSchema } from "@/modules/performance/schemas/performance.schema";
import { submitManagerReview } from "@/modules/performance/services/performance.service";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireApiPermission(PERMISSIONS.PERFORMANCE_REVIEW);
    const { id } = await context.params;
    const body = await request.json();
    const parsed = managerReviewSchema.parse(body);
    const updated = await submitManagerReview(actor, id, parsed);
    return apiSuccess(updated);
  } catch (error) {
    return apiError(error);
  }
}
