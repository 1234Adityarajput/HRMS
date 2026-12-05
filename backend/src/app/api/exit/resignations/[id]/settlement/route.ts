import { NextRequest } from "next/server";
import { requireApiPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { apiSuccess, apiError } from "@/utils/api-response";
import { createSettlementSchema } from "@/modules/exit/schemas/exit.schema";
import { upsertFinalSettlement } from "@/modules/exit/services/exit.service";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireApiPermission(PERMISSIONS.SETTLEMENT_MANAGE);
    const { id } = await context.params;
    const body = await request.json();
    const parsed = createSettlementSchema.parse(body);
    const settlement = await upsertFinalSettlement(actor, id, parsed);
    return apiSuccess(settlement);
  } catch (error) {
    return apiError(error);
  }
}
