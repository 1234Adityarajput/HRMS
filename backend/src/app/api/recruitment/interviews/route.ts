import { NextRequest } from "next/server";
import { requireApiPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { apiSuccess, apiError } from "@/utils/api-response";
import { scheduleInterviewSchema } from "@/modules/recruitment/schemas/recruitment.schema";
import {
  listInterviews,
  scheduleInterview,
} from "@/modules/recruitment/services/hiring.service";

export async function GET() {
  try {
    await requireApiPermission(PERMISSIONS.RECRUITMENT_READ);
    const data = await listInterviews();
    return apiSuccess(data);
  } catch (error) {
    return apiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const actor = await requireApiPermission(PERMISSIONS.RECRUITMENT_INTERVIEW);
    const body = await request.json();
    const parsed = scheduleInterviewSchema.parse(body);
    const interview = await scheduleInterview(actor, parsed);
    return apiSuccess(interview, { status: 201 });
  } catch (error) {
    return apiError(error);
  }
}
