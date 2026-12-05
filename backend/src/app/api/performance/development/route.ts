import { NextRequest } from "next/server";
import { requireApiPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { apiSuccess, apiError } from "@/utils/api-response";
import { developmentRecSchema } from "@/modules/performance/schemas/performance.schema";
import {
  createDevelopmentRec,
  listDevelopmentRecs,
} from "@/modules/performance/services/feedback-pip.service";

export async function GET() {
  try {
    const actor = await requireApiPermission(PERMISSIONS.PERFORMANCE_SELF);
    const list = await listDevelopmentRecs(actor);
    return apiSuccess(list);
  } catch (error) {
    return apiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    await requireApiPermission(PERMISSIONS.PERFORMANCE_REVIEW);
    const body = await request.json();
    const parsed = developmentRecSchema.parse(body);
    const rec = await createDevelopmentRec(parsed);
    return apiSuccess(rec, { status: 201 });
  } catch (error) {
    return apiError(error);
  }
}
