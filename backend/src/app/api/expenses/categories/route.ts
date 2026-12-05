import { NextRequest } from "next/server";
import { requireApiPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { apiSuccess, apiError } from "@/utils/api-response";
import { createExpenseCategorySchema } from "@/modules/expenses/schemas/expense.schema";
import {
  createExpenseCategory,
  listExpenseCategories,
} from "@/modules/expenses/services/expense.service";

export async function GET() {
  try {
    await requireApiPermission(PERMISSIONS.EXPENSE_SELF);
    const data = await listExpenseCategories();
    return apiSuccess(data);
  } catch (error) {
    return apiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    await requireApiPermission(PERMISSIONS.EXPENSE_MANAGE);
    const body = await request.json();
    const parsed = createExpenseCategorySchema.parse(body);
    const cat = await createExpenseCategory(parsed);
    return apiSuccess(cat, { status: 201 });
  } catch (error) {
    return apiError(error);
  }
}
