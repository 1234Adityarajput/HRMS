import { isFullAccessRole } from "@/types/auth";
import { NextRequest } from "next/server";
import { requireApiPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { apiSuccess, apiError } from "@/utils/api-response";
import { createTaskSchema } from "@/modules/projects/schemas/project.schema";
import { createTask, listTasks } from "@/modules/projects/services/task.service";

export async function GET(request: NextRequest) {
  try {
    const actor = await requireApiPermission(PERMISSIONS.TASK_READ);

    const { searchParams } = new URL(request.url);
    const tasks = await listTasks(actor, {
      projectId: searchParams.get("projectId") ?? undefined,
      status: searchParams.get("status") ?? undefined,
      priority: searchParams.get("priority") ?? undefined,
      assigneeId: searchParams.get("assigneeId") ?? undefined,
      myTasks: searchParams.get("myTasks") === "true",
      overdue: searchParams.get("overdue") === "true",
      search: searchParams.get("search") ?? undefined,
      includeSubtasks: searchParams.get("includeSubtasks") === "true",
    });

    return apiSuccess(tasks);
  } catch (error) {
    return apiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const actor = await requireApiPermission(PERMISSIONS.TASK_MANAGE);

    const body = await request.json();
    const parsed = createTaskSchema.parse(body);
    const task = await createTask(actor, parsed);

    return apiSuccess(task, { status: 201 });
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
    await prisma.task.delete({ where: { id } });
    return apiSuccess({ deleted: true, id }, { message: "Task deleted" });
  } catch (error) {
    return apiError(error);
  }
}
