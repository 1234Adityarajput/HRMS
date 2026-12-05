import { NextRequest } from "next/server";
import { requireApiPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { apiSuccess, apiError } from "@/utils/api-response";
import { createGoalSchema } from "@/modules/performance/schemas/performance.schema";
import {
  createGoal,
  listGoals,
} from "@/modules/performance/services/performance.service";

export async function GET(request: NextRequest) {
  try {
    const actor = await requireApiPermission(PERMISSIONS.PERFORMANCE_SELF);
    const { searchParams } = new URL(request.url);
    const goals = await listGoals(actor, {
      employeeId: searchParams.get("employeeId") ?? undefined,
      cycleId: searchParams.get("cycleId") ?? undefined,
    });
    return apiSuccess(goals);
  } catch (error) {
    return apiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const actor = await requireApiPermission(PERMISSIONS.PERFORMANCE_SELF);
    const body = await request.json();
    const parsed = createGoalSchema.parse(body);
    const goal = await createGoal(actor, parsed);
    return apiSuccess(goal, { status: 201 });
  } catch (error) {
    return apiError(error);
  }
}
