import { NextRequest } from "next/server";
import { requireApiAuth } from "@/middleware/auth-guard";
import { reassignLeaveApprover } from "@/modules/leaves/services/leave-application.service";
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
    const updated = await reassignLeaveApprover(actor, id, body, meta);
    return apiSuccess(updated, { message: "Leave approver reassigned" });
  } catch (error) {
    return apiError(error);
  }
}
