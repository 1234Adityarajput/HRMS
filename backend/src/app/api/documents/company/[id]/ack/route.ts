import { NextRequest } from "next/server";
import { requireApiPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { apiSuccess, apiError } from "@/utils/api-response";
import { acknowledgeCompanyDocument } from "@/modules/documents/services/document.service";

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireApiPermission(PERMISSIONS.DOCUMENT_SELF);
    const { id } = await context.params;
    const ack = await acknowledgeCompanyDocument(actor, id);
    return apiSuccess(ack);
  } catch (error) {
    return apiError(error);
  }
}
