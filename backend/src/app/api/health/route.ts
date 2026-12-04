import { getSystemHealth } from "@/services/health.service";
import { apiError, apiSuccess } from "@/utils/api-response";

export async function GET() {
  try {
    const health = await getSystemHealth();
    return apiSuccess(health, {
      status: health.status === "ok" ? 200 : 503,
    });
  } catch (error) {
    return apiError(error);
  }
}
