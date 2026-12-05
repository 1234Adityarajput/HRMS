import { NextRequest } from "next/server";
import { requireApiPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { apiSuccess, apiError } from "@/utils/api-response";
import { createApplicationSchema } from "@/modules/recruitment/schemas/recruitment.schema";
import {
  createApplication,
  listApplications,
} from "@/modules/recruitment/services/recruitment.service";

export async function GET(request: NextRequest) {
  try {
    await requireApiPermission(PERMISSIONS.RECRUITMENT_READ);
    const { searchParams } = new URL(request.url);
    const data = await listApplications(
      searchParams.get("jobOpeningId") ?? undefined
    );
    return apiSuccess(data);
  } catch (error) {
    return apiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    await requireApiPermission(PERMISSIONS.RECRUITMENT_MANAGE);
    const body = await request.json();
    const parsed = createApplicationSchema.parse(body);
    const app = await createApplication(parsed);
    return apiSuccess(app, { status: 201 });
  } catch (error) {
    return apiError(error);
  }
}
