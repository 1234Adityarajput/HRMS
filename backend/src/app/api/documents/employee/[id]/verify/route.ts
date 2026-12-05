import { NextRequest } from "next/server";
import { requireApiPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { apiSuccess, apiError } from "@/utils/api-response";
import { verifyDocumentSchema } from "@/modules/documents/schemas/document.schema";
import { verifyEmployeeDocument } from "@/modules/documents/services/document.service";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireApiPermission(PERMISSIONS.DOCUMENT_VERIFY);
    const { id } = await context.params;
    const body = await request.json();
    const parsed = verifyDocumentSchema.parse(body);
    const updated = await verifyEmployeeDocument(
      actor,
      id,
      parsed.status,
      parsed.rejectionReason
    );
    return apiSuccess(updated);
  } catch (error) {
    return apiError(error);
  }
}
