import { NextRequest } from "next/server";
import { requireApiPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { apiSuccess, apiError } from "@/utils/api-response";
import { reviewExpenseClaimSchema } from "@/modules/expenses/schemas/expense.schema";
import { reviewExpenseClaim } from "@/modules/expenses/services/expense.service";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireApiPermission(PERMISSIONS.EXPENSE_APPROVE);
    const { id } = await context.params;
    const body = await request.json();
    const parsed = reviewExpenseClaimSchema.parse(body);
    const updated = await reviewExpenseClaim(
      actor,
      id,
      parsed.action,
      parsed.comment
    );
    return apiSuccess(updated);
  } catch (error) {
    return apiError(error);
  }
}
