import { NextRequest } from "next/server";
import { requireApiAuth } from "@/middleware/auth-guard";
import { updateRolePermissions } from "@/modules/roles/services/role.service";
import { apiError, apiSuccess } from "@/utils/api-response";
import { extractRequestMetadata } from "@/utils/request";
import { uuidSchema } from "@/validators/common";

export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireApiAuth();
    const { id } = await context.params;
    const body = await request.json();
    const meta = extractRequestMetadata(request);

    const result = await updateRolePermissions(
      actor,
      uuidSchema.parse(id),
      body,
      meta
    );
    return apiSuccess(result, {
      message: "Role permissions updated successfully",
    });
  } catch (error) {
    return apiError(error);
  }
}
