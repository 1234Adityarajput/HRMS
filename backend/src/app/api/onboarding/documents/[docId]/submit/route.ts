import { NextRequest } from "next/server";
import { requireApiPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { apiSuccess, apiError } from "@/utils/api-response";
import { uploadDocSchema } from "@/modules/onboarding/schemas/onboarding.schema";
import { submitOnboardingDocument } from "@/modules/onboarding/services/onboarding.service";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ docId: string }> }
) {
  try {
    await requireApiPermission(PERMISSIONS.ONBOARDING_SELF);
    const { docId } = await context.params;
    const body = await request.json();
    const parsed = uploadDocSchema.parse(body);
    const doc = await submitOnboardingDocument(
      docId,
      parsed.fileName,
      parsed.fileUrl
    );
    return apiSuccess(doc);
  } catch (error) {
    return apiError(error);
  }
}
