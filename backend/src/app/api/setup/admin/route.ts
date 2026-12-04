import { NextRequest } from "next/server";
import {
  bootstrapInitialAdmin,
  getInitialSetupStatus,
} from "@/modules/auth/services/setup.service";
import { apiError, apiSuccess } from "@/utils/api-response";
import { extractRequestMetadata } from "@/utils/request";

export async function GET() {
  try {
    const status = await getInitialSetupStatus();
    return apiSuccess(status);
  } catch (error) {
    return apiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const meta = extractRequestMetadata(request);
    const result = await bootstrapInitialAdmin(body, {
      ipAddress: meta.ipAddress,
    });

    return apiSuccess(result, {
      status: 201,
      message: "Initial company and administrator account created.",
    });
  } catch (error) {
    return apiError(error);
  }
}
