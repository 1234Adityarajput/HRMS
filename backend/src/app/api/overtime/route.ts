import { NextRequest } from "next/server";
import { requireApiAuth } from "@/middleware/auth-guard";
import {
  createOvertimeRequest,
  listOvertimeRequestsForActor,
} from "@/modules/attendance/services/regularization-overtime.service";
import { apiError, apiSuccess } from "@/utils/api-response";
import { extractRequestMetadata } from "@/utils/request";

export async function GET(request: NextRequest) {
  try {
    const actor = await requireApiAuth();
    const { searchParams } = new URL(request.url);
    const result = await listOvertimeRequestsForActor(actor, {
      page: searchParams.get("page")
        ? Number(searchParams.get("page"))
        : undefined,
      pageSize: searchParams.get("pageSize")
        ? Number(searchParams.get("pageSize"))
        : undefined,
      status: searchParams.get("status") ?? undefined,
      scope: searchParams.get("scope") ?? undefined,
    });
    return apiSuccess(result.items, { pagination: result.pagination });
  } catch (error) {
    return apiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const actor = await requireApiAuth();
    const body = await request.json();
    const meta = extractRequestMetadata(request);

    const created = await createOvertimeRequest(actor, body, meta);
    return apiSuccess(created, {
      status: 201,
      message: "Overtime approval request submitted",
    });
  } catch (error) {
    return apiError(error);
  }
}
