import { isFullAccessRole } from "@/types/auth";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db/prisma";
import { assertPermission, PERMISSIONS } from "@/lib/permissions/rbac";
import {
  attendanceHistoryQuerySchema,
  attendanceSummaryQuerySchema,
  createHolidaySchema,
  manualAttendanceSchema,
  updateAttendancePolicySchema,
} from "@/modules/attendance/schemas/attendance.schema";
import {
  calculateEarlyDeparture,
  calculateLateArrival,
  calculateWorkingAndOvertime,
  getCompanyDateParts,
} from "@/modules/attendance/utils/attendance-calculator";
import { recordAuditLog } from "@/modules/audit/services/audit.service";
import type { RequestMetadata } from "@/modules/auth/services/auth.service";
import { sendNotification } from "@/modules/notifications/services/notification.service";
import {
  ATTENDANCE_INCLUDE,
  findAttendanceByEmployeeAndDate,
  findAttendanceById,
  queryAttendanceRecords,
} from "@/repositories/attendance.repository";
import { getPrimaryCompany } from "@/repositories/company.repository";
import {
  isEmployeeAssignedToManager,
  listActiveSubordinateIds,
} from "@/repositories/employee.repository";
import { findActiveShiftForEmployee } from "@/repositories/shift.repository";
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

async function getCompanyPolicyContext(companyId: string, fallbackTimezone: string) {
  const policy = await prisma.attendancePolicy.findUnique({
    where: { companyId },
  });

  return {
    timezone: policy?.timezone ?? fallbackTimezone ?? "UTC",
    defaultGracePeriodMinutes: policy?.defaultGracePeriodMinutes ?? 15,
    halfDayThresholdMinutes: policy?.halfDayThresholdMinutes ?? 240,
    fullDayThresholdMinutes: policy?.fullDayThresholdMinutes ?? 480,
    overtimeMinMinutes: policy?.overtimeMinMinutes ?? 30,
    maxDailyBreakMinutes: policy?.maxDailyBreakMinutes ?? 60,
    weeklyOffDays: policy?.weeklyOffDays ?? [0, 6],
  };
}

function requireEmployeeLink(actor: AuthenticatedUser): string {
  if (!actor.employeeId) {
    throw new BadRequestError(
      "Your user account does not have a linked Employee profile."
    );
  }
  return actor.employeeId;
}

export async function getTodayAttendanceForActor(actor: AuthenticatedUser) {
  assertPermission(actor.role, PERMISSIONS.ATTENDANCE_SELF);
  const employeeId = requireEmployeeLink(actor);

  const company = await getPrimaryCompany();
  if (!company) throw new BadRequestError("Company record not found");

  const policy = await getCompanyPolicyContext(company.id, company.timezone);
  const now = new Date();
  const dateParts = getCompanyDateParts(now, policy.timezone);

  const [attendance, shiftAssignment, holiday] = await Promise.all([
    findAttendanceByEmployeeAndDate(employeeId, dateParts.attendanceDate),
    findActiveShiftForEmployee(employeeId, dateParts.attendanceDate),
    prisma.holiday.findFirst({
      where: {
        companyId: company.id,
        date: dateParts.attendanceDate,
        isActive: true,
      },
    }),
  ]);

  const activeBreak =
    attendance?.breaks.find((b) => b.status === "ACTIVE") ?? null;

  return {
    dateString: dateParts.dateString,
    timezone: policy.timezone,
    policy,
    shift: attendance?.shift ?? shiftAssignment?.shift ?? null,
    holiday,
    attendance,
    activeBreak,
  };
}

export async function checkInForActor(
  actor: AuthenticatedUser,
  notes?: string,
  meta: RequestMetadata = {}
) {
  assertPermission(actor.role, PERMISSIONS.ATTENDANCE_SELF);
  const employeeId = requireEmployeeLink(actor);

  const company = await getPrimaryCompany();
  if (!company) throw new BadRequestError("Company record not found");

  const policy = await getCompanyPolicyContext(company.id, company.timezone);
  const now = new Date(); // Strictly server-generated timestamp
  const dateParts = getCompanyDateParts(now, policy.timezone);
  const shiftAssignment = await findActiveShiftForEmployee(
    employeeId,
    dateParts.attendanceDate
  );
  const shift = shiftAssignment?.shift ?? null;

  const lateResult = shift
    ? calculateLateArrival({
        checkInMinutes: dateParts.minutesSinceMidnight,
        shiftStartTime: shift.startTime,
        gracePeriodMinutes: shift.gracePeriodMinutes,
        lateArrivalThresholdMinutes: shift.lateArrivalThresholdMinutes,
      })
    : { isLate: false, lateByMinutes: 0 };

  const created = await prisma.$transaction(async (tx) => {
    const existing = await tx.attendance.findUnique({
      where: {
        employeeId_attendanceDate: {
          employeeId,
          attendanceDate: dateParts.attendanceDate,
        },
      },
      select: { id: true, checkInTime: true },
    });

    if (existing?.checkInTime) {
      throw new ConflictError("You have already checked in for today.");
    }

    if (existing) {
      return tx.attendance.update({
        where: { id: existing.id },
        data: {
          shiftId: shift?.id ?? null,
          checkInTime: now,
          isLate: lateResult.isLate,
          lateByMinutes: lateResult.lateByMinutes,
          status: lateResult.isLate ? "LATE" : "PRESENT",
          notes: notes ?? null,
          lastModifiedByUserId: actor.id,
        },
        include: ATTENDANCE_INCLUDE,
      });
    }

    return tx.attendance.create({
      data: {
        companyId: company.id,
        employeeId,
        shiftId: shift?.id ?? null,
        attendanceDate: dateParts.attendanceDate,
        checkInTime: now,
        isLate: lateResult.isLate,
        lateByMinutes: lateResult.lateByMinutes,
        status: lateResult.isLate ? "LATE" : "PRESENT",
        notes: notes ?? null,
        lastModifiedByUserId: actor.id,
      },
      include: ATTENDANCE_INCLUDE,
    });
  });

  await Promise.all([
    recordAuditLog({
      actorUserId: actor.id,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: "CHECK_IN",
      entityType: "Attendance",
      entityId: created.id,
      summary: `Checked in on ${dateParts.dateString}${lateResult.isLate ? ` (Late by ${lateResult.lateByMinutes}m)` : ""}`,
      metadata: {
        attendanceDate: dateParts.dateString,
        shiftCode: shift?.code ?? null,
        isLate: lateResult.isLate,
        lateByMinutes: lateResult.lateByMinutes,
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    }),
    sendNotification({
      userId: actor.id,
      type: "ATTENDANCE_CHECK_IN",
      title: "Check-In Recorded",
      message: `Your check-in for ${dateParts.dateString} was recorded${lateResult.isLate ? ` (Late by ${lateResult.lateByMinutes} min)` : " on time"}.`,
      linkUrl: "/attendance",
    }),
  ]);

  return created;
}

export async function checkOutForActor(
  actor: AuthenticatedUser,
  notes?: string,
  meta: RequestMetadata = {}
) {
  assertPermission(actor.role, PERMISSIONS.ATTENDANCE_SELF);
  const employeeId = requireEmployeeLink(actor);

  const company = await getPrimaryCompany();
  if (!company) throw new BadRequestError("Company record not found");

  const policy = await getCompanyPolicyContext(company.id, company.timezone);
  const now = new Date(); // Strictly server-generated timestamp
  const dateParts = getCompanyDateParts(now, policy.timezone);

  const updated = await prisma.$transaction(async (tx) => {
    const existing = await tx.attendance.findUnique({
      where: {
        employeeId_attendanceDate: {
          employeeId,
          attendanceDate: dateParts.attendanceDate,
        },
      },
      include: {
        shift: true,
        breaks: true,
      },
    });

    if (!existing || !existing.checkInTime) {
      throw new BadRequestError("You must check in before checking out.");
    }
    if (existing.checkOutTime) {
      throw new ConflictError("You have already checked out for today.");
    }

    const activeBreak = existing.breaks.find((b) => b.status === "ACTIVE");
    if (activeBreak) {
      throw new BadRequestError(
        "Please end your active break before checking out."
      );
    }

    const totalBreakMinutes = existing.breaks.reduce(
      (sum, b) => sum + b.durationMinutes,
      0
    );

    const shift = existing.shift;
    const expectedMinutes =
      shift?.expectedWorkingMinutes ?? policy.fullDayThresholdMinutes;
    const overtimeEligible = shift?.overtimeEligible ?? true;

    const metrics = calculateWorkingAndOvertime({
      checkInTime: existing.checkInTime,
      checkOutTime: now,
      totalBreakMinutes,
      expectedWorkingMinutes: expectedMinutes,
      overtimeEligible,
      overtimeMinMinutes: policy.overtimeMinMinutes,
      halfDayThresholdMinutes: policy.halfDayThresholdMinutes,
      isLate: existing.isLate,
    });

    const checkInParts = getCompanyDateParts(
      existing.checkInTime,
      policy.timezone
    );
    const earlyResult = shift
      ? calculateEarlyDeparture({
          checkOutMinutes: dateParts.minutesSinceMidnight,
          shiftStartTime: shift.startTime,
          shiftEndTime: shift.endTime,
          crossesMidnight: shift.crossesMidnight,
          earlyDepartureThresholdMinutes: shift.earlyDepartureThresholdMinutes,
          sameDayCheckInAndOut: checkInParts.dateString === dateParts.dateString,
        })
      : { isEarlyDeparture: false, earlyDepartureMinutes: 0 };

    return tx.attendance.update({
      where: { id: existing.id },
      data: {
        checkOutTime: now,
        totalBreakMinutes,
        totalWorkingMinutes: metrics.totalWorkingMinutes,
        calculatedOvertimeMinutes: metrics.calculatedOvertimeMinutes,
        isEarlyDeparture: earlyResult.isEarlyDeparture,
        earlyDepartureMinutes: earlyResult.earlyDepartureMinutes,
        status: metrics.status,
        notes: notes ?? existing.notes,
        lastModifiedByUserId: actor.id,
      },
      include: ATTENDANCE_INCLUDE,
    });
  });

  await Promise.all([
    recordAuditLog({
      actorUserId: actor.id,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: "CHECK_OUT",
      entityType: "Attendance",
      entityId: updated.id,
      summary: `Checked out on ${dateParts.dateString} (${updated.totalWorkingMinutes} min worked, ${updated.calculatedOvertimeMinutes} min OT)`,
      metadata: {
        attendanceDate: dateParts.dateString,
        totalWorkingMinutes: updated.totalWorkingMinutes,
        calculatedOvertimeMinutes: updated.calculatedOvertimeMinutes,
        isEarlyDeparture: updated.isEarlyDeparture,
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    }),
    sendNotification({
      userId: actor.id,
      type: "ATTENDANCE_CHECK_OUT",
      title: "Check-Out Recorded",
      message: `Checked out for ${dateParts.dateString}. Total working time: ${(updated.totalWorkingMinutes / 60).toFixed(2)} hrs.`,
      linkUrl: "/attendance",
    }),
  ]);

  return updated;
}

export async function startBreakForActor(
  actor: AuthenticatedUser,
  notes?: string,
  meta: RequestMetadata = {}
) {
  assertPermission(actor.role, PERMISSIONS.ATTENDANCE_SELF);
  const employeeId = requireEmployeeLink(actor);

  const company = await getPrimaryCompany();
  if (!company) throw new BadRequestError("Company record not found");

  const policy = await getCompanyPolicyContext(company.id, company.timezone);
  const now = new Date();
  const dateParts = getCompanyDateParts(now, policy.timezone);

  const breakRecord = await prisma.$transaction(async (tx) => {
    const attendance = await tx.attendance.findUnique({
      where: {
        employeeId_attendanceDate: {
          employeeId,
          attendanceDate: dateParts.attendanceDate,
        },
      },
      include: { breaks: true, shift: true },
    });

    if (!attendance || !attendance.checkInTime) {
      throw new BadRequestError("You must check in before starting a break.");
    }
    if (attendance.checkOutTime) {
      throw new BadRequestError("Cannot start a break after checking out.");
    }

    const activeBreak = attendance.breaks.find((b) => b.status === "ACTIVE");
    if (activeBreak) {
      throw new ConflictError("You already have an active break in progress.");
    }

    const maxBreakMinutes =
      attendance.shift?.breakDurationMinutes ?? policy.maxDailyBreakMinutes;
    if (maxBreakMinutes === 0) {
      throw new BadRequestError("Breaks are not configured for your shift.");
    }

    return tx.attendanceBreak.create({
      data: {
        attendanceId: attendance.id,
        employeeId,
        breakStartTime: now,
        status: "ACTIVE",
        notes: notes ?? null,
      },
    });
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "BREAK_START",
    entityType: "AttendanceBreak",
    entityId: breakRecord.id,
    summary: `Started break on ${dateParts.dateString}`,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });

  return breakRecord;
}

export async function endBreakForActor(
  actor: AuthenticatedUser,
  meta: RequestMetadata = {}
) {
  assertPermission(actor.role, PERMISSIONS.ATTENDANCE_SELF);
  const employeeId = requireEmployeeLink(actor);

  const company = await getPrimaryCompany();
  if (!company) throw new BadRequestError("Company record not found");

  const policy = await getCompanyPolicyContext(company.id, company.timezone);
  const now = new Date();
  const dateParts = getCompanyDateParts(now, policy.timezone);

  const result = await prisma.$transaction(async (tx) => {
    const attendance = await tx.attendance.findUnique({
      where: {
        employeeId_attendanceDate: {
          employeeId,
          attendanceDate: dateParts.attendanceDate,
        },
      },
      include: { breaks: true },
    });

    if (!attendance) {
      throw new BadRequestError("No attendance record found for today.");
    }
    if (attendance.checkOutTime) {
      throw new BadRequestError("Attendance is already checked out.");
    }

    const activeBreak = attendance.breaks.find((b) => b.status === "ACTIVE");
    if (!activeBreak) {
      throw new BadRequestError("No active break to end.");
    }

    const durationMinutes = Math.max(
      1,
      Math.round((now.getTime() - activeBreak.breakStartTime.getTime()) / 60_000)
    );

    const updatedBreak = await tx.attendanceBreak.update({
      where: { id: activeBreak.id },
      data: {
        breakEndTime: now,
        durationMinutes,
        status: "COMPLETED",
      },
    });

    const totalBreakMinutes =
      attendance.breaks
        .filter((b) => b.id !== activeBreak.id)
        .reduce((sum, b) => sum + b.durationMinutes, 0) + durationMinutes;

    await tx.attendance.update({
      where: { id: attendance.id },
      data: { totalBreakMinutes },
    });

    return { updatedBreak, totalBreakMinutes };
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "BREAK_END",
    entityType: "AttendanceBreak",
    entityId: result.updatedBreak.id,
    summary: `Ended break (${result.updatedBreak.durationMinutes} min; total daily break ${result.totalBreakMinutes} min)`,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });

  return result.updatedBreak;
}

export async function getBreakHistoryForActor(
  actor: AuthenticatedUser,
  requestedEmployeeId?: string
) {
  assertPermission(actor.role, PERMISSIONS.ATTENDANCE_SELF);
  const targetEmployeeId = requestedEmployeeId ?? actor.employeeId;
  if (!targetEmployeeId) return [];

  if (actor.role === "EMPLOYEE" && targetEmployeeId !== actor.employeeId) {
    throw new ForbiddenError("Cannot view another employee's break history.");
  }
  if (actor.role === "MANAGER" && targetEmployeeId !== actor.employeeId) {
    const allowed = actor.employeeId
      ? await isEmployeeAssignedToManager(targetEmployeeId, actor.employeeId)
      : false;
    if (!allowed) {
      throw new ForbiddenError("Cannot view unassigned employee break history.");
    }
  }

  return prisma.attendanceBreak.findMany({
    where: { employeeId: targetEmployeeId },
    orderBy: { breakStartTime: "desc" },
    take: 50,
    include: {
      attendance: {
        select: { attendanceDate: true, status: true },
      },
    },
  });
}

async function resolveScopeEmployeeFilter(
  actor: AuthenticatedUser,
  requestedEmployeeId?: string
): Promise<{ employeeIds?: string[]; empty?: boolean }> {
  if (isFullAccessRole(actor.role)) {
    return requestedEmployeeId ? { employeeIds: [requestedEmployeeId] } : {};
  }

  if (actor.role === "MANAGER") {
    if (!actor.employeeId) return { empty: true };
    const subIds = await listActiveSubordinateIds(actor.employeeId);
    const allowedIds = new Set([actor.employeeId, ...subIds]);

    if (requestedEmployeeId) {
      if (!allowedIds.has(requestedEmployeeId)) {
        throw new ForbiddenError(
          "You can only access attendance for yourself or your assigned team."
        );
      }
      return { employeeIds: [requestedEmployeeId] };
    }
    return { employeeIds: Array.from(allowedIds) };
  }

  // EMPLOYEE
  if (!actor.employeeId) return { empty: true };
  if (requestedEmployeeId && requestedEmployeeId !== actor.employeeId) {
    throw new ForbiddenError(
      "Employees can only view their own attendance records."
    );
  }
  return { employeeIds: [actor.employeeId] };
}

function buildDateRangeFilter(params: {
  startDate?: string;
  endDate?: string;
  month?: string;
}) {
  if (params.month) {
    const [yStr, mStr] = params.month.split("-");
    const year = Number(yStr);
    const month = Number(mStr);
    const gte = new Date(Date.UTC(year, month - 1, 1));
    const lt = new Date(Date.UTC(year, month, 1));
    return { gte, lt };
  }

  if (params.startDate || params.endDate) {
    const filter: { gte?: Date; lte?: Date } = {};
    if (params.startDate && !Number.isNaN(Date.parse(params.startDate))) {
      filter.gte = new Date(
        `${new Date(params.startDate).toISOString().slice(0, 10)}T00:00:00.000Z`
      );
    }
    if (params.endDate && !Number.isNaN(Date.parse(params.endDate))) {
      filter.lte = new Date(
        `${new Date(params.endDate).toISOString().slice(0, 10)}T00:00:00.000Z`
      );
    }
    return filter;
  }

  return undefined;
}

export async function getAttendanceHistoryForActor(
  actor: AuthenticatedUser,
  rawQuery: Record<string, unknown>
) {
  const query = attendanceHistoryQuerySchema.parse(rawQuery);
  const pagination = normalizePagination(query.page, query.pageSize);
  const scope = await resolveScopeEmployeeFilter(actor, query.employeeId);
  if (scope.empty) {
    return {
      items: [],
      pagination: buildPaginationMeta(pagination.page, pagination.pageSize, 0),
    };
  }

  const search = normalizeSearchTerm(query.search);
  const sortField = resolveAllowedSortField(
    query.sortBy,
    [
      "attendanceDate",
      "totalWorkingMinutes",
      "status",
      "lateByMinutes",
    ] as const,
    "attendanceDate"
  );
  const sortOrder = resolveSortOrder(query.sortOrder, "desc");
  const dateFilter = buildDateRangeFilter(query);

  const empSearch = buildCaseInsensitiveSearchFilter(search, [
    "firstName",
    "lastName",
    "employeeCode",
    "workEmail",
  ]);

  const where: Prisma.AttendanceWhereInput = {
    ...(scope.employeeIds ? { employeeId: { in: scope.employeeIds } } : {}),
    ...(query.status ? { status: query.status } : {}),
    ...(dateFilter ? { attendanceDate: dateFilter } : {}),
    ...(query.departmentId || empSearch
      ? {
          employee: {
            ...(query.departmentId ? { departmentId: query.departmentId } : {}),
            ...(empSearch ?? {}),
          },
        }
      : {}),
  };

  const [items, totalItems] = await queryAttendanceRecords({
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

export async function getAttendanceDetailsForActor(
  actor: AuthenticatedUser,
  attendanceId: string
) {
  const record = await findAttendanceById(attendanceId);
  if (!record) {
    throw new NotFoundError("Attendance record not found");
  }

  if (isFullAccessRole(actor.role)) return record;
  if (actor.role === "MANAGER") {
    const isSelf = actor.employeeId === record.employeeId;
    const isSub = actor.employeeId
      ? await isEmployeeAssignedToManager(record.employeeId, actor.employeeId)
      : false;
    if (!isSelf && !isSub) {
      throw new ForbiddenError("Access denied to this attendance record.");
    }
    return record;
  }

  if (actor.employeeId !== record.employeeId) {
    throw new ForbiddenError("Access denied to another employee's attendance.");
  }
  return record;
}

export async function getAttendanceSummaryForActor(
  actor: AuthenticatedUser,
  rawQuery: Record<string, unknown>
) {
  const query = attendanceSummaryQuerySchema.parse(rawQuery);
  const targetEmployeeId = query.employeeId ?? actor.employeeId;

  if (!targetEmployeeId) {
    return {
      month: query.month ?? new Date().toISOString().slice(0, 7),
      totalWorkingDays: 0,
      presentDays: 0,
      absentDays: 0,
      halfDays: 0,
      lateArrivals: 0,
      earlyDepartures: 0,
      totalWorkingMinutes: 0,
      totalCalculatedOvertimeMinutes: 0,
      totalApprovedOvertimeMinutes: 0,
    };
  }

  if (actor.role === "EMPLOYEE" && targetEmployeeId !== actor.employeeId) {
    throw new ForbiddenError("Cannot view another employee's summary.");
  }
  if (actor.role === "MANAGER" && targetEmployeeId !== actor.employeeId) {
    const isSub = actor.employeeId
      ? await isEmployeeAssignedToManager(targetEmployeeId, actor.employeeId)
      : false;
    if (!isSub) {
      throw new ForbiddenError("Cannot view unassigned employee summary.");
    }
  }

  const company = await getPrimaryCompany();
  const policy = company
    ? await getCompanyPolicyContext(company.id, company.timezone)
    : null;
  const month =
    query.month ??
    getCompanyDateParts(new Date(), policy?.timezone ?? "UTC").dateString.slice(
      0,
      7
    );
  const dateFilter = buildDateRangeFilter({ month });

  const records = await prisma.attendance.findMany({
    where: {
      employeeId: targetEmployeeId,
      ...(dateFilter ? { attendanceDate: dateFilter } : {}),
    },
  });

  // Compute working days in selected month excluding company weekly offs & holidays
  const [yStr, mStr] = month.split("-");
  const year = Number(yStr);
  const mIdx = Number(mStr) - 1;
  const daysInMonth = new Date(Date.UTC(year, mIdx + 1, 0)).getUTCDate();
  const offDays = new Set(policy?.weeklyOffDays ?? [0, 6]);
  let totalWorkingDays = 0;
  for (let d = 1; d <= daysInMonth; d++) {
    const dow = new Date(Date.UTC(year, mIdx, d)).getUTCDay();
    if (!offDays.has(dow)) totalWorkingDays += 1;
  }

  let presentDays = 0;
  let absentDays = 0;
  let halfDays = 0;
  let lateArrivals = 0;
  let earlyDepartures = 0;
  let totalWorkingMinutes = 0;
  let totalCalculatedOvertimeMinutes = 0;
  let totalApprovedOvertimeMinutes = 0;

  for (const r of records) {
    if (r.status === "PRESENT" || r.status === "LATE") presentDays += 1;
    else if (r.status === "HALF_DAY") halfDays += 1;
    else if (r.status === "ABSENT") absentDays += 1;

    if (r.isLate) lateArrivals += 1;
    if (r.isEarlyDeparture) earlyDepartures += 1;
    totalWorkingMinutes += r.totalWorkingMinutes;
    totalCalculatedOvertimeMinutes += r.calculatedOvertimeMinutes;
    totalApprovedOvertimeMinutes += r.approvedOvertimeMinutes;
  }

  return {
    month,
    totalWorkingDays,
    presentDays,
    absentDays,
    halfDays,
    lateArrivals,
    earlyDepartures,
    totalWorkingMinutes,
    totalCalculatedOvertimeMinutes,
    totalApprovedOvertimeMinutes,
  };
}

export async function getAttendanceOverviewForActor(
  actor: AuthenticatedUser,
  dateParam?: string
) {
  if (actor.role === "EMPLOYEE") {
    throw new ForbiddenError("Employees cannot access team/company overview.");
  }

  const company = await getPrimaryCompany();
  if (!company) throw new BadRequestError("Company record not found");
  const policy = await getCompanyPolicyContext(company.id, company.timezone);

  const targetDate =
    dateParam && !Number.isNaN(Date.parse(dateParam))
      ? new Date(`${new Date(dateParam).toISOString().slice(0, 10)}T00:00:00.000Z`)
      : getCompanyDateParts(new Date(), policy.timezone).attendanceDate;

  let scopedEmployeeIds: string[] | undefined;
  if (actor.role === "MANAGER") {
    assertPermission(actor.role, PERMISSIONS.ATTENDANCE_READ_TEAM);
    scopedEmployeeIds = actor.employeeId
      ? await listActiveSubordinateIds(actor.employeeId)
      : [];
  } else {
    assertPermission(actor.role, PERMISSIONS.ATTENDANCE_READ_ALL);
  }

  const employeeWhere: Prisma.EmployeeWhereInput = {
    isActive: true,
    ...(scopedEmployeeIds ? { id: { in: scopedEmployeeIds } } : {}),
  };

  const [totalEmployees, todayRecords, pendingRegularizations, pendingOvertime] =
    await Promise.all([
      prisma.employee.count({ where: employeeWhere }),
      prisma.attendance.findMany({
        where: {
          attendanceDate: targetDate,
          ...(scopedEmployeeIds ? { employeeId: { in: scopedEmployeeIds } } : {}),
        },
        include: ATTENDANCE_INCLUDE,
      }),
      prisma.attendanceRegularization.count({
        where: {
          status: "PENDING",
          ...(scopedEmployeeIds ? { employeeId: { in: scopedEmployeeIds } } : {}),
        },
      }),
      prisma.overtimeRequest.count({
        where: {
          status: "PENDING",
          ...(scopedEmployeeIds ? { employeeId: { in: scopedEmployeeIds } } : {}),
        },
      }),
    ]);

  let presentToday = 0;
  let lateArrivals = 0;
  let onBreak = 0;
  let checkedOut = 0;
  let totalCalculatedOvertimeMinutes = 0;
  let totalApprovedOvertimeMinutes = 0;

  for (const r of todayRecords) {
    if (r.status === "PRESENT" || r.status === "LATE" || r.status === "HALF_DAY") {
      presentToday += 1;
    }
    if (r.isLate) lateArrivals += 1;
    if (r.breaks.some((b) => b.status === "ACTIVE")) onBreak += 1;
    if (r.checkOutTime) checkedOut += 1;
    totalCalculatedOvertimeMinutes += r.calculatedOvertimeMinutes;
    totalApprovedOvertimeMinutes += r.approvedOvertimeMinutes;
  }

  const absentToday = Math.max(0, totalEmployees - presentToday);

  return {
    date: targetDate.toISOString().slice(0, 10),
    timezone: policy.timezone,
    summary: {
      totalEmployees,
      presentToday,
      absentToday,
      lateArrivals,
      onBreak,
      checkedOut,
      pendingRegularizations,
      pendingOvertime,
      totalCalculatedOvertimeMinutes,
      totalApprovedOvertimeMinutes,
    },
    records: todayRecords,
  };
}

export async function recordManualAttendance(
  actor: AuthenticatedUser,
  rawInput: unknown,
  meta: RequestMetadata = {}
) {
  assertPermission(actor.role, PERMISSIONS.ATTENDANCE_MANAGE);
  const input = manualAttendanceSchema.parse(rawInput);

  const company = await getPrimaryCompany();
  if (!company) throw new BadRequestError("Company record not found");
  const policy = await getCompanyPolicyContext(company.id, company.timezone);

  const employee = await prisma.employee.findUnique({
    where: { id: input.employeeId },
    select: { id: true, employeeCode: true, firstName: true, lastName: true },
  });
  if (!employee) throw new NotFoundError("Employee not found");

  const attendanceDate = new Date(
    `${new Date(input.attendanceDate).toISOString().slice(0, 10)}T00:00:00.000Z`
  );
  const checkInTime = input.checkInTime ? new Date(input.checkInTime) : null;
  const checkOutTime = input.checkOutTime ? new Date(input.checkOutTime) : null;

  if (checkInTime && checkOutTime && checkOutTime <= checkInTime) {
    throw new BadRequestError("Check-out time must be after check-in time.");
  }

  const shiftAssignment = input.shiftId
    ? null
    : await findActiveShiftForEmployee(input.employeeId, attendanceDate);
  const resolvedShiftId = input.shiftId ?? shiftAssignment?.shiftId ?? null;
  const shift = resolvedShiftId
    ? await prisma.shift.findUnique({ where: { id: resolvedShiftId } })
    : null;

  let isLate = false;
  let lateByMinutes = 0;
  let isEarlyDeparture = false;
  let earlyDepartureMinutes = 0;
  let totalWorkingMinutes = 0;
  let calculatedOvertimeMinutes = 0;

  if (checkInTime && shift) {
    const inParts = getCompanyDateParts(checkInTime, policy.timezone);
    const late = calculateLateArrival({
      checkInMinutes: inParts.minutesSinceMidnight,
      shiftStartTime: shift.startTime,
      gracePeriodMinutes: shift.gracePeriodMinutes,
      lateArrivalThresholdMinutes: shift.lateArrivalThresholdMinutes,
    });
    isLate = late.isLate;
    lateByMinutes = late.lateByMinutes;
  }

  if (checkInTime && checkOutTime) {
    const metrics = calculateWorkingAndOvertime({
      checkInTime,
      checkOutTime,
      totalBreakMinutes: input.totalBreakMinutes,
      expectedWorkingMinutes:
        shift?.expectedWorkingMinutes ?? policy.fullDayThresholdMinutes,
      overtimeEligible: shift?.overtimeEligible ?? true,
      overtimeMinMinutes: policy.overtimeMinMinutes,
      halfDayThresholdMinutes: policy.halfDayThresholdMinutes,
      isLate,
    });
    totalWorkingMinutes = metrics.totalWorkingMinutes;
    calculatedOvertimeMinutes = metrics.calculatedOvertimeMinutes;

    if (shift) {
      const inParts = getCompanyDateParts(checkInTime, policy.timezone);
      const outParts = getCompanyDateParts(checkOutTime, policy.timezone);
      const early = calculateEarlyDeparture({
        checkOutMinutes: outParts.minutesSinceMidnight,
        shiftStartTime: shift.startTime,
        shiftEndTime: shift.endTime,
        crossesMidnight: shift.crossesMidnight,
        earlyDepartureThresholdMinutes: shift.earlyDepartureThresholdMinutes,
        sameDayCheckInAndOut: inParts.dateString === outParts.dateString,
      });
      isEarlyDeparture = early.isEarlyDeparture;
      earlyDepartureMinutes = early.earlyDepartureMinutes;
    }
  }

  const existing = await prisma.attendance.findUnique({
    where: {
      employeeId_attendanceDate: { employeeId: input.employeeId, attendanceDate },
    },
    select: { id: true },
  });

  const saved = await prisma.attendance.upsert({
    where: {
      employeeId_attendanceDate: { employeeId: input.employeeId, attendanceDate },
    },
    update: {
      shiftId: resolvedShiftId,
      checkInTime,
      checkOutTime,
      totalBreakMinutes: input.totalBreakMinutes,
      totalWorkingMinutes,
      calculatedOvertimeMinutes,
      isLate,
      lateByMinutes,
      isEarlyDeparture,
      earlyDepartureMinutes,
      status: input.status,
      isManualEntry: true,
      manualReason: input.reason,
      lastModifiedByUserId: actor.id,
    },
    create: {
      companyId: company.id,
      employeeId: input.employeeId,
      shiftId: resolvedShiftId,
      attendanceDate,
      checkInTime,
      checkOutTime,
      totalBreakMinutes: input.totalBreakMinutes,
      totalWorkingMinutes,
      calculatedOvertimeMinutes,
      isLate,
      lateByMinutes,
      isEarlyDeparture,
      earlyDepartureMinutes,
      status: input.status,
      isManualEntry: true,
      manualReason: input.reason,
      lastModifiedByUserId: actor.id,
    },
    include: ATTENDANCE_INCLUDE,
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: existing ? "ATTENDANCE_CORRECTION" : "MANUAL_ATTENDANCE",
    entityType: "Attendance",
    entityId: saved.id,
    summary: `${existing ? "Corrected" : "Added manual"} attendance for ${employee.employeeCode} on ${attendanceDate.toISOString().slice(0, 10)}: ${input.reason}`,
    metadata: { status: input.status, reason: input.reason },
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });

  return saved;
}

export async function getAttendancePolicyAndHolidays(actor: AuthenticatedUser) {
  assertPermission(actor.role, PERMISSIONS.SHIFT_READ);
  const company = await getPrimaryCompany();
  if (!company) throw new BadRequestError("Company record not found");

  const [policy, holidays] = await Promise.all([
    getCompanyPolicyContext(company.id, company.timezone),
    prisma.holiday.findMany({
      where: { companyId: company.id, isActive: true },
      orderBy: { date: "asc" },
    }),
  ]);

  return { policy, holidays };
}

export async function updateAttendancePolicy(
  actor: AuthenticatedUser,
  rawInput: unknown,
  meta: RequestMetadata = {}
) {
  assertPermission(actor.role, PERMISSIONS.ATTENDANCE_MANAGE);
  const input = updateAttendancePolicySchema.parse(rawInput);

  const company = await getPrimaryCompany();
  if (!company) throw new BadRequestError("Company record not found");

  // Validate IANA timezone string
  try {
    Intl.DateTimeFormat("en-US", { timeZone: input.timezone });
  } catch {
    throw new BadRequestError(`Invalid IANA timezone: ${input.timezone}`);
  }

  const saved = await prisma.$transaction(async (tx) => {
    await tx.company.update({
      where: { id: company.id },
      data: { timezone: input.timezone },
    });

    return tx.attendancePolicy.upsert({
      where: { companyId: company.id },
      update: input,
      create: {
        companyId: company.id,
        ...input,
      },
    });
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "UPDATE",
    entityType: "AttendancePolicy",
    entityId: saved.id,
    summary: `Updated company attendance policy (Timezone: ${input.timezone}, Grace: ${input.defaultGracePeriodMinutes}m)`,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });

  return saved;
}

export async function createHoliday(
  actor: AuthenticatedUser,
  rawInput: unknown,
  meta: RequestMetadata = {}
) {
  assertPermission(actor.role, PERMISSIONS.ATTENDANCE_MANAGE);
  const input = createHolidaySchema.parse(rawInput);

  const company = await getPrimaryCompany();
  if (!company) throw new BadRequestError("Company record not found");

  const date = new Date(
    `${new Date(input.date).toISOString().slice(0, 10)}T00:00:00.000Z`
  );

  const holiday = await prisma.holiday.create({
    data: {
      companyId: company.id,
      name: input.name,
      date,
      isOptional: input.isOptional,
      description: input.description ?? null,
    },
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "CREATE",
    entityType: "Holiday",
    entityId: holiday.id,
    summary: `Added company holiday ${holiday.name} on ${date.toISOString().slice(0, 10)}`,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });

  return holiday;
}

export async function deleteHoliday(
  actor: AuthenticatedUser,
  holidayId: string,
  meta: RequestMetadata = {}
) {
  assertPermission(actor.role, PERMISSIONS.ATTENDANCE_MANAGE);
  const existing = await prisma.holiday.findUnique({ where: { id: holidayId } });
  if (!existing) throw new NotFoundError("Holiday not found");

  await prisma.holiday.delete({ where: { id: holidayId } });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "DELETE",
    entityType: "Holiday",
    entityId: existing.id,
    summary: `Deleted company holiday ${existing.name}`,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });

  return { deleted: true, id: existing.id };
}
