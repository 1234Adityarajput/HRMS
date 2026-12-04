import { NextRequest } from "next/server";
import { requireApiAuth } from "@/middleware/auth-guard";
import {
  getAttendancePolicyAndHolidays,
  updateAttendancePolicy,
} from "@/modules/attendance/services/attendance.service";
import { apiError, apiSuccess } from "@/utils/api-response";
import { extractRequestMetadata } from "@/utils/request";

export async function GET() {
  try {
    const actor = await requireApiAuth();
    const data = await getAttendancePolicyAndHolidays(actor);
    return apiSuccess(data);
  } catch (error) {
    return apiError(error);
  }
}

export async function PUT(request: NextRequest) {
  try {
    const actor = await requireApiAuth();
    const body = await request.json();
    const meta = extractRequestMetadata(request);
    const saved = await updateAttendancePolicy(actor, body, meta);
    return apiSuccess(saved, {
      message: "Attendance policy updated successfully",
    });
  } catch (error) {
    return apiError(error);
  }
}
