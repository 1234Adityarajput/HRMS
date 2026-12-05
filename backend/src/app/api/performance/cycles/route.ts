import { NextRequest } from "next/server";
import { requireApiPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { apiSuccess, apiError } from "@/utils/api-response";
import { createCycleSchema } from "@/modules/performance/schemas/performance.schema";
import {
  createCycle,
  listCycles,
} from "@/modules/performance/services/performance.service";

export async function GET() {
  try {
    await requireApiPermission(PERMISSIONS.PERFORMANCE_SELF);
    const cycles = await listCycles();
    return apiSuccess(cycles);
  } catch (error) {
    return apiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const actor = await requireApiPermission(PERMISSIONS.PERFORMANCE_MANAGE);
    const body = await request.json();
    const parsed = createCycleSchema.parse(body);
    const cycle = await createCycle(actor, parsed);
    return apiSuccess(cycle, { status: 201 });
  } catch (error) {
    return apiError(error);
  }
}
