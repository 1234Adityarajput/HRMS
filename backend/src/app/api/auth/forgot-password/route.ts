import { NextRequest } from "next/server";
import { requestPasswordReset } from "@/modules/auth/services/auth.service";
import { apiError, apiSuccess } from "@/utils/api-response";
import { extractRequestMetadata } from "@/utils/request";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as { email?: string };
    const meta = extractRequestMetadata(request);
    await requestPasswordReset(body.email ?? "", meta);

    return apiSuccess(
      { accepted: true },
      {
        message:
          "If an active account matches that email, password reset instructions have been processed.",
      }
    );
  } catch (error) {
    return apiError(error);
  }
}
