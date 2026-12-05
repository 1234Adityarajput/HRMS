import { NextRequest } from "next/server";
import { requireApiAuth } from "@/middleware/auth-guard";
import {
  createIncentiveForActor,
  listIncentivesForActor,
} from "@/modules/payroll/services/payroll-operations.service";
import { apiError, apiSuccess } from "@/utils/api-response";
import { extractRequestMetadata } from "@/utils/request";

export async function GET() {
  try {
    const actor = await requireApiAuth();
    const data = await listIncentivesForActor(actor);
    return apiSuccess(data);
  } catch (error) {
    return apiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const actor = await requireApiAuth();
    const body = await request.json();
    const meta = extractRequestMetadata(request);
    const created = await createIncentiveForActor(actor, body, meta);
    return apiSuccess(created, {
      status: 201,
      message: "Incentive proposal submitted successfully",
    });
  } catch (error) {
    return apiError(error);
  }
}
