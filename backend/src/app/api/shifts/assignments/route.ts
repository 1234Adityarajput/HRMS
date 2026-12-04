import { NextRequest } from "next/server";
import { requireApiAuth } from "@/middleware/auth-guard";
import { assignShiftToTargets } from "@/modules/shifts/services/shift.service";
import { apiError, apiSuccess } from "@/utils/api-response";
import { extractRequestMetadata } from "@/utils/request";

export async function POST(request: NextRequest) {
  try {
    const actor = await requireApiAuth();
    const body = await request.json();
    const meta = extractRequestMetadata(request);
    const result = await assignShiftToTargets(actor, body, meta);
    return apiSuccess(result, {
      status: 201,
      message: `Shift assigned to ${result.assignedCount} employee(s)`,
    });
  } catch (error) {
    return apiError(error);
  }
}
