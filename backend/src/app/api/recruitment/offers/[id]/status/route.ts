import { NextRequest } from "next/server";
import { requireApiPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { apiSuccess, apiError } from "@/utils/api-response";
import { updateOfferStatusSchema } from "@/modules/recruitment/schemas/recruitment.schema";
import { updateOfferStatus } from "@/modules/recruitment/services/hiring.service";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireApiPermission(PERMISSIONS.RECRUITMENT_OFFER_MANAGE);
    const { id } = await context.params;
    const body = await request.json();
    const parsed = updateOfferStatusSchema.parse(body);
    const updated = await updateOfferStatus(actor, id, parsed.status);
    return apiSuccess(updated);
  } catch (error) {
    return apiError(error);
  }
}
