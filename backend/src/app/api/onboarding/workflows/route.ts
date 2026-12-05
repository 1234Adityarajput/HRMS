import { NextRequest } from "next/server";
import { requireApiPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { apiSuccess, apiError } from "@/utils/api-response";
import { createWorkflowSchema } from "@/modules/onboarding/schemas/onboarding.schema";
import {
  createWorkflow,
  listWorkflows,
} from "@/modules/onboarding/services/onboarding.service";

export async function GET() {
  try {
    await requireApiPermission(PERMISSIONS.ONBOARDING_READ);
    const data = await listWorkflows();
    return apiSuccess(data);
  } catch (error) {
    return apiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const actor = await requireApiPermission(PERMISSIONS.ONBOARDING_MANAGE);
    const body = await request.json();
    const parsed = createWorkflowSchema.parse(body);
    const wf = await createWorkflow(actor, parsed);
    return apiSuccess(wf, { status: 201 });
  } catch (error) {
    return apiError(error);
  }
}
