import { isFullAccessRole } from "@/types/auth";
import { NextRequest } from "next/server";
import { requireApiAuth } from "@/middleware/auth-guard";
import { getAttendanceDetailsForActor } from "@/modules/attendance/services/attendance.service";
import { apiError, apiSuccess } from "@/utils/api-response";
import { uuidSchema } from "@/validators/common";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireApiAuth();
    const { id } = await context.params;
    const record = await getAttendanceDetailsForActor(
      actor,
      uuidSchema.parse(id)
    );
    return apiSuccess(record);
  } catch (error) {
    return apiError(error);
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { requireApiAuth } = await import("@/middleware/auth-guard");
    const actor = await requireApiAuth();
    if (!isFullAccessRole(actor.role) && actor.role !== "MANAGER") {
      return apiError(new Error("Forbidden: Admin or Manager access required"));
    }
    const { id } = await context.params;
    const { prisma } = await import("@/lib/db/prisma");
    await prisma.attendance.delete({ where: { id } });
    return apiSuccess({ deleted: true, id }, { message: "Attendance record deleted" });
  } catch (error) {
    return apiError(error);
  }
}
