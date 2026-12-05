import { NextRequest } from "next/server";
import { requireApiPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { apiSuccess, apiError } from "@/utils/api-response";
import { completeEmployeeExit } from "@/modules/exit/services/exit.service";

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireApiPermission(PERMISSIONS.EXIT_MANAGE);
    const { id } = await context.params;
    const updated = await completeEmployeeExit(actor, id);
    return apiSuccess(updated);
  } catch (error) {
    return apiError(error);
  }
}
