import { NextRequest } from "next/server";
import { requireApiPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { apiSuccess, apiError } from "@/utils/api-response";
import { createExpenseClaimSchema } from "@/modules/expenses/schemas/expense.schema";
import {
  createExpenseClaim,
  listExpenseClaims,
} from "@/modules/expenses/services/expense.service";

export async function GET(request: NextRequest) {
  try {
    const actor = await requireApiPermission(PERMISSIONS.EXPENSE_SELF);
    const { searchParams } = new URL(request.url);
    const data = await listExpenseClaims(
      actor,
      searchParams.get("status") ?? undefined
    );
    return apiSuccess(data);
  } catch (error) {
    return apiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const actor = await requireApiPermission(PERMISSIONS.EXPENSE_SELF);
    const body = await request.json();
    const parsed = createExpenseClaimSchema.parse(body);
    const claim = await createExpenseClaim(actor, parsed);
    return apiSuccess(claim, { status: 201 });
  } catch (error) {
    return apiError(error);
  }
}
