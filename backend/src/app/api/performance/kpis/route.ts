import { NextRequest } from "next/server";
import { requireApiPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { apiSuccess, apiError } from "@/utils/api-response";
import { createKpiSchema } from "@/modules/performance/schemas/performance.schema";
import {
  createKpi,
  listKpis,
} from "@/modules/performance/services/performance.service";

export async function GET() {
  try {
    await requireApiPermission(PERMISSIONS.PERFORMANCE_SELF);
    const kpis = await listKpis();
    return apiSuccess(kpis);
  } catch (error) {
    return apiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const actor = await requireApiPermission(PERMISSIONS.PERFORMANCE_MANAGE);
    const body = await request.json();
    const parsed = createKpiSchema.parse(body);
    const kpi = await createKpi(actor, parsed);
    return apiSuccess(kpi, { status: 201 });
  } catch (error) {
    return apiError(error);
  }
}
