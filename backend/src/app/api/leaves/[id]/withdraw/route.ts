import { NextRequest } from "next/server";
import { requireApiAuth } from "@/middleware/auth-guard";
import { withdrawLeaveApplication } from "@/modules/leaves/services/leave-application.service";
import { apiError, apiSuccess } from "@/utils/api-response";
import { extractRequestMetadata } from "@/utils/request";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireApiAuth();
    const { id } = await context.params;
    const meta = extractRequestMetadata(request);
    const updated = await withdrawLeaveApplication(actor, id, meta);
    return apiSuccess(updated, {
      message: "Leave application withdrawn and balance released",
    });
  } catch (error) {
    return apiError(error);
  }
}
