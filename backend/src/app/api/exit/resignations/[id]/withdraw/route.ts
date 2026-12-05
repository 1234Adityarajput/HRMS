import { NextRequest } from "next/server";
import { requireApiPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { apiSuccess, apiError } from "@/utils/api-response";
import { withdrawResignationSchema } from "@/modules/exit/schemas/exit.schema";
import { withdrawResignation } from "@/modules/exit/services/exit.service";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireApiPermission(PERMISSIONS.EXIT_SELF);
    const { id } = await context.params;
    const body = await request.json();
    const parsed = withdrawResignationSchema.parse(body);
    const updated = await withdrawResignation(actor, id, parsed.withdrawalReason);
    return apiSuccess(updated);
  } catch (error) {
    return apiError(error);
  }
}
