import { NextRequest } from "next/server";
import { requireApiAuth } from "@/middleware/auth-guard";
import { seedStandardLeaveTypes } from "@/modules/leaves/services/leave-config.service";
import { apiError, apiSuccess } from "@/utils/api-response";
import { extractRequestMetadata } from "@/utils/request";

export async function POST(request: NextRequest) {
  try {
    const actor = await requireApiAuth();
    const meta = extractRequestMetadata(request);
    const result = await seedStandardLeaveTypes(actor, meta);
    return apiSuccess(result, {
      status: 201,
      message: `Added ${result.createdCount} standard leave type template(s)`,
    });
  } catch (error) {
    return apiError(error);
  }
}
