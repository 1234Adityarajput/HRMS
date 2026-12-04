import { NextRequest } from "next/server";
import { requireApiAuth } from "@/middleware/auth-guard";
import { getAttendanceDetailsForActor } from "@/modules/attendance/services/attendance.service";
import { apiError, apiSuccess } from "@/utils/api-response";
import { uuidSchema } from "@/validators/common";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireApiAuth();
    const { id } = await context.params;
    const record = await getAttendanceDetailsForActor(
      actor,
      uuidSchema.parse(id)
    );
    return apiSuccess(record);
  } catch (error) {
    return apiError(error);
  }
}
