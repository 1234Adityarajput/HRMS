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
