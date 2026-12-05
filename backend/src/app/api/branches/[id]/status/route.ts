import { NextRequest } from "next/server";
import { requireApiAuth } from "@/middleware/auth-guard";
import { updateBranchStatusForAdmin } from "@/modules/org/services/org-structure.service";
import { apiError, apiSuccess } from "@/utils/api-response";
import { extractRequestMetadata } from "@/utils/request";
import { uuidSchema } from "@/validators/common";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireApiAuth();
    const { id } = await context.params;
    const body = await request.json();
    const meta = extractRequestMetadata(request);
    const updated = await updateBranchStatusForAdmin(
      actor,
      uuidSchema.parse(id),
      body,
      meta
    );
    return apiSuccess(updated, {
      message: "Branch status updated successfully",
    });
  } catch (error) {
    return apiError(error);
  }
}
