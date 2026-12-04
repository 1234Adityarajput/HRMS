import { NextRequest } from "next/server";
import { requireApiAuth } from "@/middleware/auth-guard";
import { createHoliday } from "@/modules/attendance/services/attendance.service";
import { apiError, apiSuccess } from "@/utils/api-response";
import { extractRequestMetadata } from "@/utils/request";

export async function POST(request: NextRequest) {
  try {
    const actor = await requireApiAuth();
    const body = await request.json();
    const meta = extractRequestMetadata(request);
    const holiday = await createHoliday(actor, body, meta);
    return apiSuccess(holiday, {
      status: 201,
      message: "Company holiday created",
    });
  } catch (error) {
    return apiError(error);
  }
}
