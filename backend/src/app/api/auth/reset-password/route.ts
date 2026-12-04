import { NextRequest } from "next/server";
import { completePasswordReset } from "@/modules/auth/services/auth.service";
import { apiError, apiSuccess } from "@/utils/api-response";
import { extractRequestMetadata } from "@/utils/request";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      token?: string;
      newPassword?: string;
    };
    const meta = extractRequestMetadata(request);
    const result = await completePasswordReset(
      {
        token: body.token ?? "",
        newPassword: body.newPassword ?? "",
      },
      meta
    );

    return apiSuccess(result, {
      message: "Password has been updated. You may now sign in.",
    });
  } catch (error) {
    return apiError(error);
  }
}
