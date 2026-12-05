import { requireApiPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { apiSuccess, apiError } from "@/utils/api-response";
import { getDocumentsDashboard } from "@/modules/documents/services/document.service";

export async function GET() {
  try {
    const actor = await requireApiPermission(PERMISSIONS.DOCUMENT_SELF);
    const data = await getDocumentsDashboard(actor);
    return apiSuccess(data);
  } catch (error) {
    return apiError(error);
  }
}
