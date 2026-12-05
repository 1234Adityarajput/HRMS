import { NextRequest } from "next/server";
import { requireApiPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { apiSuccess, apiError } from "@/utils/api-response";
import { verifyDocSchema } from "@/modules/onboarding/schemas/onboarding.schema";
import { verifyOnboardingDocument } from "@/modules/onboarding/services/onboarding.service";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ docId: string }> }
) {
  try {
    const actor = await requireApiPermission(PERMISSIONS.ONBOARDING_VERIFY);
    const { docId } = await context.params;
    const body = await request.json();
    const parsed = verifyDocSchema.parse(body);
    const doc = await verifyOnboardingDocument(
      actor,
      docId,
      parsed.status,
      parsed.rejectionReason
    );
    return apiSuccess(doc);
  } catch (error) {
    return apiError(error);
  }
}
