import { isFullAccessRole } from "@/types/auth";
import { NextRequest } from "next/server";
import { requireApiPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { apiSuccess, apiError } from "@/utils/api-response";
import { getOnboardingById } from "@/modules/onboarding/services/onboarding.service";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireApiPermission(PERMISSIONS.ONBOARDING_SELF);
    const { id } = await context.params;
    const ob = await getOnboardingById(actor, id);
    return apiSuccess(ob);
  } catch (error) {
    return apiError(error);
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { requireApiAuth } = await import("@/middleware/auth-guard");
    const actor = await requireApiAuth();
    if (!isFullAccessRole(actor.role) && actor.role !== "MANAGER") {
      return apiError(new Error("Forbidden: Admin or Manager access required"));
    }
    const { id } = await context.params;
    const { prisma } = await import("@/lib/db/prisma");
    await prisma.employeeOnboarding.delete({ where: { id } });
    return apiSuccess({ deleted: true, id }, { message: "Onboarding record deleted" });
  } catch (error) {
    return apiError(error);
  }
}
