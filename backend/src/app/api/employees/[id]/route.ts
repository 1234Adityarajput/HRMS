import { isFullAccessRole } from "@/types/auth";
import { NextRequest } from "next/server";
import { requireApiAuth } from "@/middleware/auth-guard";
import {
  getEmployeeDetailForActor,
  updateEmployee,
} from "@/modules/employees/services/employee.service";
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
    const validId = uuidSchema.parse(id);

    const employee = await getEmployeeDetailForActor(actor, validId);
    return apiSuccess(employee);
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
    const validId = uuidSchema.parse(id);
    const body = await request.json();
    const meta = extractRequestMetadata(request);

    const updated = await updateEmployee(actor, validId, body, meta);
    return apiSuccess(updated, { message: "Employee updated successfully" });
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
    const validId = uuidSchema.parse(id);
    const { prisma } = await import("@/lib/db/prisma");
    await prisma.employee.delete({ where: { id: validId } });
    return apiSuccess({ deleted: true, id: validId }, { message: "Employee deleted" });
  } catch (error) {
    return apiError(error);
  }
}
