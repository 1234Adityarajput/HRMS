import { NextRequest } from "next/server";
import { requireApiAuth } from "@/middleware/auth-guard";
import {
  createShift,
  listShifts,
} from "@/modules/shifts/services/shift.service";
import { apiError, apiSuccess } from "@/utils/api-response";
import { extractRequestMetadata } from "@/utils/request";

export async function GET(request: NextRequest) {
  try {
    const actor = await requireApiAuth();
    const sp = request.nextUrl.searchParams;
    const result = await listShifts(actor, {
      page: sp.get("page") ? Number(sp.get("page")) : undefined,
      pageSize: sp.get("pageSize") ? Number(sp.get("pageSize")) : undefined,
      search: sp.get("search") ?? undefined,
      shiftType: (sp.get("shiftType") as never) ?? undefined,
      isActive: (sp.get("isActive") as never) ?? undefined,
      sortBy: (sp.get("sortBy") as never) ?? undefined,
      sortOrder: (sp.get("sortOrder") as never) ?? undefined,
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
    const created = await createShift(actor, body, meta);
    return apiSuccess(created, {
      status: 201,
      message: "Shift created successfully",
    });
  } catch (error) {
    return apiError(error);
  }
}
