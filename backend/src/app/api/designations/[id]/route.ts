import { NextRequest } from "next/server";
import { requireApiAuth } from "@/middleware/auth-guard";
import {
  getDesignationDetail,
  updateDesignation,
} from "@/modules/designations/services/designation.service";
import { apiError, apiSuccess } from "@/utils/api-response";
import { extractRequestMetadata } from "@/utils/request";
import { uuidSchema } from "@/validators/common";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireApiAuth();
    const { id } = await context.params;
    const designation = await getDesignationDetail(actor, uuidSchema.parse(id));
    return apiSuccess(designation);
  } catch (error) {
    return apiError(error);
  }
}

export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireApiAuth();
    const { id } = await context.params;
    const body = await request.json();
    const meta = extractRequestMetadata(request);

    const updated = await updateDesignation(
      actor,
      uuidSchema.parse(id),
      body,
      meta
    );
    return apiSuccess(updated, {
      message: "Designation updated successfully",
    });
  } catch (error) {
    return apiError(error);
  }
}
