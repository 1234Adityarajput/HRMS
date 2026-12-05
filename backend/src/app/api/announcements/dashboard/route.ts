import { requireApiPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { apiSuccess, apiError } from "@/utils/api-response";
import { getAnnouncementDashboard } from "@/modules/announcements/services/announcement.service";

export async function GET() {
  try {
    await requireApiPermission(PERMISSIONS.ANNOUNCEMENT_MANAGE);
    const data = await getAnnouncementDashboard();
    return apiSuccess(data);
  } catch (error) {
    return apiError(error);
  }
}
