import { NextRequest } from "next/server";
import { requireApiAuth } from "@/middleware/auth-guard";
import {
  createLeaveType,
  listLeaveTypesForActor,
} from "@/modules/leaves/services/leave-config.service";
import { apiError, apiSuccess } from "@/utils/api-response";
import { extractRequestMetadata } from "@/utils/request";

export async function GET(request: NextRequest) {
  try {
    const actor = await requireApiAuth();
    const sp = request.nextUrl.searchParams;
    const result = await listLeaveTypesForActor(actor, {
      page: sp.get("page") ?? undefined,
      pageSize: sp.get("pageSize") ?? undefined,
      search: sp.get("search") ?? undefined,
      isActive: sp.get("isActive") ?? undefined,
      isPaid: sp.get("isPaid") ?? undefined,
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
    const created = await createLeaveType(actor, body, meta);
    return apiSuccess(created, {
      status: 201,
      message: "Leave type created successfully",
    });
  } catch (error) {
    return apiError(error);
  }
}
