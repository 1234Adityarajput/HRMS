import { NextRequest } from "next/server";
import { requireApiAuth } from "@/middleware/auth-guard";
import { decideAdvanceForAdmin } from "@/modules/payroll/services/payroll-operations.service";
import { apiError, apiSuccess } from "@/utils/api-response";
import { extractRequestMetadata } from "@/utils/request";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireApiAuth();
    const { id } = await context.params;
    const body = await request.json();
    const meta = extractRequestMetadata(request);
    const updated = await decideAdvanceForAdmin(actor, id, body, meta);
    return apiSuccess(updated, {
      message: "Salary advance status updated successfully",
    });
  } catch (error) {
    return apiError(error);
  }
}
