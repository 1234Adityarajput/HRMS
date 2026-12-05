import { NextRequest } from "next/server";
import { requireApiPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { apiSuccess, apiError } from "@/utils/api-response";
import { createDocumentCategorySchema } from "@/modules/documents/schemas/document.schema";
import {
  createDocumentCategory,
  listDocumentCategories,
} from "@/modules/documents/services/document.service";

export async function GET() {
  try {
    await requireApiPermission(PERMISSIONS.DOCUMENT_SELF);
    const data = await listDocumentCategories();
    return apiSuccess(data);
  } catch (error) {
    return apiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    await requireApiPermission(PERMISSIONS.DOCUMENT_MANAGE);
    const body = await request.json();
    const parsed = createDocumentCategorySchema.parse(body);
    const cat = await createDocumentCategory(parsed);
    return apiSuccess(cat, { status: 201 });
  } catch (error) {
    return apiError(error);
  }
}
