import { NextRequest } from "next/server";
import { requireApiAuth } from "@/middleware/auth-guard";
import {
  createBonusForAdmin,
  listBonusesForActor,
} from "@/modules/payroll/services/payroll-operations.service";
import { apiError, apiSuccess } from "@/utils/api-response";
import { extractRequestMetadata } from "@/utils/request";

export async function GET(request: NextRequest) {
  try {
    const actor = await requireApiAuth();
    const payMonth = request.nextUrl.searchParams.get("payMonth") ?? undefined;
    const data = await listBonusesForActor(actor, payMonth);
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
    const created = await createBonusForAdmin(actor, body, meta);
    return apiSuccess(created, {
      status: 201,
      message: "Bonus created successfully",
    });
  } catch (error) {
    return apiError(error);
  }
}
