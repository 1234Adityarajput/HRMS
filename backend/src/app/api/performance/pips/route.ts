import { NextRequest } from "next/server";
import { requireApiPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { apiSuccess, apiError } from "@/utils/api-response";
import { createPipSchema } from "@/modules/performance/schemas/performance.schema";
import {
  createPip,
  listPips,
} from "@/modules/performance/services/feedback-pip.service";

export async function GET() {
  try {
    const actor = await requireApiPermission(PERMISSIONS.PERFORMANCE_SELF);
    const pips = await listPips(actor);
    return apiSuccess(pips);
  } catch (error) {
    return apiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const actor = await requireApiPermission(PERMISSIONS.PERFORMANCE_PIP_MANAGE);
    const body = await request.json();
    const parsed = createPipSchema.parse(body);
    const pip = await createPip(actor, parsed);
    return apiSuccess(pip, { status: 201 });
  } catch (error) {
    return apiError(error);
  }
}
