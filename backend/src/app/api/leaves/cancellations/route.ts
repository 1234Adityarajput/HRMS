import { requireApiAuth } from "@/middleware/auth-guard";
import { listPendingCancellationsForActor } from "@/modules/leaves/services/leave-application.service";
import { apiError, apiSuccess } from "@/utils/api-response";

export async function GET() {
  try {
    const actor = await requireApiAuth();
    const items = await listPendingCancellationsForActor(actor);
    return apiSuccess(items);
  } catch (error) {
    return apiError(error);
  }
}
