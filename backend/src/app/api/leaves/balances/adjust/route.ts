import { NextRequest } from "next/server";
import { requireApiAuth } from "@/middleware/auth-guard";
import { adjustLeaveBalanceManually } from "@/modules/leaves/services/leave-config.service";
import { apiError, apiSuccess } from "@/utils/api-response";
import { extractRequestMetadata } from "@/utils/request";

export async function POST(request: NextRequest) {
  try {
    const actor = await requireApiAuth();
    const body = await request.json();
    const meta = extractRequestMetadata(request);
    const result = await adjustLeaveBalanceManually(actor, body, meta);
    return apiSuccess(result, {
      status: 201,
      message: "Leave balance adjusted and logged",
    });
  } catch (error) {
    return apiError(error);
  }
}
