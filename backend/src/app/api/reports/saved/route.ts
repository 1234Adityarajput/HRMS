import { NextRequest } from "next/server";
import { z } from "zod";
import { requireApiPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { apiSuccess, apiError } from "@/utils/api-response";
import {
  createSavedReport,
  listSavedReports,
} from "@/modules/reports/services/reports.service";

const savedReportSchema = z.object({
  name: z.string().trim().min(2).max(180),
  category: z.string().trim().min(2).max(80),
  filters: z.record(z.string(), z.unknown()).optional(),
});

export async function GET() {
  try {
    await requireApiPermission(PERMISSIONS.DASHBOARD_VIEW);
    const data = await listSavedReports();
    return apiSuccess(data);
  } catch (error) {
    return apiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const actor = await requireApiPermission(PERMISSIONS.DASHBOARD_VIEW);
    const body = await request.json();
    const parsed = savedReportSchema.parse(body);
    const report = await createSavedReport(actor, parsed);
    return apiSuccess(report, { status: 201 });
  } catch (error) {
    return apiError(error);
  }
}
