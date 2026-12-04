import { NextRequest } from "next/server";
import { requireApiAuth } from "@/middleware/auth-guard";
import { toggleLeaveTypeStatus } from "@/modules/leaves/services/leave-config.service";
import { apiError, apiSuccess } from "@/utils/api-response";
import { extractRequestMetadata } from "@/utils/request";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireApiAuth();
    const { id } = await context.params;
    const body = await request.json();
    const meta = extractRequestMetadata(request);
    const updated = await toggleLeaveTypeStatus(actor, id, body, meta);
    return apiSuccess(updated, { message: "Leave type status updated" });
  } catch (error) {
    return apiError(error);
  }
}
