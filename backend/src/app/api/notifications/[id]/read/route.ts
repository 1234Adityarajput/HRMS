import { NextRequest } from "next/server";
import { requireApiAuth } from "@/middleware/auth-guard";
import { readNotification } from "@/modules/notifications/services/notification.service";
import { apiError, apiSuccess } from "@/utils/api-response";

export async function PATCH(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireApiAuth();
    const { id } = await context.params;
    const data = await readNotification(id, actor.id);
    return apiSuccess(data, { message: "Notification marked as read" });
  } catch (error) {
    return apiError(error);
  }
}
