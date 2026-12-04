import { NextRequest } from "next/server";
import { requireApiAuth } from "@/middleware/auth-guard";
import {
  createLeavePolicy,
  listLeavePolicies,
} from "@/modules/leaves/services/leave-config.service";
import { apiError, apiSuccess } from "@/utils/api-response";
import { extractRequestMetadata } from "@/utils/request";

export async function GET() {
  try {
    const actor = await requireApiAuth();
    const policies = await listLeavePolicies(actor);
    return apiSuccess(policies);
  } catch (error) {
    return apiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const actor = await requireApiAuth();
    const body = await request.json();
    const meta = extractRequestMetadata(request);
    const created = await createLeavePolicy(actor, body, meta);
    return apiSuccess(created, {
      status: 201,
      message: "Leave policy created successfully",
    });
  } catch (error) {
    return apiError(error);
  }
}
