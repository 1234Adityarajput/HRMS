import { NextRequest } from "next/server";
import { encode } from "next-auth/jwt";
import {
  DEFAULT_SESSION_MAX_AGE_SECONDS,
  REMEMBER_ME_MAX_AGE_SECONDS,
  SESSION_COOKIE_NAME,
} from "@/lib/auth/auth.base";
import { requireAuthSecret } from "@/lib/env";
import { loginCredentialsSchema } from "@/modules/auth/schemas/auth.schema";
import { authenticateCredentials } from "@/modules/auth/services/auth.service";
import { apiError, apiSuccess } from "@/utils/api-response";
import { UnauthorizedError } from "@/utils/errors";
import { extractRequestMetadata } from "@/utils/request";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = loginCredentialsSchema.parse(body);
    const meta = extractRequestMetadata(request);

    const user = await authenticateCredentials(
      parsed.email,
      parsed.password,
      meta,
      parsed.rememberMe
    );

    if (!user) {
      throw new UnauthorizedError(
        "Invalid credentials, inactive account, or too many failed attempts."
      );
    }

    const maxAge = user.rememberMe
      ? REMEMBER_ME_MAX_AGE_SECONDS
      : DEFAULT_SESSION_MAX_AGE_SECONDS;

    const jwtToken = await encode({
      secret: requireAuthSecret(),
      salt: SESSION_COOKIE_NAME,
      maxAge,
      token: {
        sub: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        status: user.status,
        employeeId: user.employeeId ?? null,
        mustChangePassword: Boolean(user.mustChangePassword),
        rememberMe: user.rememberMe,
        sessionExpiresAt: Date.now() + maxAge * 1000,
      },
    });

    const response = apiSuccess(
      {
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
          status: user.status,
          employeeId: user.employeeId ?? null,
          mustChangePassword: user.mustChangePassword,
        },
      },
      { message: "Signed in successfully" }
    );

    response.cookies.set(SESSION_COOKIE_NAME, jwtToken, {
      httpOnly: true,
      sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
      path: "/",
      secure: process.env.NODE_ENV === "production",
      maxAge,
    });

    return response;
  } catch (error) {
    return apiError(error);
  }
}
