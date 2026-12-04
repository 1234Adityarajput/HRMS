import { requireApiAuth } from "@/middleware/auth-guard";
import {
  getNotificationsForUser,
  readAllNotifications,
} from "@/modules/notifications/services/notification.service";
import { apiError, apiSuccess } from "@/utils/api-response";

export async function GET() {
  try {
    const actor = await requireApiAuth();
    const data = await getNotificationsForUser(actor.id);
    return apiSuccess(data);
  } catch (error) {
    return apiError(error);
  }
}

export async function POST() {
  try {
    const actor = await requireApiAuth();
    const data = await readAllNotifications(actor.id);
    return apiSuccess(data, { message: "All notifications marked as read" });
  } catch (error) {
    return apiError(error);
  }
}
