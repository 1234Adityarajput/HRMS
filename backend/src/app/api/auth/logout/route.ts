import { NextRequest } from "next/server";
import { SESSION_COOKIE_NAME } from "@/lib/auth/auth.base";
import { getServerSessionUser } from "@/middleware/auth-guard";
import { recordAuditLog } from "@/modules/audit/services/audit.service";
import { apiError, apiSuccess } from "@/utils/api-response";
import { extractRequestMetadata } from "@/utils/request";

export async function POST(request: NextRequest) {
  try {
    const user = await getServerSessionUser();
    const meta = extractRequestMetadata(request);

    if (user) {
      await recordAuditLog({
        actorUserId: user.id,
        actorEmail: user.email,
        actorRole: user.role,
        action: "LOGOUT",
        entityType: "User",
        entityId: user.id,
        summary: `User ${user.email} signed out`,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      });
    }

    const response = apiSuccess(
      { loggedOut: true },
      { message: "Signed out successfully" }
    );

    response.cookies.set(SESSION_COOKIE_NAME, "", {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      secure: process.env.NODE_ENV === "production",
      maxAge: 0,
    });

    return response;
  } catch (error) {
    return apiError(error);
  }
}
