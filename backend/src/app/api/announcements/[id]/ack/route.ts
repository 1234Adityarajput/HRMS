import { NextRequest } from "next/server";
import { requireApiPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { apiSuccess, apiError } from "@/utils/api-response";
import { acknowledgeAnnouncement } from "@/modules/announcements/services/announcement.service";

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireApiPermission(PERMISSIONS.ANNOUNCEMENT_READ);
    const { id } = await context.params;
    const ack = await acknowledgeAnnouncement(actor, id);
    return apiSuccess(ack);
  } catch (error) {
    return apiError(error);
  }
}
