import { NextRequest } from "next/server";
import { requireApiAuth } from "@/middleware/auth-guard";
import { endBreakForActor } from "@/modules/attendance/services/attendance.service";
import { apiError, apiSuccess } from "@/utils/api-response";
import { extractRequestMetadata } from "@/utils/request";

export async function POST(request: NextRequest) {
  try {
    const actor = await requireApiAuth();
    const meta = extractRequestMetadata(request);
    const record = await endBreakForActor(actor, meta);
    return apiSuccess(record, { message: "Break ended" });
  } catch (error) {
    return apiError(error);
  }
}
