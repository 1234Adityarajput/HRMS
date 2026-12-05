import { NextRequest } from "next/server";
import { requireApiPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { apiSuccess, apiError } from "@/utils/api-response";
import { convertCandidateToEmployee } from "@/modules/recruitment/services/hiring.service";

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireApiPermission(PERMISSIONS.RECRUITMENT_MANAGE);
    const { id } = await context.params;
    const employee = await convertCandidateToEmployee(actor, id);
    return apiSuccess(employee, { status: 201 });
  } catch (error) {
    return apiError(error);
  }
}
