import { NextRequest } from "next/server";
import { requireApiPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { apiSuccess, apiError } from "@/utils/api-response";
import { uploadEmployeeDocumentSchema } from "@/modules/documents/schemas/document.schema";
import {
  listEmployeeDocuments,
  uploadEmployeeDocument,
} from "@/modules/documents/services/document.service";

export async function GET() {
  try {
    const actor = await requireApiPermission(PERMISSIONS.DOCUMENT_SELF);
    const data = await listEmployeeDocuments(actor);
    return apiSuccess(data);
  } catch (error) {
    return apiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const actor = await requireApiPermission(PERMISSIONS.DOCUMENT_SELF);
    const body = await request.json();
    const parsed = uploadEmployeeDocumentSchema.parse(body);
    const doc = await uploadEmployeeDocument(actor, parsed);
    return apiSuccess(doc, { status: 201 });
  } catch (error) {
    return apiError(error);
  }
}
