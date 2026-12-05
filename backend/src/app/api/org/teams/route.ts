import { NextRequest } from "next/server";
import { requireApiAuth } from "@/middleware/auth-guard";
import {
  createTeamForActor,
  listTeamsForActor,
} from "@/modules/org/services/team-transfer.service";
import { apiError, apiSuccess } from "@/utils/api-response";
import { extractRequestMetadata } from "@/utils/request";

export async function GET(request: NextRequest) {
  try {
    const actor = await requireApiAuth();
    const sp = request.nextUrl.searchParams;
    const result = await listTeamsForActor(actor, {
      page: sp.get("page") ?? undefined,
      pageSize: sp.get("pageSize") ?? undefined,
      search: sp.get("search") ?? undefined,
      departmentId: sp.get("departmentId") ?? undefined,
      branchId: sp.get("branchId") ?? undefined,
      isActive: sp.get("isActive") ?? undefined,
      sortBy: sp.get("sortBy") ?? undefined,
      sortOrder: sp.get("sortOrder") ?? undefined,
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
    const created = await createTeamForActor(actor, body, meta);
    return apiSuccess(created, {
      status: 201,
      message: "Team created successfully",
    });
  } catch (error) {
    return apiError(error);
  }
}
