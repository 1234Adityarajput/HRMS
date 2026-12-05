import { NextRequest } from "next/server";
import { requireApiPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { apiSuccess, apiError } from "@/utils/api-response";
import { notificationPreferenceSchema } from "@/modules/announcements/schemas/announcement.schema";
import {
  getOrCreateNotificationPreferences,
  updateNotificationPreferences,
} from "@/modules/announcements/services/announcement.service";

export async function GET() {
  try {
    const actor = await requireApiPermission(PERMISSIONS.ANNOUNCEMENT_READ);
    const pref = await getOrCreateNotificationPreferences(actor.id);
    return apiSuccess(pref);
  } catch (error) {
    return apiError(error);
  }
}

export async function PUT(request: NextRequest) {
  try {
    const actor = await requireApiPermission(PERMISSIONS.ANNOUNCEMENT_READ);
    const body = await request.json();
    const parsed = notificationPreferenceSchema.parse(body);
    const pref = await updateNotificationPreferences(actor.id, parsed);
    return apiSuccess(pref);
  } catch (error) {
    return apiError(error);
  }
}
