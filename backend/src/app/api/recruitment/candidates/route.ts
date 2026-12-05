import { NextRequest } from "next/server";
import { requireApiPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { apiSuccess, apiError } from "@/utils/api-response";
import { createCandidateSchema } from "@/modules/recruitment/schemas/recruitment.schema";
import {
  createCandidate,
  listCandidates,
} from "@/modules/recruitment/services/recruitment.service";

export async function GET(request: NextRequest) {
  try {
    await requireApiPermission(PERMISSIONS.RECRUITMENT_READ);
    const { searchParams } = new URL(request.url);
    const data = await listCandidates(searchParams.get("search") ?? undefined);
    return apiSuccess(data);
  } catch (error) {
    return apiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const actor = await requireApiPermission(PERMISSIONS.RECRUITMENT_MANAGE);
    const body = await request.json();
    const parsed = createCandidateSchema.parse(body);
    const candidate = await createCandidate(actor, parsed);
    return apiSuccess(candidate, { status: 201 });
  } catch (error) {
    return apiError(error);
  }
}
