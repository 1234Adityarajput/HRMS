import { NextRequest } from "next/server";
import { requireApiAuth } from "@/middleware/auth-guard";
import {
  createCostCenterForAdmin,
  listCostCentersForActor,
} from "@/modules/org/services/org-structure.service";
import { apiError, apiSuccess } from "@/utils/api-response";
import { extractRequestMetadata } from "@/utils/request";

export async function GET() {
  try {
    const actor = await requireApiAuth();
    const data = await listCostCentersForActor(actor);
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
    const created = await createCostCenterForAdmin(actor, body, meta);
    return apiSuccess(created, {
      status: 201,
      message: "Cost center created successfully",
    });
  } catch (error) {
    return apiError(error);
  }
}
