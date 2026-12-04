import { NextRequest } from "next/server";
import { requireApiAuth } from "@/middleware/auth-guard";
import { deleteHoliday } from "@/modules/attendance/services/attendance.service";
import { apiError, apiSuccess } from "@/utils/api-response";
import { extractRequestMetadata } from "@/utils/request";

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireApiAuth();
    const { id } = await context.params;
    const meta = extractRequestMetadata(request);
    const result = await deleteHoliday(actor, id, meta);
    return apiSuccess(result, { message: "Company holiday deleted" });
  } catch (error) {
    return apiError(error);
  }
}
