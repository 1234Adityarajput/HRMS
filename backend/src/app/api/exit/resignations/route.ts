import { NextRequest } from "next/server";
import { requireApiPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { apiSuccess, apiError } from "@/utils/api-response";
import { submitResignationSchema } from "@/modules/exit/schemas/exit.schema";
import {
  listResignations,
  submitResignation,
} from "@/modules/exit/services/exit.service";

export async function GET() {
  try {
    const actor = await requireApiPermission(PERMISSIONS.EXIT_SELF);
    const data = await listResignations(actor);
    return apiSuccess(data);
  } catch (error) {
    return apiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const actor = await requireApiPermission(PERMISSIONS.EXIT_SELF);
    const body = await request.json();
    const parsed = submitResignationSchema.parse(body);
    const req = await submitResignation(actor, parsed);
    return apiSuccess(req, { status: 201 });
  } catch (error) {
    return apiError(error);
  }
}
