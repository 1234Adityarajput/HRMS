import { getServerSessionUser } from "@/middleware/auth-guard";
import { apiError, apiSuccess } from "@/utils/api-response";

export async function GET() {
  try {
    const user = await getServerSessionUser();
    if (!user || user.status !== "ACTIVE") {
      return apiSuccess(
        { authenticated: false, user: null },
        { status: 200 }
      );
    }

    return apiSuccess({ authenticated: true, user });
  } catch (error) {
    return apiError(error);
  }
}
