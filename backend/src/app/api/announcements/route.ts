import { NextRequest } from "next/server";
import { requireApiPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { apiSuccess, apiError } from "@/utils/api-response";
import { createAnnouncementSchema } from "@/modules/announcements/schemas/announcement.schema";
import {
  createAnnouncement,
  listAnnouncements,
} from "@/modules/announcements/services/announcement.service";

export async function GET() {
  try {
    const actor = await requireApiPermission(PERMISSIONS.ANNOUNCEMENT_READ);
    const data = await listAnnouncements(actor);
    return apiSuccess(data);
  } catch (error) {
    return apiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const actor = await requireApiPermission(PERMISSIONS.ANNOUNCEMENT_MANAGE);
    const body = await request.json();
    const parsed = createAnnouncementSchema.parse(body);
    const item = await createAnnouncement(actor, parsed);
    return apiSuccess(item, { status: 201 });
  } catch (error) {
    return apiError(error);
  }
}
