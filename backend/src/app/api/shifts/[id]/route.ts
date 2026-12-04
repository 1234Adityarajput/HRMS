import { NextRequest } from "next/server";
import { requireApiAuth } from "@/middleware/auth-guard";
import {
  deleteShift,
  getShiftDetail,
  updateShift,
} from "@/modules/shifts/services/shift.service";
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
    const shift = await getShiftDetail(actor, uuidSchema.parse(id));
    return apiSuccess(shift);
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
    const updated = await updateShift(actor, uuidSchema.parse(id), body, meta);
    return apiSuccess(updated, { message: "Shift updated successfully" });
  } catch (error) {
    return apiError(error);
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireApiAuth();
    const { id } = await context.params;
    const meta = extractRequestMetadata(request);
    const result = await deleteShift(actor, uuidSchema.parse(id), meta);
    return apiSuccess(result, { message: "Shift deleted successfully" });
  } catch (error) {
    return apiError(error);
  }
}
