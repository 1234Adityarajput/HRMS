import { isFullAccessRole } from "@/types/auth";
import { prisma } from "@/lib/db/prisma";
import { recordAuditLog } from "@/modules/audit/services/audit.service";
import { sendNotification } from "@/modules/notifications/services/notification.service";
import { getPrimaryCompany } from "@/repositories/company.repository";
import { listActiveSubordinateIds } from "@/repositories/employee.repository";
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from "@/utils/errors";
import type { AuthenticatedUser } from "@/types/auth";
import type { TimesheetStatus } from "@/generated/prisma/client";

function parseDate(val: string, label: string): Date {
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) {
    throw new BadRequestError(`Invalid ${label}: ${val}`);
  }
  return d;
}

export async function getOrCreateTimesheetPolicy() {
  const company = await getPrimaryCompany();
  if (!company) throw new NotFoundError("Company not found.");
  let policy = await prisma.timesheetPolicy.findUnique({
    where: { companyId: company.id },
  });
  if (!policy) {
    policy = await prisma.timesheetPolicy.create({
      data: { companyId: company.id },
    });
  }
  return policy;
}

export async function updateTimesheetPolicy(
  actor: AuthenticatedUser,
  input: {
    dailyMaxHours: number;
    weeklyTargetHours: number;
    weeklyMaxHours: number;
    overtimeThresholdDaily: number;
    allowFutureEntries: boolean;
    requireTaskSelection: boolean;
    allowHolidayLogging: boolean;
  }
) {
  const company = await getPrimaryCompany();
  if (!company) throw new NotFoundError("Company not found.");

  const policy = await prisma.timesheetPolicy.upsert({
    where: { companyId: company.id },
    create: {
      companyId: company.id,
      ...input,
      updatedByUserId: actor.id,
    },
    update: {
      ...input,
      updatedByUserId: actor.id,
    },
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "TIMESHEET_POLICY_UPDATE",
    entityType: "TimesheetPolicy",
    entityId: policy.id,
    summary: "Updated company timesheet policy",
  });

  return policy;
}

export async function listTimesheetEntries(
  actor: AuthenticatedUser,
  filters: {
    employeeId?: string;
    projectId?: string;
    startDate?: string;
    endDate?: string;
    status?: string;
  }
) {
  const company = await getPrimaryCompany();
  if (!company) throw new NotFoundError("Company not found.");

  const where: Record<string, unknown> = { companyId: company.id };
  if (actor.role === "EMPLOYEE") {
    where.employeeId = actor.employeeId ?? "";
  } else if (actor.role === "MANAGER") {
    const subs = actor.employeeId
      ? await listActiveSubordinateIds(actor.employeeId)
      : [];
    const allowed = [actor.employeeId ?? "", ...subs].filter(Boolean);
    where.employeeId = filters.employeeId
      ? allowed.includes(filters.employeeId)
        ? filters.employeeId
        : "__none__"
      : { in: allowed };
  } else if (filters.employeeId) {
    where.employeeId = filters.employeeId;
  }

  if (filters.projectId) where.projectId = filters.projectId;
  if (filters.status) where.status = filters.status as TimesheetStatus;
  if (filters.startDate || filters.endDate) {
    where.workDate = {
      ...(filters.startDate ? { gte: parseDate(filters.startDate, "startDate") } : {}),
      ...(filters.endDate ? { lte: parseDate(filters.endDate, "endDate") } : {}),
    };
  }

  return prisma.timesheetEntry.findMany({
    where,
    include: {
      project: { select: { id: true, code: true, name: true } },
      task: { select: { id: true, taskKey: true, title: true } },
      employee: {
        select: { id: true, firstName: true, lastName: true, employeeCode: true },
      },
    },
    orderBy: [{ workDate: "desc" }, { startTime: "desc" }],
  });
}

export async function createTimesheetEntry(
  actor: AuthenticatedUser,
  input: {
    projectId: string;
    taskId?: string | null;
    workDate: string;
    startTime: string;
    endTime: string;
    breakMinutes: number;
    isBillable?: boolean;
    description?: string | null;
  },
  source: "MANUAL" | "TIMER" = "MANUAL"
) {
  if (!actor.employeeId) {
    throw new ForbiddenError("Only employees can log timesheet entries.");
  }
  const company = await getPrimaryCompany();
  if (!company) throw new NotFoundError("Company not found.");
  const policy = await getOrCreateTimesheetPolicy();

  const workDate = parseDate(input.workDate, "workDate");
  const startTime = parseDate(input.startTime, "startTime");
  const endTime = parseDate(input.endTime, "endTime");

  if (endTime <= startTime) {
    throw new BadRequestError("End time must be after start time.");
  }

  const sessionMinutes = Math.round((endTime.getTime() - startTime.getTime()) / 60000);
  if (input.breakMinutes >= sessionMinutes) {
    throw new BadRequestError("Break duration cannot exceed or equal session duration.");
  }

  const totalHours = Number(((sessionMinutes - input.breakMinutes) / 60).toFixed(2));
  if (totalHours <= 0) {
    throw new BadRequestError("Working hours must be positive.");
  }
  if (totalHours > Number(policy.dailyMaxHours)) {
    throw new BadRequestError(
      `Entry exceeds daily maximum of ${policy.dailyMaxHours} hours.`
    );
  }

  // Validate project & assignment
  const project = await prisma.project.findFirst({
    where: { id: input.projectId, companyId: company.id, isActive: true },
    include: {
      members: {
        where: { employeeId: actor.employeeId, isActive: true },
        select: { id: true },
      },
    },
  });
  if (!project) {
    throw new NotFoundError("Active project not found.");
  }
  if (
    actor.role === "EMPLOYEE" &&
    project.managerId !== actor.employeeId &&
    project.members.length === 0
  ) {
    throw new ForbiddenError("You are not assigned to this project.");
  }

  if (policy.requireTaskSelection && !input.taskId) {
    throw new BadRequestError("Task selection is required by company policy.");
  }
  if (input.taskId) {
    const task = await prisma.task.findFirst({
      where: { id: input.taskId, projectId: project.id },
      select: { id: true },
    });
    if (!task) {
      throw new NotFoundError("Selected task does not belong to this project.");
    }
  }

  // Prevent overlapping entries
  const overlap = await prisma.timesheetEntry.findFirst({
    where: {
      employeeId: actor.employeeId,
      workDate,
      startTime: { lt: endTime },
      endTime: { gt: startTime },
    },
    select: { id: true },
  });
  if (overlap) {
    throw new ConflictError("This entry overlaps with an existing timesheet entry.");
  }

  const isOvertime = totalHours > Number(policy.overtimeThresholdDaily);

  const entry = await prisma.timesheetEntry.create({
    data: {
      companyId: company.id,
      employeeId: actor.employeeId,
      projectId: project.id,
      taskId: input.taskId ?? null,
      workDate,
      startTime,
      endTime,
      breakMinutes: input.breakMinutes,
      totalHours,
      isOvertime,
      isBillable: input.isBillable ?? true,
      source,
      description: input.description ?? null,
      status: "DRAFT",
    },
    include: {
      project: { select: { id: true, code: true, name: true } },
      task: { select: { id: true, taskKey: true, title: true } },
    },
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "TIMESHEET_CREATE",
    entityType: "TimesheetEntry",
    entityId: entry.id,
    summary: `Logged ${totalHours}h on ${project.code}`,
  });

  return entry;
}

export async function updateTimesheetEntry(
  actor: AuthenticatedUser,
  entryId: string,
  input: {
    projectId?: string;
    taskId?: string | null;
    workDate?: string;
    startTime?: string;
    endTime?: string;
    breakMinutes?: number;
    isBillable?: boolean;
    description?: string | null;
  }
) {
  const existing = await prisma.timesheetEntry.findUnique({
    where: { id: entryId },
  });
  if (!existing) {
    throw new NotFoundError("Timesheet entry not found.");
  }
  if (existing.employeeId !== actor.employeeId && !isFullAccessRole(actor.role)) {
    throw new ForbiddenError("You can only edit your own timesheet entries.");
  }
  if (
    existing.status === "APPROVED" ||
    existing.status === "SUBMITTED"
  ) {
    throw new BadRequestError("Cannot edit a submitted or approved timesheet entry.");
  }

  const startTime = input.startTime
    ? parseDate(input.startTime, "startTime")
    : existing.startTime;
  const endTime = input.endTime
    ? parseDate(input.endTime, "endTime")
    : existing.endTime;
  const breakMinutes =
    input.breakMinutes !== undefined ? input.breakMinutes : existing.breakMinutes;

  if (endTime <= startTime) {
    throw new BadRequestError("End time must be after start time.");
  }
  const sessionMinutes = Math.round((endTime.getTime() - startTime.getTime()) / 60000);
  if (breakMinutes >= sessionMinutes) {
    throw new BadRequestError("Break duration cannot exceed session duration.");
  }
  const totalHours = Number(((sessionMinutes - breakMinutes) / 60).toFixed(2));

  const updated = await prisma.timesheetEntry.update({
    where: { id: entryId },
    data: {
      projectId: input.projectId,
      taskId: input.taskId !== undefined ? input.taskId : undefined,
      workDate: input.workDate ? parseDate(input.workDate, "workDate") : undefined,
      startTime,
      endTime,
      breakMinutes,
      totalHours,
      isBillable: input.isBillable,
      description: input.description !== undefined ? input.description : undefined,
    },
    include: {
      project: { select: { id: true, code: true, name: true } },
      task: { select: { id: true, taskKey: true, title: true } },
    },
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "TIMESHEET_UPDATE",
    entityType: "TimesheetEntry",
    entityId: updated.id,
    summary: `Updated timesheet entry (${totalHours}h)`,
  });

  return updated;
}

export async function deleteTimesheetEntry(
  actor: AuthenticatedUser,
  entryId: string
) {
  const existing = await prisma.timesheetEntry.findUnique({
    where: { id: entryId },
  });
  if (!existing) {
    throw new NotFoundError("Timesheet entry not found.");
  }
  if (existing.employeeId !== actor.employeeId && !isFullAccessRole(actor.role)) {
    throw new ForbiddenError("You can only delete your own timesheet entries.");
  }
  if (existing.status === "APPROVED" || existing.status === "SUBMITTED") {
    throw new BadRequestError("Cannot delete submitted or approved entries.");
  }
  await prisma.timesheetEntry.delete({ where: { id: entryId } });
  return { id: entryId };
}

export async function listTimesheets(
  actor: AuthenticatedUser,
  filters: { status?: string; employeeId?: string }
) {
  const company = await getPrimaryCompany();
  if (!company) throw new NotFoundError("Company not found.");

  const where: Record<string, unknown> = { companyId: company.id };
  if (actor.role === "EMPLOYEE") {
    where.employeeId = actor.employeeId ?? "";
  } else if (actor.role === "MANAGER") {
    const subs = actor.employeeId
      ? await listActiveSubordinateIds(actor.employeeId)
      : [];
    const allowed = [actor.employeeId ?? "", ...subs].filter(Boolean);
    where.employeeId = filters.employeeId
      ? allowed.includes(filters.employeeId)
        ? filters.employeeId
        : "__none__"
      : { in: allowed };
  } else if (filters.employeeId) {
    where.employeeId = filters.employeeId;
  }

  if (filters.status) {
    where.status = filters.status as TimesheetStatus;
  }

  return prisma.timesheet.findMany({
    where,
    include: {
      employee: {
        select: { id: true, firstName: true, lastName: true, employeeCode: true },
      },
      _count: { select: { entries: true } },
    },
    orderBy: [{ periodStart: "desc" }],
  });
}

export async function getTimesheetById(
  actor: AuthenticatedUser,
  timesheetId: string
) {
  const ts = await prisma.timesheet.findUnique({
    where: { id: timesheetId },
    include: {
      employee: {
        select: { id: true, firstName: true, lastName: true, employeeCode: true },
      },
      entries: {
        include: {
          project: { select: { id: true, code: true, name: true } },
          task: { select: { id: true, taskKey: true, title: true } },
        },
        orderBy: [{ workDate: "asc" }, { startTime: "asc" }],
      },
      approvals: {
        include: {
          reviewer: { select: { id: true, firstName: true, lastName: true } },
        },
        orderBy: { createdAt: "desc" },
      },
      comments: {
        include: {
          author: { select: { id: true, firstName: true, lastName: true } },
        },
        orderBy: { createdAt: "asc" },
      },
    },
  });
  if (!ts) throw new NotFoundError("Timesheet not found.");
  if (actor.role === "EMPLOYEE" && ts.employeeId !== actor.employeeId) {
    throw new ForbiddenError("You can only view your own timesheets.");
  }
  return ts;
}

export async function submitTimesheet(
  actor: AuthenticatedUser,
  input: {
    periodType: "DAILY" | "WEEKLY";
    periodStart: string;
    periodEnd: string;
    entryIds?: string[];
  }
) {
  if (!actor.employeeId) {
    throw new ForbiddenError("Only employees can submit timesheets.");
  }
  const company = await getPrimaryCompany();
  if (!company) throw new NotFoundError("Company not found.");

  const periodStart = parseDate(input.periodStart, "periodStart");
  const periodEnd = parseDate(input.periodEnd, "periodEnd");
  if (periodEnd < periodStart) {
    throw new BadRequestError("Period end date cannot be earlier than start date.");
  }

  const result = await prisma.$transaction(async (tx) => {
    const entries = await tx.timesheetEntry.findMany({
      where: {
        employeeId: actor.employeeId!,
        workDate: { gte: periodStart, lte: periodEnd },
        status: { in: ["DRAFT", "REJECTED", "CORRECTION_REQUESTED"] },
        ...(input.entryIds ? { id: { in: input.entryIds } } : {}),
      },
    });

    if (entries.length === 0) {
      throw new BadRequestError("No draft or rejected entries found for this period.");
    }

    const totalHours = entries.reduce((sum, e) => sum + Number(e.totalHours), 0);
    const overtimeHours = entries
      .filter((e) => e.isOvertime)
      .reduce((sum, e) => sum + Number(e.totalHours), 0);

    const timesheet = await tx.timesheet.upsert({
      where: {
        employeeId_periodStart_periodEnd: {
          employeeId: actor.employeeId!,
          periodStart,
          periodEnd,
        },
      },
      create: {
        companyId: company.id,
        employeeId: actor.employeeId!,
        periodType: input.periodType,
        periodStart,
        periodEnd,
        status: "SUBMITTED",
        totalHours: Number(totalHours.toFixed(2)),
        overtimeHours: Number(overtimeHours.toFixed(2)),
        submittedAt: new Date(),
      },
      update: {
        status: "SUBMITTED",
        totalHours: Number(totalHours.toFixed(2)),
        overtimeHours: Number(overtimeHours.toFixed(2)),
        submittedAt: new Date(),
        rejectionReason: null,
      },
    });

    await tx.timesheetEntry.updateMany({
      where: { id: { in: entries.map((e) => e.id) } },
      data: { timesheetId: timesheet.id, status: "SUBMITTED" },
    });

    return timesheet;
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "TIMESHEET_SUBMIT",
    entityType: "Timesheet",
    entityId: result.id,
    summary: `Submitted timesheet (${result.totalHours}h)`,
  });

  return result;
}

export async function reviewTimesheet(
  actor: AuthenticatedUser,
  timesheetId: string,
  input: {
    action: "APPROVED" | "REJECTED" | "CORRECTION_REQUESTED";
    comment?: string | null;
  }
) {
  if (
    (input.action === "REJECTED" || input.action === "CORRECTION_REQUESTED") &&
    (!input.comment || !input.comment.trim())
  ) {
    throw new BadRequestError("A comment/reason is mandatory when rejecting or requesting corrections.");
  }

  const ts = await prisma.timesheet.findUnique({
    where: { id: timesheetId },
    include: {
      employee: { select: { id: true, userId: true, firstName: true, lastName: true } },
      entries: { select: { id: true, taskId: true } },
    },
  });
  if (!ts) throw new NotFoundError("Timesheet not found.");

  const updated = await prisma.$transaction(async (tx) => {
    const nextTs = await tx.timesheet.update({
      where: { id: timesheetId },
      data: {
        status: input.action,
        approvedAt: input.action === "APPROVED" ? new Date() : null,
        approvedById: input.action === "APPROVED" ? actor.employeeId : null,
        rejectionReason:
          input.action === "REJECTED" || input.action === "CORRECTION_REQUESTED"
            ? input.comment ?? null
            : null,
      },
    });

    await tx.timesheetEntry.updateMany({
      where: { timesheetId },
      data: { status: input.action },
    });

    await tx.timesheetApproval.create({
      data: {
        timesheetId,
        reviewerId: actor.employeeId ?? null,
        action: input.action,
        comment: input.comment ?? null,
      },
    });

    // Update Task.actualHours from APPROVED entries
    const taskIds = Array.from(
      new Set(ts.entries.map((e) => e.taskId).filter(Boolean) as string[])
    );
    for (const taskId of taskIds) {
      const agg = await tx.timesheetEntry.aggregate({
        where: { taskId, status: "APPROVED" },
        _sum: { totalHours: true },
      });
      await tx.task.update({
        where: { id: taskId },
        data: { actualHours: agg._sum.totalHours ?? 0 },
      });
    }

    return nextTs;
  });

  if (ts.employee.userId) {
    await sendNotification({
      userId: ts.employee.userId,
      type:
        input.action === "APPROVED"
          ? "TIMESHEET_APPROVED"
          : input.action === "REJECTED"
            ? "TIMESHEET_REJECTED"
            : "TIMESHEET_CORRECTION_REQUESTED",
      title: `Timesheet ${input.action.replace("_", " ")}`,
      message: input.comment
        ? `Your timesheet was ${input.action.toLowerCase()}: ${input.comment}`
        : `Your timesheet was ${input.action.toLowerCase()}.`,
      linkUrl: `/timesheets/${timesheetId}`,
    });
  }

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: input.action === "APPROVED" ? "TIMESHEET_APPROVE" : "TIMESHEET_REJECT",
    entityType: "Timesheet",
    entityId: timesheetId,
    summary: `${input.action} timesheet for ${ts.employee.firstName} ${ts.employee.lastName}`,
  });

  return updated;
}
