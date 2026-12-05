import { NextRequest } from "next/server";
import { requireApiPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { apiSuccess, apiError } from "@/utils/api-response";
import { listReviews } from "@/modules/performance/services/performance.service";

export async function GET(request: NextRequest) {
  try {
    const actor = await requireApiPermission(PERMISSIONS.PERFORMANCE_SELF);
    const { searchParams } = new URL(request.url);
    const reviews = await listReviews(
      actor,
      searchParams.get("cycleId") ?? undefined
    );
    return apiSuccess(reviews);
  } catch (error) {
    return apiError(error);
  }
}
