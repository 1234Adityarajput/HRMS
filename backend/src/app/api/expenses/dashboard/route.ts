import { requireApiPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { apiSuccess, apiError } from "@/utils/api-response";
import { getExpenseDashboard } from "@/modules/expenses/services/expense.service";

export async function GET() {
  try {
    const actor = await requireApiPermission(PERMISSIONS.EXPENSE_SELF);
    const data = await getExpenseDashboard(actor);
    return apiSuccess(data);
  } catch (error) {
    return apiError(error);
  }
}
