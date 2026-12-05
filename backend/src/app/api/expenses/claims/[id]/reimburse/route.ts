import { NextRequest } from "next/server";
import { requireApiPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { apiSuccess, apiError } from "@/utils/api-response";
import { reimburseClaimSchema } from "@/modules/expenses/schemas/expense.schema";
import { reimburseExpenseClaim } from "@/modules/expenses/services/expense.service";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireApiPermission(PERMISSIONS.EXPENSE_REIMBURSE);
    const { id } = await context.params;
    const body = await request.json();
    const parsed = reimburseClaimSchema.parse(body);
    const payment = await reimburseExpenseClaim(actor, id, parsed);
    return apiSuccess(payment, { status: 201 });
  } catch (error) {
    return apiError(error);
  }
}
