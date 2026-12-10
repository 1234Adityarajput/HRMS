import { isFullAccessRole } from "@/types/auth";
import { prisma } from "@/lib/db/prisma";
import { recordAuditLog } from "@/modules/audit/services/audit.service";
import { sendNotification } from "@/modules/notifications/services/notification.service";
import { getPrimaryCompany } from "@/repositories/company.repository";
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from "@/utils/errors";
import type { AuthenticatedUser } from "@/types/auth";
import type { TaskPriority, TaskStatus } from "@/generated/prisma/client";

function parseDateOrNull(val?: string | null): Date | null {
  if (!val) return null;
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) {
    throw new BadRequestError(`Invalid date: ${val}`);
  }
  return d;
}

async function assertTaskAccess(actor: AuthenticatedUser, taskId: string) {
  const company = await getPrimaryCompany();
  const task = await prisma.task.findFirst({
    where: { id: taskId, companyId: company!.id },
    include: {
      project: {
        select: {
          id: true,
          code: true,
          name: true,
          managerId: true,
          members: { where: { isActive: true }, select: { employeeId: true } },
        },
      },
      assignees: { select: { employeeId: true } },
    },
  });
  if (!task) {
    throw new NotFoundError("Task not found.");
  }

  if (actor.role === "EMPLOYEE") {
    const isAssignee = task.assignees.some((a) => a.employeeId === actor.employeeId);
    const isProjectMember = task.project.members.some(
      (m) => m.employeeId === actor.employeeId
    );
    const isCreator = task.createdById === actor.employeeId;
    if (!isAssignee && !isProjectMember && !isCreator) {
      throw new ForbiddenError("You do not have access to this task.");
    }
  }
  return task;
}

export async function listTasks(
  actor: AuthenticatedUser,
  filters: {
    projectId?: string;
    status?: string;
    priority?: string;
    assigneeId?: string;
    myTasks?: boolean;
    overdue?: boolean;
    search?: string;
    includeSubtasks?: boolean;
  }
) {
  const company = await getPrimaryCompany();
  const where: Record<string, unknown> = {
    companyId: company!.id,
  };

  if (!filters.includeSubtasks) {
    where.parentTaskId = null;
  }
  if (filters.projectId) {
    where.projectId = filters.projectId;
  }
  if (filters.status) {
    where.status = filters.status as TaskStatus;
  }
  if (filters.priority) {
    where.priority = filters.priority as TaskPriority;
  }
  if (filters.assigneeId) {
    where.assignees = { some: { employeeId: filters.assigneeId } };
  }
  if (filters.myTasks && actor.employeeId) {
    where.assignees = { some: { employeeId: actor.employeeId } };
  }
  if (filters.overdue) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    where.dueDate = { lt: today };
    where.status = { notIn: ["COMPLETED", "CANCELLED"] };
  }
  if (filters.search) {
    where.OR = [
      { title: { contains: filters.search, mode: "insensitive" } },
      { taskKey: { contains: filters.search, mode: "insensitive" } },
    ];
  }

  if (actor.role === "EMPLOYEE" && actor.employeeId) {
    where.AND = [
      {
        OR: [
          { assignees: { some: { employeeId: actor.employeeId } } },
          { createdById: actor.employeeId },
          {
            project: {
              members: { some: { employeeId: actor.employeeId, isActive: true } },
            },
          },
        ],
      },
    ];
  }

  return prisma.task.findMany({
    where,
    include: {
      project: { select: { id: true, code: true, name: true } },
      assignees: {
        include: {
          employee: {
            select: { id: true, firstName: true, lastName: true, employeeCode: true },
          },
        },
      },
      labels: { select: { id: true, name: true, color: true } },
      _count: {
        select: {
          subtasks: true,
          comments: true,
          dependencies: true,
        },
      },
    },
    orderBy: [{ dueDate: "asc" }, { createdAt: "desc" }],
  });
}

export async function getTaskById(actor: AuthenticatedUser, taskId: string) {
  await assertTaskAccess(actor, taskId);
  const company = await getPrimaryCompany();

  const task = await prisma.task.findFirst({
    where: { id: taskId, companyId: company!.id },
    include: {
      project: { select: { id: true, code: true, name: true, managerId: true } },
      parentTask: { select: { id: true, taskKey: true, title: true } },
      createdBy: {
        select: { id: true, firstName: true, lastName: true, employeeCode: true },
      },
      assignees: {
        include: {
          employee: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              employeeCode: true,
              designation: { select: { title: true } },
            },
          },
        },
      },
      subtasks: {
        include: {
          assignees: {
            include: {
              employee: {
                select: { id: true, firstName: true, lastName: true, employeeCode: true },
              },
            },
          },
        },
        orderBy: { createdAt: "asc" },
      },
      dependencies: {
        include: {
          dependsOnTask: {
            select: { id: true, taskKey: true, title: true, status: true },
          },
        },
      },
      dependents: {
        include: {
          task: {
            select: { id: true, taskKey: true, title: true, status: true },
          },
        },
      },
      comments: {
        where: { parentCommentId: null },
        include: {
          author: {
            select: { id: true, firstName: true, lastName: true, employeeCode: true },
          },
          replies: {
            include: {
              author: {
                select: { id: true, firstName: true, lastName: true, employeeCode: true },
              },
            },
            orderBy: { createdAt: "asc" },
          },
        },
        orderBy: { createdAt: "desc" },
      },
      activities: {
        include: {
          actor: {
            select: { id: true, firstName: true, lastName: true, employeeCode: true },
          },
        },
        orderBy: { createdAt: "desc" },
        take: 50,
      },
      attachments: {
        include: {
          uploadedBy: {
            select: { id: true, firstName: true, lastName: true },
          },
        },
        orderBy: { createdAt: "desc" },
      },
      labels: { select: { id: true, name: true, color: true } },
    },
  });

  if (!task) {
    throw new NotFoundError("Task not found.");
  }

  return task;
}

export async function createTask(
  actor: AuthenticatedUser,
  input: {
    projectId: string;
    parentTaskId?: string | null;
    title: string;
    description?: string | null;
    category?: string | null;
    status?: TaskStatus;
    priority?: TaskPriority;
    startDate?: string | null;
    dueDate?: string | null;
    estimatedHours?: number | null;
    actualHours?: number;
    assigneeIds?: string[];
    labelNames?: string[];
  }
) {
  const company = await getPrimaryCompany();
  const project = await prisma.project.findFirst({
    where: { id: input.projectId, companyId: company!.id },
    select: { id: true, code: true, name: true },
  });
  if (!project) {
    throw new NotFoundError("Project not found.");
  }

  if (input.parentTaskId) {
    const parent = await prisma.task.findFirst({
      where: { id: input.parentTaskId, projectId: project.id },
      select: { id: true },
    });
    if (!parent) {
      throw new NotFoundError("Parent task not found in this project.");
    }
  }

  const startDate = parseDateOrNull(input.startDate);
  const dueDate = parseDateOrNull(input.dueDate);
  if (startDate && dueDate && dueDate < startDate) {
    throw new BadRequestError("Task due date cannot be earlier than start date.");
  }

  const existingCount = await prisma.task.count({
    where: { projectId: project.id },
  });
  const taskKey = `${project.code}-T${existingCount + 1}-${Math.floor(100 + Math.random() * 900)}`;

  const labelConnectOrCreate = (input.labelNames ?? []).map((name) => ({
    where: { companyId_name: { companyId: company!.id, name: name.trim() } },
    create: { companyId: company!.id, name: name.trim() },
  }));

  const task = await prisma.task.create({
    data: {
      companyId: company!.id,
      projectId: project.id,
      parentTaskId: input.parentTaskId ?? null,
      taskKey,
      title: input.title.trim(),
      description: input.description ?? null,
      category: input.category ?? null,
      status: input.status ?? "TO_DO",
      priority: input.priority ?? "MEDIUM",
      startDate,
      dueDate,
      completedAt: input.status === "COMPLETED" ? new Date() : null,
      estimatedHours: input.estimatedHours ?? null,
      actualHours: input.actualHours ?? 0,
      createdById: actor.employeeId ?? null,
      updatedByUserId: actor.id,
      assignees: {
        create: (input.assigneeIds ?? []).map((employeeId) => ({ employeeId })),
      },
      labels: {
        connectOrCreate: labelConnectOrCreate,
      },
      activities: {
        create: {
          actorId: actor.employeeId ?? null,
          action: "CREATED",
          summary: `Created task ${taskKey}`,
        },
      },
    },
    include: {
      project: { select: { id: true, code: true, name: true } },
      assignees: {
        include: {
          employee: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              employeeCode: true,
              userId: true,
            },
          },
        },
      },
      labels: { select: { id: true, name: true, color: true } },
    },
  });

  // Notify assignees
  for (const assignee of task.assignees) {
    if (assignee.employee.userId && assignee.employee.id !== actor.employeeId) {
      await sendNotification({
        userId: assignee.employee.userId,
        type: "TASK_ASSIGNED",
        title: "New Task Assigned",
        message: `You were assigned to ${task.taskKey}: ${task.title}`,
        linkUrl: "/tasks/" + task.id,
      });
    }
  }

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "TASK_CREATE", entityType: "Task", entityId: task.id,
    summary: `Created task ${task.taskKey} (${task.title})`,
  });

  return task;
}

export async function updateTask(
  actor: AuthenticatedUser,
  taskId: string,
  input: {
    title?: string;
    description?: string | null;
    category?: string | null;
    status?: TaskStatus;
    priority?: TaskPriority;
    startDate?: string | null;
    dueDate?: string | null;
    estimatedHours?: number | null;
    actualHours?: number;
    assigneeIds?: string[];
    labelNames?: string[];
  }
) {
  const company = await getPrimaryCompany();
  const existing = await assertTaskAccess(actor, taskId);

  // Employees can only update status/actualHours on tasks they are assigned to
  if (actor.role === "EMPLOYEE") {
    const isAssignee = existing.assignees.some((a) => a.employeeId === actor.employeeId);
    if (!isAssignee) {
      throw new ForbiddenError("Only assigned employees can update this task.");
    }
  }

  const startDate =
    input.startDate !== undefined ? parseDateOrNull(input.startDate) : existing.startDate;
  const dueDate =
    input.dueDate !== undefined ? parseDateOrNull(input.dueDate) : existing.dueDate;
  if (startDate && dueDate && dueDate < startDate) {
    throw new BadRequestError("Task due date cannot be earlier than start date.");
  }

  const activityEntries: Array<{
    actorId: string | null;
    action: string;
    field?: string;
    oldValue?: string;
    newValue?: string;
    summary: string;
  }> = [];

  if (input.status && input.status !== existing.status) {
    activityEntries.push({
      actorId: actor.employeeId ?? null,
      action: "STATUS_CHANGED",
      field: "status",
      oldValue: existing.status,
      newValue: input.status,
      summary: `Changed status from ${existing.status} to ${input.status}`,
    });
  }
  if (input.priority && input.priority !== existing.priority) {
    activityEntries.push({
      actorId: actor.employeeId ?? null,
      action: "PRIORITY_CHANGED",
      field: "priority",
      oldValue: existing.priority,
      newValue: input.priority,
      summary: `Changed priority from ${existing.priority} to ${input.priority}`,
    });
  }

  const completedAt =
    input.status === "COMPLETED"
      ? existing.completedAt ?? new Date()
      : input.status
        ? null
        : existing.completedAt;

  // NOTE: Completing a parent task deliberately does NOT auto-complete incomplete subtasks.
  const updated = await prisma.task.update({
    where: { id: taskId },
    data: {
      title: input.title ? input.title.trim() : undefined,
      description: input.description !== undefined ? input.description : undefined,
      category: input.category !== undefined ? input.category : undefined,
      status: input.status,
      priority: input.priority,
      startDate,
      dueDate,
      completedAt,
      estimatedHours:
        input.estimatedHours !== undefined ? input.estimatedHours : undefined,
      actualHours: input.actualHours !== undefined ? input.actualHours : undefined,
      updatedByUserId: actor.id,
      ...(input.assigneeIds !== undefined
        ? {
            assignees: {
              deleteMany: {},
              create: input.assigneeIds.map((employeeId) => ({ employeeId })),
            },
          }
        : {}),
      ...(input.labelNames !== undefined
        ? {
            labels: {
              set: [],
              connectOrCreate: input.labelNames.map((name) => ({
                where: {
                  companyId_name: { companyId: company!.id, name: name.trim() },
                },
                create: { companyId: company!.id, name: name.trim() },
              })),
            },
          }
        : {}),
      ...(activityEntries.length > 0
        ? {
            activities: {
              create: activityEntries,
            },
          }
        : {}),
    },
    include: {
      project: { select: { id: true, code: true, name: true } },
      assignees: {
        include: {
          employee: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              employeeCode: true,
              userId: true,
            },
          },
        },
      },
      labels: { select: { id: true, name: true, color: true } },
    },
  });

  if (input.status && input.status !== existing.status) {
    for (const assignee of updated.assignees) {
      if (assignee.employee.userId && assignee.employee.id !== actor.employeeId) {
        await sendNotification({
          userId: assignee.employee.userId,
          type: "TASK_STATUS_CHANGED",
          title: "Task Status Updated",
          message: `${updated.taskKey} moved to ${updated.status}.`,
          linkUrl: "/tasks/" + updated.id,
        });
      }
    }
  }

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "TASK_UPDATE", entityType: "Task", entityId: updated.id,
    summary: `Updated task ${updated.taskKey}`,
  });

  return updated;
}

export async function deleteTask(actor: AuthenticatedUser, taskId: string) {
  const existing = await assertTaskAccess(actor, taskId);
  await prisma.task.delete({ where: { id: taskId } });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "TASK_DELETE", entityType: "Task", entityId: taskId,
    summary: `Deleted task ${existing.taskKey}`,
  });

  return { id: taskId };
}

export async function addTaskDependency(
  actor: AuthenticatedUser,
  taskId: string,
  dependsOnTaskId: string,
  type: "BLOCKS" | "BLOCKED_BY" = "BLOCKED_BY"
) {
  if (taskId === dependsOnTaskId) {
    throw new BadRequestError("A task cannot depend on itself.");
  }
  await assertTaskAccess(actor, taskId);
  await assertTaskAccess(actor, dependsOnTaskId);

  // Cycle detection: check if `dependsOnTaskId` already transitively depends on `taskId`
  const visited = new Set<string>();
  const queue: string[] = [dependsOnTaskId];
  while (queue.length > 0) {
    const current = queue.shift()!;
    if (current === taskId) {
      throw new ConflictError(
        "Circular dependency detected: adding this dependency would create a cycle."
      );
    }
    if (visited.has(current)) continue;
    visited.add(current);

    const deps = await prisma.taskDependency.findMany({
      where: { taskId: current },
      select: { dependsOnTaskId: true },
    });
    for (const d of deps) {
      if (!visited.has(d.dependsOnTaskId)) {
        queue.push(d.dependsOnTaskId);
      }
    }
  }

  const existing = await prisma.taskDependency.findUnique({
    where: { taskId_dependsOnTaskId: { taskId, dependsOnTaskId } },
  });
  if (existing) {
    throw new ConflictError("This dependency already exists.");
  }

  const dep = await prisma.taskDependency.create({
    data: { taskId, dependsOnTaskId, type },
    include: {
      dependsOnTask: { select: { id: true, taskKey: true, title: true, status: true } },
    },
  });

  await prisma.taskActivity.create({
    data: {
      taskId,
      actorId: actor.employeeId ?? null,
      action: "DEPENDENCY_ADDED",
      summary: `Added dependency on ${dep.dependsOnTask.taskKey}`,
    },
  });

  return dep;
}

export async function removeTaskDependency(
  actor: AuthenticatedUser,
  taskId: string,
  dependencyId: string
) {
  await assertTaskAccess(actor, taskId);
  const dep = await prisma.taskDependency.findFirst({
    where: { id: dependencyId, taskId },
  });
  if (!dep) {
    throw new NotFoundError("Dependency not found.");
  }
  await prisma.taskDependency.delete({ where: { id: dependencyId } });
  return { id: dependencyId };
}

export async function addTaskComment(
  actor: AuthenticatedUser,
  taskId: string,
  input: { content: string; parentCommentId?: string | null }
) {
  const task = await assertTaskAccess(actor, taskId);
  if (!actor.employeeId) {
    throw new ForbiddenError("Only users linked to an employee profile can comment.");
  }

  const comment = await prisma.taskComment.create({
    data: {
      taskId,
      authorId: actor.employeeId,
      parentCommentId: input.parentCommentId ?? null,
      content: input.content.trim(),
    },
    include: {
      author: {
        select: { id: true, firstName: true, lastName: true, employeeCode: true },
      },
    },
  });

  await prisma.taskActivity.create({
    data: {
      taskId,
      actorId: actor.employeeId,
      action: "COMMENT_ADDED",
      summary: `Added a comment on ${task.taskKey}`,
    },
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "TASK_COMMENT_CREATE",
    entityType: "TaskComment",
    entityId: comment.id,
    summary: `Commented on task ${task.taskKey}`,
  });

  return comment;
}

export async function updateTaskComment(
  actor: AuthenticatedUser,
  taskId: string,
  commentId: string,
  content: string
) {
  await assertTaskAccess(actor, taskId);
  const comment = await prisma.taskComment.findFirst({
    where: { id: commentId, taskId },
  });
  if (!comment) {
    throw new NotFoundError("Comment not found.");
  }
  if (comment.authorId !== actor.employeeId && !isFullAccessRole(actor.role)) {
    throw new ForbiddenError("You can only edit your own comments.");
  }
  return prisma.taskComment.update({
    where: { id: commentId },
    data: { content: content.trim(), isEdited: true },
    include: {
      author: {
        select: { id: true, firstName: true, lastName: true, employeeCode: true },
      },
    },
  });
}

export async function deleteTaskComment(
  actor: AuthenticatedUser,
  taskId: string,
  commentId: string
) {
  await assertTaskAccess(actor, taskId);
  const comment = await prisma.taskComment.findFirst({
    where: { id: commentId, taskId },
  });
  if (!comment) {
    throw new NotFoundError("Comment not found.");
  }
  if (comment.authorId !== actor.employeeId && !isFullAccessRole(actor.role)) {
    throw new ForbiddenError("You can only delete your own comments.");
  }
  await prisma.taskComment.delete({ where: { id: commentId } });
  return { id: commentId };
}

export async function addTaskAttachment(
  actor: AuthenticatedUser,
  taskId: string,
  input: {
    fileName: string;
    fileUrl: string;
    mimeType?: string | null;
    fileSize?: number | null;
  }
) {
  await assertTaskAccess(actor, taskId);
  return prisma.taskAttachment.create({
    data: {
      taskId,
      uploadedById: actor.employeeId ?? null,
      fileName: input.fileName.trim(),
      fileUrl: input.fileUrl.trim(),
      mimeType: input.mimeType ?? null,
      fileSize: input.fileSize ?? null,
    },
    include: {
      uploadedBy: { select: { id: true, firstName: true, lastName: true } },
    },
  });
}
