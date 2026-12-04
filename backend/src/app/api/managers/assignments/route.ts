import { NextRequest } from "next/server";
import { requireApiAuth } from "@/middleware/auth-guard";
import { assignReportingManager } from "@/modules/managers/services/manager.service";
import { apiError, apiSuccess } from "@/utils/api-response";
import { extractRequestMetadata } from "@/utils/request";

export async function POST(request: NextRequest) {
  try {
    const actor = await requireApiAuth();
    const body = await request.json();
    const meta = extractRequestMetadata(request);

    const assignment = await assignReportingManager(actor, body, meta);
    return apiSuccess(assignment, {
      status: 201,
      message: "Reporting manager assigned successfully",
    });
  } catch (error) {
    return apiError(error);
  }
}
