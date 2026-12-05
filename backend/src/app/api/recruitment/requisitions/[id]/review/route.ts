import { NextRequest } from "next/server";
import { requireApiPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { apiSuccess, apiError } from "@/utils/api-response";
import { reviewRequisitionSchema } from "@/modules/recruitment/schemas/recruitment.schema";
import { reviewRequisition } from "@/modules/recruitment/services/recruitment.service";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireApiPermission(PERMISSIONS.RECRUITMENT_MANAGE);
    const { id } = await context.params;
    const body = await request.json();
    const parsed = reviewRequisitionSchema.parse(body);
    const updated = await reviewRequisition(
      actor,
      id,
      parsed.action,
      parsed.rejectionReason
    );
    return apiSuccess(updated);
  } catch (error) {
    return apiError(error);
  }
}
