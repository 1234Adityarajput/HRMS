import { isFullAccessRole } from "@/types/auth";
import { NextRequest } from "next/server";
import { requireApiAuth } from "@/middleware/auth-guard";
import {
  getDepartmentDetail,
  updateDepartment,
} from "@/modules/departments/services/department.service";
import { apiError, apiSuccess } from "@/utils/api-response";
import { extractRequestMetadata } from "@/utils/request";
import { uuidSchema } from "@/validators/common";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireApiAuth();
    const { id } = await context.params;
    const department = await getDepartmentDetail(actor, uuidSchema.parse(id));
    return apiSuccess(department);
  } catch (error) {
    return apiError(error);
  }
}

export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireApiAuth();
    const { id } = await context.params;
    const body = await request.json();
    const meta = extractRequestMetadata(request);

    const updated = await updateDepartment(
      actor,
      uuidSchema.parse(id),
      body,
      meta
    );
    return apiSuccess(updated, {
      message: "Department updated successfully",
    });
  } catch (error) {
    return apiError(error);
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireApiAuth();
    if (!isFullAccessRole(actor.role)) {
      return apiError(new Error("Forbidden: Admin access required"));
    }
    const { id } = await context.params;
    const { prisma } = await import("@/lib/db/prisma");
    await prisma.department.delete({ where: { id } });
    return apiSuccess({ deleted: true, id }, { message: "Department deleted" });
  } catch (error) {
    return apiError(error);
  }
}
