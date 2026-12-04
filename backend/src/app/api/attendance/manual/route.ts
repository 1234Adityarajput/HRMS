import { NextRequest } from "next/server";
import { requireApiAuth } from "@/middleware/auth-guard";
import { recordManualAttendance } from "@/modules/attendance/services/attendance.service";
import { apiError, apiSuccess } from "@/utils/api-response";
import { extractRequestMetadata } from "@/utils/request";

export async function POST(request: NextRequest) {
  try {
    const actor = await requireApiAuth();
    const body = await request.json();
    const meta = extractRequestMetadata(request);
    const saved = await recordManualAttendance(actor, body, meta);
    return apiSuccess(saved, {
      message: "Attendance record saved by administrator",
    });
  } catch (error) {
    return apiError(error);
  }
}
