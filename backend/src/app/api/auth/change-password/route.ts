import { NextRequest } from "next/server";
import { changePasswordWithVerification } from "@/modules/auth/services/auth.service";
import { apiError, apiSuccess } from "@/utils/api-response";
import { extractRequestMetadata } from "@/utils/request";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const meta = extractRequestMetadata(request);
    const result = await changePasswordWithVerification(body, meta);
    return apiSuccess(result, {
      message:
        "Password updated successfully. You can now sign in with your new password.",
    });
  } catch (error) {
    return apiError(error);
  }
}
