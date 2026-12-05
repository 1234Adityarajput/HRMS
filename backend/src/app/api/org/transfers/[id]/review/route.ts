import { NextRequest } from "next/server";
import { requireApiAuth } from "@/middleware/auth-guard";
import { reviewEmployeeTransferForAdmin } from "@/modules/org/services/team-transfer.service";
import { apiError, apiSuccess } from "@/utils/api-response";
import { extractRequestMetadata } from "@/utils/request";
import { uuidSchema } from "@/validators/common";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireApiAuth();
    const { id } = await context.params;
    const body = await request.json();
    const meta = extractRequestMetadata(request);
    const updated = await reviewEmployeeTransferForAdmin(
      actor,
      uuidSchema.parse(id),
      body,
      meta
    );
    return apiSuccess(updated, {
      message: "Transfer decision recorded",
    });
  } catch (error) {
    return apiError(error);
  }
}
