import { NextRequest } from "next/server";
import { requireApiPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { apiSuccess, apiError } from "@/utils/api-response";
import { createCompanyDocumentSchema } from "@/modules/documents/schemas/document.schema";
import {
  createCompanyDocument,
  listCompanyDocuments,
} from "@/modules/documents/services/document.service";

export async function GET() {
  try {
    await requireApiPermission(PERMISSIONS.DOCUMENT_SELF);
    const data = await listCompanyDocuments();
    return apiSuccess(data);
  } catch (error) {
    return apiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const actor = await requireApiPermission(PERMISSIONS.DOCUMENT_MANAGE);
    const body = await request.json();
    const parsed = createCompanyDocumentSchema.parse(body);
    const doc = await createCompanyDocument(actor, parsed);
    return apiSuccess(doc, { status: 201 });
  } catch (error) {
    return apiError(error);
  }
}
