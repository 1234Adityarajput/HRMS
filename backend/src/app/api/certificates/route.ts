import { NextRequest } from "next/server";
import { requireApiPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { apiSuccess, apiError } from "@/utils/api-response";
import { issueCertificateSchema } from "@/modules/documents/schemas/document.schema";
import {
  issueCertificate,
  listIssuedCertificates,
} from "@/modules/documents/services/document.service";

export async function GET() {
  try {
    const actor = await requireApiPermission(PERMISSIONS.DOCUMENT_SELF);
    const data = await listIssuedCertificates(actor);
    return apiSuccess(data);
  } catch (error) {
    return apiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const actor = await requireApiPermission(PERMISSIONS.CERTIFICATE_MANAGE);
    const body = await request.json();
    const parsed = issueCertificateSchema.parse(body);
    const cert = await issueCertificate(actor, parsed);
    return apiSuccess(cert, { status: 201 });
  } catch (error) {
    return apiError(error);
  }
}
