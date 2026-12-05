import { NextRequest } from "next/server";
import { requireApiPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { apiSuccess, apiError } from "@/utils/api-response";
import { createJobOpeningSchema } from "@/modules/recruitment/schemas/recruitment.schema";
import {
  createJobOpening,
  listJobOpenings,
} from "@/modules/recruitment/services/recruitment.service";

export async function GET() {
  try {
    await requireApiPermission(PERMISSIONS.RECRUITMENT_READ);
    const data = await listJobOpenings(false);
    return apiSuccess(data);
  } catch (error) {
    return apiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const actor = await requireApiPermission(PERMISSIONS.RECRUITMENT_MANAGE);
    const body = await request.json();
    const parsed = createJobOpeningSchema.parse(body);
    const opening = await createJobOpening(actor, parsed);
    return apiSuccess(opening, { status: 201 });
  } catch (error) {
    return apiError(error);
  }
}
