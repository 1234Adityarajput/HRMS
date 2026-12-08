import { NextRequest } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requireApiPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { apiError, apiSuccess } from "@/utils/api-response";

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireApiPermission(PERMISSIONS.ANNOUNCEMENT_MANAGE);
    const { id } = await context.params;
    await prisma.announcement.delete({ where: { id } });
    return apiSuccess({ deleted: true, id }, { message: "Announcement deleted" });
  } catch (error) {
    return apiError(error);
  }
}
