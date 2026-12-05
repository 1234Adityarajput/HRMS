import { NextRequest } from "next/server";
import { requireApiPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { apiSuccess, apiError } from "@/utils/api-response";
import { createAdvanceSchema } from "@/modules/expenses/schemas/expense.schema";
import {
  createAdvance,
  listAdvances,
} from "@/modules/expenses/services/expense.service";

export async function GET() {
  try {
    const actor = await requireApiPermission(PERMISSIONS.EXPENSE_SELF);
    const data = await listAdvances(actor);
    return apiSuccess(data);
  } catch (error) {
    return apiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const actor = await requireApiPermission(PERMISSIONS.EXPENSE_SELF);
    const body = await request.json();
    const parsed = createAdvanceSchema.parse(body);
    const adv = await createAdvance(actor, parsed);
    return apiSuccess(adv, { status: 201 });
  } catch (error) {
    return apiError(error);
  }
}
