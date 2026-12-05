import { NextRequest } from "next/server";
import { requireApiPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { apiSuccess, apiError } from "@/utils/api-response";
import { createAnnouncementCategorySchema } from "@/modules/announcements/schemas/announcement.schema";
import {
  createAnnouncementCategory,
  listAnnouncementCategories,
} from "@/modules/announcements/services/announcement.service";

export async function GET() {
  try {
    await requireApiPermission(PERMISSIONS.ANNOUNCEMENT_READ);
    const data = await listAnnouncementCategories();
    return apiSuccess(data);
  } catch (error) {
    return apiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    await requireApiPermission(PERMISSIONS.ANNOUNCEMENT_MANAGE);
    const body = await request.json();
    const parsed = createAnnouncementCategorySchema.parse(body);
    const cat = await createAnnouncementCategory(parsed);
    return apiSuccess(cat, { status: 201 });
  } catch (error) {
    return apiError(error);
  }
}
