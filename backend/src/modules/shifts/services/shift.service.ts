import { isFullAccessRole } from "@/types/auth";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db/prisma";
import { assertPermission, PERMISSIONS } from "@/lib/permissions/rbac";
import { recordAuditLog } from "@/modules/audit/services/audit.service";
import type { RequestMetadata } from "@/modules/auth/services/auth.service";
import { sendNotification } from "@/modules/notifications/services/notification.service";
import {
  assignShiftSchema,
  createShiftSchema,
  shiftListQuerySchema,
  updateShiftAssignmentSchema,
  updateShiftSchema,
  updateShiftStatusSchema,
  type AssignShiftInput,
  type CreateShiftInput,
  type ShiftListQuery,
  type UpdateShiftAssignmentInput,
  type UpdateShiftInput,
} from "@/modules/shifts/schemas/shift.schema";
import { getPrimaryCompany } from "@/repositories/company.repository";
import {
  isEmployeeAssignedToManager,
  listActiveSubordinateIds,
} from "@/repositories/employee.repository";
import {
  findActiveShiftForEmployee,
  findShiftById,
  listShiftHistoryForEmployee,
  listTeamShiftAssignments,
  queryShifts,
} from "@/repositories/shift.repository";
import type { AuthenticatedUser } from "@/types/auth";
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from "@/utils/errors";
import { buildPaginationMeta, normalizePagination } from "@/utils/pagination";
import {
  buildCaseInsensitiveSearchFilter,
  normalizeSearchTerm,
  resolveAllowedSortField,
  resolveSortOrder,
} from "@/utils/search-filter";

export async function listShifts(
  actor: AuthenticatedUser,
  rawQuery: Partial<ShiftListQuery>
) {
  assertPermission(actor.role, PERMISSIONS.SHIFT_READ);
  const query = shiftListQuerySchema.parse(rawQuery);
  const pagination = normalizePagination(query.page, query.pageSize);
  const search = normalizeSearchTerm(query.search);
  const sortField = resolveAllowedSortField(
    query.sortBy,
    ["createdAt", "name", "code", "startTime"] as const,
    "name"
  );
  const sortOrder = resolveSortOrder(query.sortOrder, "asc");

  const searchFilter = buildCaseInsensitiveSearchFilter(search, [
    "name",
    "code",
  ]);

  const where: Prisma.ShiftWhereInput = {
    ...(query.shiftType ? { shiftType: query.shiftType } : {}),
    ...(query.isActive !== undefined ? { isActive: query.isActive } : {}),
    ...(searchFilter ?? {}),
  };

  const [items, totalItems] = await queryShifts({
    where,
    orderBy: { [sortField]: sortOrder },
    skip: pagination.skip,
    take: pagination.take,
  });

  return {
    items,
    pagination: buildPaginationMeta(
      pagination.page,
      pagination.pageSize,
      totalItems
    ),
  };
}

export async function getShiftDetail(
  actor: AuthenticatedUser,
  shiftId: string
) {
  assertPermission(actor.role, PERMISSIONS.SHIFT_READ);
  const shift = await findShiftById(shiftId);
  if (!shift) {
    throw new NotFoundError("Shift not found");
  }
  return shift;
}

export async function createShift(
  actor: AuthenticatedUser,
  rawInput: CreateShiftInput,
  meta: RequestMetadata = {}
) {
  assertPermission(actor.role, PERMISSIONS.SHIFT_MANAGE);
  const input = createShiftSchema.parse(rawInput);

  const company = await getPrimaryCompany();
  if (!company) {
    throw new BadRequestError("Company record not found");
  }

  const duplicate = await prisma.shift.findUnique({
    where: { companyId_code: { companyId: company.id, code: input.code } },
    select: { id: true },
  });
  if (duplicate) {
    throw new ConflictError(`Shift code ${input.code} already exists.`);
  }

  const created = await prisma.shift.create({
    data: {
      companyId: company.id,
      name: input.name,
      code: input.code,
      shiftType: input.shiftType,
      startTime: input.startTime,
      endTime: input.endTime,
      crossesMidnight: input.crossesMidnight,
      breakDurationMinutes: input.breakDurationMinutes,
      expectedWorkingMinutes: input.expectedWorkingMinutes,
      gracePeriodMinutes: input.gracePeriodMinutes,
      lateArrivalThresholdMinutes: input.lateArrivalThresholdMinutes,
      earlyDepartureThresholdMinutes: input.earlyDepartureThresholdMinutes,
      overtimeEligible: input.overtimeEligible,
      weeklyOffDays: input.weeklyOffDays,
      description: input.description ?? null,
    },
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "CREATE",
    entityType: "Shift",
    entityId: created.id,
    summary: `Created shift ${created.name} (${created.code}, ${created.startTime}-${created.endTime})`,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });

  return findShiftById(created.id);
}

export async function updateShift(
  actor: AuthenticatedUser,
  shiftId: string,
  rawInput: UpdateShiftInput,
  meta: RequestMetadata = {}
) {
  assertPermission(actor.role, PERMISSIONS.SHIFT_MANAGE);
  const input = updateShiftSchema.parse(rawInput);

  const existing = await prisma.shift.findUnique({
    where: { id: shiftId },
    select: { id: true, companyId: true },
  });
  if (!existing) {
    throw new NotFoundError("Shift not found");
  }

  const duplicate = await prisma.shift.findFirst({
    where: {
      companyId: existing.companyId,
      code: input.code,
      id: { not: shiftId },
    },
    select: { id: true },
  });
  if (duplicate) {
    throw new ConflictError(`Shift code ${input.code} already exists.`);
  }

  await prisma.shift.update({
    where: { id: shiftId },
    data: {
      name: input.name,
      code: input.code,
      shiftType: input.shiftType,
      startTime: input.startTime,
      endTime: input.endTime,
      crossesMidnight: input.crossesMidnight,
      breakDurationMinutes: input.breakDurationMinutes,
      expectedWorkingMinutes: input.expectedWorkingMinutes,
      gracePeriodMinutes: input.gracePeriodMinutes,
      lateArrivalThresholdMinutes: input.lateArrivalThresholdMinutes,
      earlyDepartureThresholdMinutes: input.earlyDepartureThresholdMinutes,
      overtimeEligible: input.overtimeEligible,
      weeklyOffDays: input.weeklyOffDays,
      description: input.description ?? null,
    },
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "UPDATE",
    entityType: "Shift",
    entityId: shiftId,
    summary: `Updated shift ${input.name} (${input.code})`,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });

  return findShiftById(shiftId);
}

export async function updateShiftStatus(
  actor: AuthenticatedUser,
  shiftId: string,
  rawInput: { isActive: boolean },
  meta: RequestMetadata = {}
) {
  assertPermission(actor.role, PERMISSIONS.SHIFT_MANAGE);
  const { isActive } = updateShiftStatusSchema.parse(rawInput);

  const existing = await prisma.shift.findUnique({
    where: { id: shiftId },
    select: { id: true, name: true, code: true },
  });
  if (!existing) {
    throw new NotFoundError("Shift not found");
  }

  if (!isActive) {
    const activeAssignments = await prisma.shiftAssignment.count({
      where: { shiftId, isActive: true },
    });
    if (activeAssignments > 0) {
      throw new ConflictError(
        `Cannot deactivate shift while ${activeAssignments} active employee assignment(s) exist. Reassign employees first.`
      );
    }
  }

  await prisma.shift.update({
    where: { id: shiftId },
    data: { isActive },
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: isActive ? "ACTIVATE" : "DEACTIVATE",
    entityType: "Shift",
    entityId: shiftId,
    summary: `${isActive ? "Activated" : "Deactivated"} shift ${existing.name} (${existing.code})`,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });

  return findShiftById(shiftId);
}

export async function deleteShift(
  actor: AuthenticatedUser,
  shiftId: string,
  meta: RequestMetadata = {}
) {
  assertPermission(actor.role, PERMISSIONS.SHIFT_MANAGE);

  const existing = await prisma.shift.findUnique({
    where: { id: shiftId },
    include: {
      _count: {
        select: {
          assignments: true,
          attendances: true,
        },
      },
    },
  });
  if (!existing) {
    throw new NotFoundError("Shift not found");
  }

  if (existing._count.assignments > 0 || existing._count.attendances > 0) {
    throw new ConflictError(
      "Cannot delete shift because it has historical assignments or attendance records. Deactivate it instead."
    );
  }

  await prisma.shift.delete({ where: { id: shiftId } });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "DELETE",
    entityType: "Shift",
    entityId: shiftId,
    summary: `Deleted unused shift ${existing.name} (${existing.code})`,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });

  return { deleted: true };
}

export async function assignShiftToTargets(
  actor: AuthenticatedUser,
  rawInput: AssignShiftInput,
  meta: RequestMetadata = {}
) {
  assertPermission(actor.role, PERMISSIONS.SHIFT_MANAGE);
  const input = assignShiftSchema.parse(rawInput);

  const shift = await prisma.shift.findUnique({
    where: { id: input.shiftId },
    select: {
      id: true,
      name: true,
      code: true,
      startTime: true,
      endTime: true,
      isActive: true,
    },
  });
  if (!shift || !shift.isActive) {
    throw new BadRequestError("Selected shift does not exist or is inactive");
  }

  const targetIds = new Set<string>(input.employeeIds ?? []);
  if (input.departmentId) {
    const deptEmployees = await prisma.employee.findMany({
      where: { departmentId: input.departmentId, isActive: true },
      select: { id: true },
    });
    for (const e of deptEmployees) targetIds.add(e.id);
  }

  if (targetIds.size === 0) {
    throw new BadRequestError("No active employees matched the selection");
  }

  const employees = await prisma.employee.findMany({
    where: { id: { in: Array.from(targetIds) }, isActive: true },
    select: { id: true, userId: true, employeeCode: true },
  });

  if (employees.length === 0) {
    throw new BadRequestError("No active employees found for assignment");
  }

  const effectiveFrom = new Date(
    `${new Date(input.effectiveFrom).toISOString().slice(0, 10)}T00:00:00.000Z`
  );
  const previousEnd = new Date(effectiveFrom.getTime() - 24 * 60 * 60 * 1000);

  const createdAssignments = await prisma.$transaction(async (tx) => {
    await tx.shiftAssignment.updateMany({
      where: {
        employeeId: { in: employees.map((e) => e.id) },
        isActive: true,
      },
      data: {
        isActive: false,
        effectiveTo: previousEnd,
      },
    });

    const created = [];
    for (const emp of employees) {
      const record = await tx.shiftAssignment.create({
        data: {
          employeeId: emp.id,
          shiftId: shift.id,
          assignedByUserId: actor.id,
          effectiveFrom,
          isActive: true,
          notes: input.notes ?? null,
        },
        include: { shift: true },
      });
      created.push(record);
    }
    return created;
  });

  await Promise.all([
    recordAuditLog({
      actorUserId: actor.id,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: "SHIFT_ASSIGN",
      entityType: "ShiftAssignment",
      entityId: shift.id,
      summary: `Assigned shift ${shift.name} (${shift.code}) to ${employees.length} employee(s) effective ${effectiveFrom.toISOString().slice(0, 10)}`,
      metadata: {
        shiftId: shift.id,
        departmentId: input.departmentId ?? null,
        employeeCount: employees.length,
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    }),
    ...employees.map((emp) =>
      sendNotification({
        userId: emp.userId,
        type: "SHIFT_ASSIGNED",
        title: "Shift Schedule Updated",
        message: `You have been assigned to ${shift.name} (${shift.startTime} - ${shift.endTime}) effective ${effectiveFrom.toISOString().slice(0, 10)}.`,
        linkUrl: "/attendance",
      })
    ),
  ]);

  return {
    assignedCount: createdAssignments.length,
    assignments: createdAssignments,
  };
}

export async function updateShiftAssignment(
  actor: AuthenticatedUser,
  assignmentId: string,
  rawInput: UpdateShiftAssignmentInput,
  meta: RequestMetadata = {}
) {
  assertPermission(actor.role, PERMISSIONS.SHIFT_MANAGE);
  const input = updateShiftAssignmentSchema.parse(rawInput);

  const existing = await prisma.shiftAssignment.findUnique({
    where: { id: assignmentId },
    include: {
      employee: { select: { id: true, userId: true, employeeCode: true } },
    },
  });
  if (!existing) {
    throw new NotFoundError("Shift assignment not found");
  }

  const shift = await prisma.shift.findUnique({
    where: { id: input.shiftId },
    select: { id: true, name: true, code: true, startTime: true, endTime: true, isActive: true },
  });
  if (!shift || !shift.isActive) {
    throw new BadRequestError("Target shift is inactive or missing");
  }

  const effectiveFrom = new Date(
    `${new Date(input.effectiveFrom).toISOString().slice(0, 10)}T00:00:00.000Z`
  );
  const previousEnd = new Date(effectiveFrom.getTime() - 24 * 60 * 60 * 1000);

  // Preserve assignment history by closing the old assignment and creating a new active record
  const nextAssignment = await prisma.$transaction(async (tx) => {
    await tx.shiftAssignment.update({
      where: { id: assignmentId },
      data: {
        isActive: false,
        effectiveTo: previousEnd,
      },
    });

    return tx.shiftAssignment.create({
      data: {
        employeeId: existing.employeeId,
        shiftId: shift.id,
        assignedByUserId: actor.id,
        effectiveFrom,
        isActive: true,
        notes: input.notes ?? null,
      },
      include: { shift: true },
    });
  });

  await Promise.all([
    recordAuditLog({
      actorUserId: actor.id,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: "SHIFT_ASSIGN",
      entityType: "ShiftAssignment",
      entityId: nextAssignment.id,
      summary: `Changed shift for ${existing.employee.employeeCode} to ${shift.name} (${shift.code})`,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    }),
    sendNotification({
      userId: existing.employee.userId,
      type: "SHIFT_ASSIGNED",
      title: "Shift Schedule Updated",
      message: `Your shift was updated to ${shift.name} (${shift.startTime} - ${shift.endTime}) effective ${effectiveFrom.toISOString().slice(0, 10)}.`,
      linkUrl: "/attendance",
    }),
  ]);

  return nextAssignment;
}

export async function getEmployeeShiftAndHistory(
  actor: AuthenticatedUser,
  requestedEmployeeId?: string
) {
  assertPermission(actor.role, PERMISSIONS.SHIFT_READ);
  const targetId = requestedEmployeeId ?? actor.employeeId;
  if (!targetId) {
    return { activeAssignment: null, history: [] };
  }

  if (actor.role === "EMPLOYEE" && targetId !== actor.employeeId) {
    throw new ForbiddenError("Employees can only view their own shift schedule.");
  }
  if (actor.role === "MANAGER" && targetId !== actor.employeeId) {
    const allowed = actor.employeeId
      ? await isEmployeeAssignedToManager(targetId, actor.employeeId)
      : false;
    if (!allowed) {
      throw new ForbiddenError("Managers can only view assigned team shifts.");
    }
  }

  const [activeAssignment, history] = await Promise.all([
    findActiveShiftForEmployee(targetId),
    listShiftHistoryForEmployee(targetId),
  ]);

  return { activeAssignment, history };
}

export async function getTeamShiftSchedule(actor: AuthenticatedUser) {
  if (isFullAccessRole(actor.role)) {
    assertPermission(actor.role, PERMISSIONS.SHIFT_MANAGE);
    return prisma.shiftAssignment.findMany({
      where: { isActive: true },
      orderBy: [{ effectiveFrom: "desc" }],
      include: {
        shift: true,
        employee: {
          select: {
            id: true,
            employeeCode: true,
            firstName: true,
            lastName: true,
            workEmail: true,
            department: { select: { id: true, name: true, code: true } },
            designation: { select: { id: true, title: true } },
          },
        },
      },
    });
  }

  if (actor.role === "MANAGER") {
    assertPermission(actor.role, PERMISSIONS.ATTENDANCE_READ_TEAM);
    if (!actor.employeeId) return [];
    const subordinateIds = await listActiveSubordinateIds(actor.employeeId);
    return listTeamShiftAssignments(subordinateIds);
  }

  throw new ForbiddenError("Employees cannot view team shift schedules.");
}
