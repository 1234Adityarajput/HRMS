import { NextRequest } from "next/server";
import { requireApiPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { apiSuccess, apiError } from "@/utils/api-response";
import { createRequisitionSchema } from "@/modules/recruitment/schemas/recruitment.schema";
import {
  createRequisition,
  listRequisitions,
} from "@/modules/recruitment/services/recruitment.service";

export async function GET() {
  try {
    await requireApiPermission(PERMISSIONS.RECRUITMENT_READ);
    const data = await listRequisitions();
    return apiSuccess(data);
  } catch (error) {
    return apiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const actor = await requireApiPermission(PERMISSIONS.RECRUITMENT_REQUISITION);
    const body = await request.json();
    const parsed = createRequisitionSchema.parse(body);
    const created = await createRequisition(actor, parsed);
    return apiSuccess(created, { status: 201 });
  } catch (error) {
    return apiError(error);
  }
}
