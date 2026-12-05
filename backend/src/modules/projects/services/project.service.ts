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
import type { ProjectPriority, ProjectStatus } from "@/generated/prisma/client";

function parseDateOrNull(val?: string | null): Date | null {
  if (!val) return null;
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) {
    throw new BadRequestError(`Invalid date: ${val}`);
  }
  return d;
}

export async function listProjects(
  actor: AuthenticatedUser,
  filters: {
    status?: string;
    priority?: string;
    departmentId?: string;
    search?: string;
    includeArchived?: boolean;
  }
) {
  const company = await getPrimaryCompany();
  const where: Record<string, unknown> = {
    companyId: company!.id,
  };

  if (!filters.includeArchived) {
    where.isArchived = false;
  }
  if (filters.status) {
    where.status = filters.status as ProjectStatus;
  }
  if (filters.priority) {
    where.priority = filters.priority as ProjectPriority;
  }
  if (filters.departmentId) {
    where.departmentId = filters.departmentId;
  }
  if (filters.search) {
    where.OR = [
      { name: { contains: filters.search, mode: "insensitive" } },
      { code: { contains: filters.search, mode: "insensitive" } },
    ];
  }

  if (actor.role === "EMPLOYEE") {
    where.OR = [
      { managerId: actor.employeeId ?? "" },
      { members: { some: { employeeId: actor.employeeId ?? "", isActive: true } } },
    ];
  } else if (actor.role === "MANAGER" && actor.employeeId) {
    // Managers see projects they manage, are members of, or in their department
    const emp = await prisma.employee.findUnique({
      where: { id: actor.employeeId },
      select: { departmentId: true },
    });
    const managerScope: Record<string, unknown>[] = [
      { managerId: actor.employeeId },
      { members: { some: { employeeId: actor.employeeId, isActive: true } } },
    ];
    if (emp?.departmentId) {
      managerScope.push({ departmentId: emp.departmentId });
    }
    where.AND = [{ OR: managerScope }];
  }

  const projects = await prisma.project.findMany({
    where,
    include: {
      department: { select: { id: true, name: true, code: true } },
      manager: {
        select: { id: true, firstName: true, lastName: true, employeeCode: true },
      },
      _count: {
        select: {
          members: { where: { isActive: true } },
          tasks: true,
        },
      },
    },
    orderBy: [{ updatedAt: "desc" }],
  });

  return projects;
}

export async function getProjectById(actor: AuthenticatedUser, projectId: string) {
  const company = await getPrimaryCompany();
  const project = await prisma.project.findFirst({
    where: { id: projectId, companyId: company!.id },
    include: {
      department: { select: { id: true, name: true, code: true } },
      manager: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          employeeCode: true,
          user: { select: { email: true } },
        },
      },
      members: {
        include: {
          employee: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              employeeCode: true,
              department: { select: { id: true, name: true } },
              designation: { select: { id: true, title: true } },
            },
          },
        },
        orderBy: [{ isActive: "desc" }, { startDate: "desc" }],
      },
      tasks: {
        where: { parentTaskId: null },
        select: {
          id: true,
          taskKey: true,
          title: true,
          status: true,
          priority: true,
          dueDate: true,
          estimatedHours: true,
          actualHours: true,
        },
        orderBy: { createdAt: "desc" },
      },
    },
  });

  if (!project) {
    throw new NotFoundError("Project not found.");
  }

  if (actor.role === "EMPLOYEE") {
    const isMember = project.members.some(
      (m) => m.employeeId === actor.employeeId && m.isActive
    );
    if (!isMember && project.managerId !== actor.employeeId) {
      throw new ForbiddenError("You are not assigned to this project.");
    }
  }

  return project;
}

export async function createProject(
  actor: AuthenticatedUser,
  input: {
    code: string;
    name: string;
    description?: string | null;
    objectives?: string | null;
    deliverables?: string | null;
    departmentId?: string | null;
    managerId?: string | null;
    status?: ProjectStatus;
    priority?: ProjectPriority;
    startDate?: string | null;
    endDate?: string | null;
    budget?: number | null;
  }
) {
  const normalizedCode = input.code.trim().toUpperCase();
  const existing = await prisma.project.findUnique({
    where: { code: normalizedCode },
    select: { id: true },
  });
  if (existing) {
    throw new ConflictError(`Project code '${normalizedCode}' already exists.`);
  }

  const startDate = parseDateOrNull(input.startDate);
  const endDate = parseDateOrNull(input.endDate);
  if (startDate && endDate && endDate < startDate) {
    throw new BadRequestError("Project end date cannot be earlier than start date.");
  }

  const company = await getPrimaryCompany();
  const project = await prisma.project.create({
    data: {
      companyId: company!.id,
      code: normalizedCode,
      name: input.name.trim(),
      description: input.description ?? null,
      objectives: input.objectives ?? null,
      deliverables: input.deliverables ?? null,
      departmentId: input.departmentId ?? null,
      managerId: input.managerId ?? null,
      status: input.status ?? "PLANNING",
      priority: input.priority ?? "MEDIUM",
      startDate,
      endDate,
      budget: input.budget ?? null,
      createdByUserId: actor.id,
      updatedByUserId: actor.id,
    },
    include: {
      department: { select: { id: true, name: true, code: true } },
      manager: {
        select: { id: true, firstName: true, lastName: true, employeeCode: true },
      },
    },
  });

  if (project.managerId) {
    const managerEmp = await prisma.employee.findUnique({
      where: { id: project.managerId },
      select: { userId: true },
    });
    if (managerEmp?.userId) {
      await sendNotification({
        userId: managerEmp.userId,
        type: "PROJECT_ASSIGNED",
        title: "Assigned as Project Manager",
        message: `You have been assigned as manager for project ${project.code} - ${project.name}.`,
        linkUrl: "/projects/" + project.id,
      });
    }
  }

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "PROJECT_CREATE", entityType: "Project", entityId: project.id,
    summary: `Created project ${project.code} (${project.name})`,
  });

  return project;
}

export async function updateProject(
  actor: AuthenticatedUser,
  projectId: string,
  input: {
    code?: string;
    name?: string;
    description?: string | null;
    objectives?: string | null;
    deliverables?: string | null;
    departmentId?: string | null;
    managerId?: string | null;
    status?: ProjectStatus;
    priority?: ProjectPriority;
    startDate?: string | null;
    endDate?: string | null;
    budget?: number | null;
    isActive?: boolean;
    isArchived?: boolean;
  }
) {
  const company = await getPrimaryCompany();
  const existing = await prisma.project.findFirst({
    where: { id: projectId, companyId: company!.id },
  });
  if (!existing) {
    throw new NotFoundError("Project not found.");
  }

  if (input.code && input.code.trim().toUpperCase() !== existing.code) {
    const dup = await prisma.project.findUnique({
      where: { code: input.code.trim().toUpperCase() },
      select: { id: true },
    });
    if (dup) {
      throw new ConflictError(`Project code '${input.code.toUpperCase()}' already exists.`);
    }
  }

  const startDate =
    input.startDate !== undefined ? parseDateOrNull(input.startDate) : existing.startDate;
  const endDate =
    input.endDate !== undefined ? parseDateOrNull(input.endDate) : existing.endDate;
  if (startDate && endDate && endDate < startDate) {
    throw new BadRequestError("Project end date cannot be earlier than start date.");
  }

  const updated = await prisma.project.update({
    where: { id: projectId },
    data: {
      code: input.code ? input.code.trim().toUpperCase() : undefined,
      name: input.name ? input.name.trim() : undefined,
      description: input.description !== undefined ? input.description : undefined,
      objectives: input.objectives !== undefined ? input.objectives : undefined,
      deliverables: input.deliverables !== undefined ? input.deliverables : undefined,
      departmentId: input.departmentId !== undefined ? input.departmentId : undefined,
      managerId: input.managerId !== undefined ? input.managerId : undefined,
      status: input.status,
      priority: input.priority,
      startDate,
      endDate,
      budget: input.budget !== undefined ? input.budget : undefined,
      isActive: input.isActive,
      isArchived: input.isArchived,
      updatedByUserId: actor.id,
    },
    include: {
      department: { select: { id: true, name: true, code: true } },
      manager: {
        select: { id: true, firstName: true, lastName: true, employeeCode: true },
      },
    },
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: input.isArchived !== undefined ? "PROJECT_ARCHIVE" : "PROJECT_UPDATE",
    entityType: "Project",
    entityId: updated.id,
    summary: `Updated project ${updated.code} (${updated.name})`,
  });

  return updated;
}

export async function assignProjectMember(
  actor: AuthenticatedUser,
  projectId: string,
  input: {
    employeeId: string;
    role: string;
    allocationPercentage: number;
    startDate: string;
    endDate?: string | null;
  }
) {
  const company = await getPrimaryCompany();
  const project = await prisma.project.findFirst({
    where: { id: projectId, companyId: company!.id },
  });
  if (!project) {
    throw new NotFoundError("Project not found.");
  }

  const employee = await prisma.employee.findFirst({
    where: { id: input.employeeId, companyId: company!.id, isActive: true },
    select: { id: true, firstName: true, lastName: true, userId: true },
  });
  if (!employee) {
    throw new NotFoundError("Active employee not found.");
  }

  const startDate = parseDateOrNull(input.startDate);
  const endDate = parseDateOrNull(input.endDate);
  if (!startDate) {
    throw new BadRequestError("Assignment start date is required.");
  }
  if (endDate && endDate < startDate) {
    throw new BadRequestError("Assignment end date cannot be earlier than start date.");
  }

  // Check if already active on this project
  const existingActive = await prisma.projectMember.findFirst({
    where: { projectId, employeeId: input.employeeId, isActive: true },
  });
  if (existingActive) {
    throw new ConflictError("Employee is already actively assigned to this project.");
  }

  // Check total active allocation across projects
  const activeAllocations = await prisma.projectMember.aggregate({
    where: { employeeId: input.employeeId, isActive: true },
    _sum: { allocationPercentage: true },
  });
  const currentTotal = activeAllocations._sum.allocationPercentage ?? 0;
  if (currentTotal + input.allocationPercentage > 100) {
    throw new BadRequestError(
      `Allocation exceeds 100% (current active allocation: ${currentTotal}%, requested: ${input.allocationPercentage}%).`
    );
  }

  const member = await prisma.projectMember.create({
    data: {
      projectId,
      employeeId: input.employeeId,
      role: input.role.trim(),
      allocationPercentage: input.allocationPercentage,
      startDate,
      endDate,
      isActive: true,
    },
    include: {
      employee: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          employeeCode: true,
          department: { select: { id: true, name: true } },
          designation: { select: { id: true, title: true } },
        },
      },
    },
  });

  if (employee.userId) {
    await sendNotification({
      userId: employee.userId,
      type: "PROJECT_ASSIGNED",
      title: "Assigned to Project",
      message: `You were assigned to project ${project.code} (${project.name}) as ${member.role}.`,
      linkUrl: "/projects/" + project.id,
    });
  }

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "PROJECT_MEMBER_ASSIGN",
    entityType: "ProjectMember",
    entityId: member.id,
    summary: `Assigned ${employee.firstName} ${employee.lastName} to ${project.code} (${member.allocationPercentage}%)`,
  });

  return member;
}

export async function removeProjectMember(
  actor: AuthenticatedUser,
  projectId: string,
  memberId: string
) {
  const company = await getPrimaryCompany();
  const member = await prisma.projectMember.findFirst({
    where: { id: memberId, projectId, project: { companyId: company!.id } },
    include: {
      employee: { select: { firstName: true, lastName: true } },
      project: { select: { code: true } },
    },
  });
  if (!member) {
    throw new NotFoundError("Project member assignment not found.");
  }

  const updated = await prisma.projectMember.update({
    where: { id: memberId },
    data: {
      isActive: false,
      removedAt: new Date(),
      endDate: member.endDate ?? new Date(),
    },
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "PROJECT_MEMBER_REMOVE",
    entityType: "ProjectMember",
    entityId: member.id,
    summary: `Removed ${member.employee.firstName} ${member.employee.lastName} from ${member.project.code}`,
  });

  return updated;
}
