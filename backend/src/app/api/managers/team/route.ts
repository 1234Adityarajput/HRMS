import { NextRequest } from "next/server";
import { requireApiAuth } from "@/middleware/auth-guard";
import { getAssignedTeamForActor } from "@/modules/managers/services/manager.service";
import { apiError, apiSuccess } from "@/utils/api-response";
import { uuidSchema } from "@/validators/common";

export async function GET(request: NextRequest) {
  try {
    const actor = await requireApiAuth();
    const sp = request.nextUrl.searchParams;
    const managerIdParam = sp.get("managerId");
    const includeHistory = sp.get("includeHistory") === "true";
    const managerId = managerIdParam ? uuidSchema.parse(managerIdParam) : undefined;

    const assignments = await getAssignedTeamForActor(
      actor,
      managerId,
      includeHistory
    );
    return apiSuccess(assignments);
  } catch (error) {
    return apiError(error);
  }
}
