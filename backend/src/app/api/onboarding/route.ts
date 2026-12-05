import { NextRequest } from "next/server";
import { requireApiPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { apiSuccess, apiError } from "@/utils/api-response";
import { initiateOnboardingSchema } from "@/modules/onboarding/schemas/onboarding.schema";
import {
  initiateOnboarding,
  listOnboardings,
} from "@/modules/onboarding/services/onboarding.service";

export async function GET() {
  try {
    const actor = await requireApiPermission(PERMISSIONS.ONBOARDING_SELF);
    const data = await listOnboardings(actor);
    return apiSuccess(data);
  } catch (error) {
    return apiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const actor = await requireApiPermission(PERMISSIONS.ONBOARDING_MANAGE);
    const body = await request.json();
    const parsed = initiateOnboardingSchema.parse(body);
    const ob = await initiateOnboarding(actor, parsed);
    return apiSuccess(ob, { status: 201 });
  } catch (error) {
    return apiError(error);
  }
}
