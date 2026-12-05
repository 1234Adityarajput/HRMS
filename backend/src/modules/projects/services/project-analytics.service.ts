import { prisma } from "@/lib/db/prisma";
import { getPrimaryCompany } from "@/repositories/company.repository";
import { NotFoundError } from "@/utils/errors";
import type { AuthenticatedUser } from "@/types/auth";

export async function getProjectDashboard(actor: AuthenticatedUser) {
  const company = await getPrimaryCompany();
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const projectWhere: Record<string, unknown> = {
    companyId: company!.id,
    isArchived: false,
  };
  const taskWhere: Record<string, unknown> = {
    companyId: company!.id,
  };

  if (actor.role === "EMPLOYEE" && actor.employeeId) {
    projectWhere.OR = [
      { managerId: actor.employeeId },
      { members: { some: { employeeId: actor.employeeId, isActive: true } } },
    ];
    taskWhere.assignees = { some: { employeeId: actor.employeeId } };
  }

  const [projects, tasks, overdueTasks] = await Promise.all([
    prisma.project.findMany({
      where: projectWhere,
      select: { id: true, status: true, priority: true },
    }),
    prisma.task.findMany({
      where: taskWhere,
      select: {
        id: true,
        status: true,
        priority: true,
        estimatedHours: true,
        actualHours: true,
      },
    }),
    prisma.task.count({
      where: {
        ...taskWhere,
        dueDate: { lt: today },
        status: { notIn: ["COMPLETED", "CANCELLED"] },
      },
    }),
  ]);

  const projectsByStatus = projects.reduce<Record<string, number>>((acc, p) => {
    acc[p.status] = (acc[p.status] ?? 0) + 1;
    return acc;
  }, {});

  const tasksByStatus = tasks.reduce<Record<string, number>>((acc, t) => {
    acc[t.status] = (acc[t.status] ?? 0) + 1;
    return acc;
  }, {});

  const totalEstimatedHours = tasks.reduce(
    (sum, t) => sum + Number(t.estimatedHours ?? 0),
    0
  );
  const totalActualHours = tasks.reduce(
    (sum, t) => sum + Number(t.actualHours ?? 0),
    0
  );

  return {
    totalProjects: projects.length,
    activeProjects: projects.filter(
      (p) => p.status === "IN_PROGRESS" || p.status === "PLANNING"
    ).length,
    completedProjects: projects.filter((p) => p.status === "COMPLETED").length,
    totalTasks: tasks.length,
    completedTasks: tasks.filter((t) => t.status === "COMPLETED").length,
    overdueTasks,
    totalEstimatedHours: Number(totalEstimatedHours.toFixed(2)),
    totalActualHours: Number(totalActualHours.toFixed(2)),
    projectsByStatus,
    tasksByStatus,
  };
}

export async function getProjectAnalytics(actor: AuthenticatedUser, projectId: string) {
  const company = await getPrimaryCompany();
  const project = await prisma.project.findFirst({
    where: { id: projectId, companyId: company!.id },
    select: { id: true, code: true, name: true, status: true, budget: true },
  });
  if (!project) {
    throw new NotFoundError("Project not found.");
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const [tasks, activeMembers] = await Promise.all([
    prisma.task.findMany({
      where: { projectId },
      select: {
        id: true,
        status: true,
        priority: true,
        dueDate: true,
        estimatedHours: true,
        actualHours: true,
      },
    }),
    prisma.projectMember.count({
      where: { projectId, isActive: true },
    }),
  ]);

  const byStatus = tasks.reduce<Record<string, number>>((acc, t) => {
    acc[t.status] = (acc[t.status] ?? 0) + 1;
    return acc;
  }, {});

  const byPriority = tasks.reduce<Record<string, number>>((acc, t) => {
    acc[t.priority] = (acc[t.priority] ?? 0) + 1;
    return acc;
  }, {});

  const completed = tasks.filter((t) => t.status === "COMPLETED").length;
  const overdue = tasks.filter(
    (t) =>
      t.dueDate &&
      t.dueDate < today &&
      t.status !== "COMPLETED" &&
      t.status !== "CANCELLED"
  ).length;

  const estimatedHours = tasks.reduce(
    (sum, t) => sum + Number(t.estimatedHours ?? 0),
    0
  );
  const actualHours = tasks.reduce((sum, t) => sum + Number(t.actualHours ?? 0), 0);

  return {
    project,
    activeMembers,
    totalTasks: tasks.length,
    completedTasks: completed,
    completionRate:
      tasks.length > 0 ? Math.round((completed / tasks.length) * 100) : 0,
    overdueTasks: overdue,
    estimatedHours: Number(estimatedHours.toFixed(2)),
    actualHours: Number(actualHours.toFixed(2)),
    byStatus,
    byPriority,
  };
}

export async function getEmployeeWorkload(
  actor: AuthenticatedUser,
  filters: { departmentId?: string }
) {
  const company = await getPrimaryCompany();
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const empWhere: Record<string, unknown> = {
    companyId: company!.id,
    isActive: true,
  };
  if (filters.departmentId) {
    empWhere.departmentId = filters.departmentId;
  }

  const employees = await prisma.employee.findMany({
    where: empWhere,
    select: {
      id: true,
      employeeCode: true,
      firstName: true,
      lastName: true,
      department: { select: { id: true, name: true } },
      designation: { select: { title: true } },
      projectMemberships: {
        where: { isActive: true },
        select: {
          allocationPercentage: true,
          project: { select: { id: true, code: true, name: true } },
        },
      },
      taskAssignments: {
        where: {
          task: { status: { notIn: ["COMPLETED", "CANCELLED"] } },
        },
        select: {
          task: {
            select: {
              id: true,
              dueDate: true,
              estimatedHours: true,
              actualHours: true,
            },
          },
        },
      },
    },
    orderBy: [{ firstName: "asc" }, { lastName: "asc" }],
  });

  return employees.map((emp) => {
    const totalAllocation = emp.projectMemberships.reduce(
      (sum, m) => sum + m.allocationPercentage,
      0
    );
    const activeTaskCount = emp.taskAssignments.length;
    const overdueTaskCount = emp.taskAssignments.filter(
      (a) => a.task.dueDate && a.task.dueDate < today
    ).length;
    const estimatedHours = emp.taskAssignments.reduce(
      (sum, a) => sum + Number(a.task.estimatedHours ?? 0),
      0
    );

    return {
      employeeId: emp.id,
      employeeCode: emp.employeeCode,
      name: `${emp.firstName} ${emp.lastName}`,
      department: emp.department?.name ?? null,
      designation: emp.designation?.title ?? null,
      totalAllocationPercentage: totalAllocation,
      activeProjectCount: emp.projectMemberships.length,
      activeTaskCount,
      overdueTaskCount,
      estimatedHours: Number(estimatedHours.toFixed(2)),
    };
  });
}
