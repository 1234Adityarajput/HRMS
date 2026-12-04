import { NextRequest } from "next/server";
import { requireApiAuth } from "@/middleware/auth-guard";
import { attendanceActionNoteSchema } from "@/modules/attendance/schemas/attendance.schema";
import { checkOutForActor } from "@/modules/attendance/services/attendance.service";
import { apiError, apiSuccess } from "@/utils/api-response";
import { extractRequestMetadata } from "@/utils/request";

export async function POST(request: NextRequest) {
  try {
    const actor = await requireApiAuth();
    const raw = await request.json().catch(() => ({}));
    const { notes } = attendanceActionNoteSchema.parse(raw);
    const meta = extractRequestMetadata(request);

    const record = await checkOutForActor(actor, notes, meta);
    return apiSuccess(record, {
      message: "Check-out recorded successfully",
    });
  } catch (error) {
    return apiError(error);
  }
}
