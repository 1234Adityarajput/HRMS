import { isFullAccessRole } from "@/types/auth";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db/prisma";
import { assertPermission, PERMISSIONS } from "@/lib/permissions/rbac";
import { recordAuditLog } from "@/modules/audit/services/audit.service";
import type { RequestMetadata } from "@/modules/auth/services/auth.service";
import {
  applyLeaveSchema,
  cancelLeaveSchema,
  leaveListQuerySchema,
  leavePreviewSchema,
  leaveReviewSchema,
  reassignApproverSchema,
  reviewCancellationSchema,
} from "@/modules/leaves/schemas/leave.schema";
import {
  calculateLeaveDuration,
  normalizeUtcDateOnly,
  roundLeaveDays,
} from "@/modules/leaves/utils/leave-calculator";
import {
  notifyAssignedManagersAndAdmins,
  sendNotification,
} from "@/modules/notifications/services/notification.service";
import { getPrimaryCompany } from "@/repositories/company.repository";
import {
  isEmployeeAssignedToManager,
  listActiveSubordinateIds,
} from "@/repositories/employee.repository";
import {
  ensureLeaveBalanceInTx,
  LEAVE_APPLICATION_INCLUDE,
  recordBalanceLedgerChangeInTx,
  resolveEffectiveLeavePolicy,
} from "@/repositories/leave.repository";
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
import { getPrivateStorage } from "@/utils/storage";

const LEAVE_ATTACHMENT_MIME_TYPES = new Set([
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/webp",
]);

async function resolveEmployeeCalculationContext(
  employeeId: string,
  companyId: string,
  startDate: Date,
  endDate: Date
) {
  const [employee, shiftAssign, policy, holidays, attPolicy] =
    await Promise.all([
      prisma.employee.findUnique({
        where: { id: employeeId },
        select: {
          id: true,
          companyId: true,
          departmentId: true,
          employmentType: true,
          employmentStatus: true,
          joiningDate: true,
          gender: true,
          userId: true,
          firstName: true,
          lastName: true,
          employeeCode: true,
          managers: {
            where: { isActive: true },
            orderBy: { reportingType: "asc" },
            include: {
              manager: {
                select: { id: true, userId: true, firstName: true, lastName: true },
              },
            },
          },
        },
      }),
      findActiveShiftForEmployee(employeeId, startDate),
      prisma.employee
        .findUnique({
          where: { id: employeeId },
          select: { departmentId: true },
        })
        .then((e) =>
          resolveEffectiveLeavePolicy(
            companyId,
            employeeId,
            e?.departmentId,
            startDate
          )
        ),
      prisma.holiday.findMany({
        where: {
          companyId,
          isActive: true,
          date: { gte: startDate, lte: endDate },
        },
        select: { date: true, name: true },
      }),
      prisma.attendancePolicy.findUnique({
        where: { companyId },
        select: { weeklyOffDays: true },
      }),
    ]);

  if (!employee) throw new NotFoundError("Employee profile not found");

  const weeklyOffDays =
    shiftAssign?.shift?.weeklyOffDays ?? attPolicy?.weeklyOffDays ?? [0, 6];
  const holidayDateStrings = new Set(
    holidays.map((h) => h.date.toISOString().slice(0, 10))
  );

  return {
    employee,
    policy,
    weeklyOffDays,
    holidayDateStrings,
    holidays,
  };
}

async function applyAttendanceLeaveIntegrationInTx(
  tx: Prisma.TransactionClient,
  application: {
    id: string;
    companyId: string;
    employeeId: string;
    isHalfDay: boolean;
    leaveDates: string[];
    leaveTypeName: string;
  },
  actorUserId: string
) {
  const targetStatus = application.isHalfDay ? "HALF_DAY" : "ON_LEAVE";

  for (const dateStr of application.leaveDates) {
    const attendanceDate = new Date(`${dateStr}T00:00:00.000Z`);
    const existing = await tx.attendance.findUnique({
      where: {
        employeeId_attendanceDate: {
          employeeId: application.employeeId,
          attendanceDate,
        },
      },
    });

    if (!existing) {
      await tx.attendance.create({
        data: {
          companyId: application.companyId,
          employeeId: application.employeeId,
          attendanceDate,
          status: targetStatus,
          leaveApplicationId: application.id,
          notes: `Approved leave: ${application.leaveTypeName}`,
          lastModifiedByUserId: actorUserId,
        },
      });
    } else if (!existing.checkInTime && !existing.checkOutTime) {
      await tx.attendance.update({
        where: { id: existing.id },
        data: {
          status: targetStatus,
          leaveApplicationId: application.id,
          notes: `Approved leave: ${application.leaveTypeName}`,
          lastModifiedByUserId: actorUserId,
        },
      });
    } else {
      // Preserve real check-in/check-out punch timestamps; only link leave metadata cleanly
      await tx.attendance.update({
        where: { id: existing.id },
        data: {
          leaveApplicationId: application.id,
          ...(application.isHalfDay ? { status: "HALF_DAY" } : {}),
          lastModifiedByUserId: actorUserId,
        },
      });
    }
  }
}

async function restoreAttendanceAfterLeaveCancellationInTx(
  tx: Prisma.TransactionClient,
  application: {
    id: string;
    employeeId: string;
    leaveDates: string[];
  },
  actorUserId: string
) {
  const linked = await tx.attendance.findMany({
    where: {
      employeeId: application.employeeId,
      leaveApplicationId: application.id,
    },
  });

  for (const att of linked) {
    if (!att.checkInTime && !att.checkOutTime) {
      // Placeholder leave row with no punches — remove cleanly
      await tx.attendance.delete({ where: { id: att.id } });
    } else {
      const restoredStatus = att.isLate ? "LATE" : "PRESENT";
      await tx.attendance.update({
        where: { id: att.id },
        data: {
          leaveApplicationId: null,
          status: restoredStatus,
          lastModifiedByUserId: actorUserId,
        },
      });
    }
  }
}

async function assertNoOverlappingLeaves(params: {
  employeeId: string;
  leaveDates: string[];
  isHalfDay: boolean;
  halfDaySession?: "FIRST_HALF" | "SECOND_HALF" | null;
}) {
  if (params.leaveDates.length === 0) return;

  const existing = await prisma.leaveApplication.findMany({
    where: {
      employeeId: params.employeeId,
      status: { in: ["PENDING", "APPROVED"] },
      leaveDates: { hasSome: params.leaveDates },
    },
    select: {
      id: true,
      startDate: true,
      endDate: true,
      isHalfDay: true,
      halfDaySession: true,
      status: true,
    },
  });

  for (const ex of existing) {
    if (!params.isHalfDay || !ex.isHalfDay) {
      throw new ConflictError(
        `You already have a ${ex.status.toLowerCase()} leave overlapping ${ex.startDate.toISOString().slice(0, 10)} – ${ex.endDate.toISOString().slice(0, 10)}.`
      );
    }
    if (
      params.halfDaySession &&
      ex.halfDaySession &&
      params.halfDaySession === ex.halfDaySession
    ) {
      throw new ConflictError(
        `You already have a ${ex.halfDaySession.replace("_", " ").toLowerCase()} half-day leave on this date.`
      );
    }
  }
}

// =============================================================================
// LEAVE DURATION & ELIGIBILITY PREVIEW
// =============================================================================

export async function previewLeaveForActor(
  actor: AuthenticatedUser,
  rawInput: unknown
) {
  assertPermission(actor.role, PERMISSIONS.LEAVE_SELF);
  if (!actor.employeeId) {
    throw new BadRequestError("Linked employee profile is required.");
  }

  const input = leavePreviewSchema.parse(rawInput);
  const startDate = normalizeUtcDateOnly(input.startDate);
  const endDate = normalizeUtcDateOnly(input.endDate);
  if (endDate < startDate) {
    throw new BadRequestError("Start date cannot be after end date.");
  }

  const company = await getPrimaryCompany();
  if (!company) throw new BadRequestError("Company record not found");

  const leaveType = await prisma.leaveType.findUnique({
    where: { id: input.leaveTypeId },
  });
  if (!leaveType || !leaveType.isActive) {
    throw new BadRequestError("Selected leave type is unavailable.");
  }

  const ctx = await resolveEmployeeCalculationContext(
    actor.employeeId,
    company.id,
    startDate,
    endDate
  );

  const excludeWeeklyOffs = ctx.policy?.excludeWeeklyOffs ?? true;
  const excludeHolidays = ctx.policy?.excludeHolidays ?? true;

  const duration = calculateLeaveDuration({
    startDateStr: startDate.toISOString().slice(0, 10),
    endDateStr: endDate.toISOString().slice(0, 10),
    isHalfDay: input.isHalfDay,
    weeklyOffDays: ctx.weeklyOffDays,
    holidayDateStrings: ctx.holidayDateStrings,
    excludeWeeklyOffs,
    excludeHolidays,
  });

  const year = startDate.getUTCFullYear();
  const rule = ctx.policy?.rules.find((r) => r.leaveTypeId === leaveType.id);
  const initialAlloc = rule
    ? Number(rule.annualAllocation)
    : Number(leaveType.maxAnnualAllocation);

  const balance = await prisma.$transaction((tx) =>
    ensureLeaveBalanceInTx(tx, {
      companyId: company.id,
      employeeId: actor.employeeId!,
      leaveTypeId: leaveType.id,
      year,
      initialAnnualAllocation: initialAlloc,
      actorUserId: actor.id,
    })
  );

  const availableBalance = Number(balance.availableDays);
  const remainingBalance = roundLeaveDays(availableBalance - duration.totalDays);

  const warnings: string[] = [];
  if (duration.totalDays === 0) {
    warnings.push("Selected range falls entirely on non-working days/holidays.");
  }
  if (input.isHalfDay && !leaveType.halfDayAllowed) {
    warnings.push(`${leaveType.name} does not permit half-day applications.`);
  }
  if (
    !leaveType.negativeBalanceAllowed &&
    remainingBalance < 0
  ) {
    warnings.push(
      `Insufficient ${leaveType.code} balance (available: ${availableBalance}, requested: ${duration.totalDays}).`
    );
  }
  if (
    leaveType.maxConsecutiveDays &&
    duration.totalDays > leaveType.maxConsecutiveDays
  ) {
    warnings.push(
      `Exceeds max consecutive days limit (${leaveType.maxConsecutiveDays} days) for ${leaveType.name}.`
    );
  }

  return {
    leaveType: {
      id: leaveType.id,
      name: leaveType.name,
      code: leaveType.code,
      requiresDocument: leaveType.requiresDocument,
      halfDayAllowed: leaveType.halfDayAllowed,
      negativeBalanceAllowed: leaveType.negativeBalanceAllowed,
      minNoticeDays: leaveType.minNoticeDays,
      maxConsecutiveDays: leaveType.maxConsecutiveDays,
    },
    policy: ctx.policy
      ? {
          id: ctx.policy.id,
          name: ctx.policy.name,
          requireEmergencyContact: ctx.policy.requireEmergencyContact,
          excludeWeeklyOffs,
          excludeHolidays,
        }
      : null,
    ...duration,
    availableBalance,
    remainingBalance,
    warnings,
  };
}

// =============================================================================
// APPLY FOR LEAVE
// =============================================================================

export async function applyForLeaveActor(
  actor: AuthenticatedUser,
  rawInput: unknown,
  attachment?: { name: string; type: string; buffer: Buffer } | null,
  meta: RequestMetadata = {}
) {
  assertPermission(actor.role, PERMISSIONS.LEAVE_SELF);
  if (!actor.employeeId) {
    throw new BadRequestError("Linked employee profile required.");
  }

  const input = applyLeaveSchema.parse(rawInput);
  const startDate = normalizeUtcDateOnly(input.startDate);
  const endDate = normalizeUtcDateOnly(input.endDate);
  if (endDate < startDate) {
    throw new BadRequestError("Start date cannot be after end date.");
  }
  if (input.isHalfDay && startDate.getTime() !== endDate.getTime()) {
    throw new BadRequestError("Half-day leave must start and end on the same day.");
  }

  const company = await getPrimaryCompany();
  if (!company) throw new BadRequestError("Company record not found");

  const leaveType = await prisma.leaveType.findUnique({
    where: { id: input.leaveTypeId },
  });
  if (!leaveType || !leaveType.isActive) {
    throw new BadRequestError("Selected leave type is invalid or inactive.");
  }

  if (input.isHalfDay && !leaveType.halfDayAllowed) {
    throw new BadRequestError(`${leaveType.name} does not allow half-day leave.`);
  }

  const ctx = await resolveEmployeeCalculationContext(
    actor.employeeId,
    company.id,
    startDate,
    endDate
  );
  const emp = ctx.employee;

  // Eligibility checks
  if (
    leaveType.applicableEmploymentTypes.length > 0 &&
    !leaveType.applicableEmploymentTypes.includes(emp.employmentType)
  ) {
    throw new BadRequestError(
      `${leaveType.name} is not applicable to ${emp.employmentType} employment type.`
    );
  }
  if (
    leaveType.applicableDepartmentIds.length > 0 &&
    (!emp.departmentId || !leaveType.applicableDepartmentIds.includes(emp.departmentId))
  ) {
    throw new BadRequestError(
      `${leaveType.name} is restricted to specific departments.`
    );
  }
  if (
    leaveType.applicableGenders.length > 0 &&
    (!emp.gender || !leaveType.applicableGenders.includes(emp.gender))
  ) {
    throw new BadRequestError(
      `${leaveType.name} eligibility criteria are not met.`
    );
  }

  const rule = ctx.policy?.rules.find((r) => r.leaveTypeId === leaveType.id);

  // Probation & joining eligibility checks
  const today = normalizeUtcDateOnly(new Date());
  const daysSinceJoining = Math.floor(
    (today.getTime() - emp.joiningDate.getTime()) / 86_400_000
  );
  if (ctx.policy && daysSinceJoining < ctx.policy.joiningDateEligibilityDays) {
    throw new BadRequestError(
      `Leave eligibility begins ${ctx.policy.joiningDateEligibilityDays} day(s) after joining.`
    );
  }
  if (
    (ctx.policy?.probationRestricted || rule?.probationAllowed === false) &&
    emp.employmentStatus === "PROBATION"
  ) {
    throw new BadRequestError(
      `${leaveType.name} is not available during probation under the active leave policy.`
    );
  }

  // Past-date & notice-period validation
  const diffFromTodayDays = Math.floor(
    (startDate.getTime() - today.getTime()) / 86_400_000
  );
  if (diffFromTodayDays < 0) {
    const allowPast = ctx.policy?.allowPastDateLeave ?? false;
    const maxPast = ctx.policy?.maxPastDateDays ?? 0;
    if (!allowPast || Math.abs(diffFromTodayDays) > maxPast) {
      throw new BadRequestError(
        allowPast
          ? `Past-date leave cannot exceed ${maxPast} day(s) back.`
          : "Past-date leave applications are disabled by company policy."
      );
    }
  } else if (diffFromTodayDays < leaveType.minNoticeDays && !input.saveAsDraft) {
    throw new BadRequestError(
      `${leaveType.name} requires at least ${leaveType.minNoticeDays} day(s) advance notice.`
    );
  }

  if (ctx.policy?.requireEmergencyContact && !input.emergencyContact?.trim()) {
    throw new BadRequestError(
      "Emergency contact is required by your active leave policy."
    );
  }

  if (leaveType.requiresDocument && !attachment && !input.saveAsDraft) {
    throw new BadRequestError(
      `Supporting document upload is required for ${leaveType.name}.`
    );
  }

  const excludeWeeklyOffs = ctx.policy?.excludeWeeklyOffs ?? true;
  const excludeHolidays = ctx.policy?.excludeHolidays ?? true;

  const duration = calculateLeaveDuration({
    startDateStr: startDate.toISOString().slice(0, 10),
    endDateStr: endDate.toISOString().slice(0, 10),
    isHalfDay: input.isHalfDay,
    weeklyOffDays: ctx.weeklyOffDays,
    holidayDateStrings: ctx.holidayDateStrings,
    excludeWeeklyOffs,
    excludeHolidays,
  });

  if (duration.totalDays <= 0) {
    throw new BadRequestError(
      "Leave application spans 0 working days after excluding weekly offs and holidays."
    );
  }

  if (
    leaveType.maxConsecutiveDays &&
    duration.totalDays > leaveType.maxConsecutiveDays
  ) {
    throw new BadRequestError(
      `${leaveType.name} allows a maximum of ${leaveType.maxConsecutiveDays} consecutive working day(s).`
    );
  }

  await assertNoOverlappingLeaves({
    employeeId: actor.employeeId,
    leaveDates: duration.leaveDates,
    isHalfDay: input.isHalfDay,
    halfDaySession: input.halfDaySession,
  });

  let attachmentStorageKey: string | null = null;
  let attachmentName: string | null = null;
  if (attachment) {
    if (!LEAVE_ATTACHMENT_MIME_TYPES.has(attachment.type)) {
      throw new BadRequestError(
        "Attachment must be PDF, PNG, JPEG, or WebP."
      );
    }
    if (attachment.buffer.byteLength > 5 * 1024 * 1024) {
      throw new BadRequestError("Attachment must be 5 MB or smaller.");
    }
    const stored = await getPrivateStorage().put({
      namespace: "leave-attachments",
      originalName: attachment.name,
      mimeType: attachment.type,
      content: attachment.buffer,
    });
    attachmentStorageKey = stored.storageKey;
    attachmentName = stored.originalName;
  }

  const primaryManager = emp.managers[0]?.manager ?? null;
  const assignedApproverEmployeeId = primaryManager?.id ?? null;

  const requiresApproval =
    rule?.requiresApproval ?? ctx.policy?.requiresApproval ?? true;
  const reservePendingBalance = ctx.policy?.reservePendingBalance ?? true;
  const initialStatus = input.saveAsDraft
    ? "DRAFT"
    : requiresApproval
      ? "PENDING"
      : "APPROVED";

  const year = startDate.getUTCFullYear();
  const initialAlloc = rule
    ? Number(rule.annualAllocation)
    : Number(leaveType.maxAnnualAllocation);

  const created = await prisma.$transaction(async (tx) => {
    const balance = await ensureLeaveBalanceInTx(tx, {
      companyId: company.id,
      employeeId: emp.id,
      leaveTypeId: leaveType.id,
      year,
      initialAnnualAllocation: initialAlloc,
      actorUserId: actor.id,
    });

    if (
      !input.saveAsDraft &&
      !leaveType.negativeBalanceAllowed &&
      Number(balance.availableDays) < duration.totalDays
    ) {
      throw new BadRequestError(
        `Insufficient ${leaveType.name} balance (available: ${Number(balance.availableDays)}, required: ${duration.totalDays}).`
      );
    }

    const app = await tx.leaveApplication.create({
      data: {
        companyId: company.id,
        employeeId: emp.id,
        leaveTypeId: leaveType.id,
        policyId: ctx.policy?.id ?? null,
        year,
        startDate,
        endDate,
        isHalfDay: input.isHalfDay,
        halfDaySession: input.isHalfDay ? input.halfDaySession ?? null : null,
        totalDays: duration.totalDays,
        excludedWeeklyOffDays: duration.excludedWeeklyOffDays,
        excludedHolidayDays: duration.excludedHolidayDays,
        leaveDates: duration.leaveDates,
        reason: input.reason,
        emergencyContact: input.emergencyContact ?? null,
        attachmentStorageKey,
        attachmentName,
        status: initialStatus,
        assignedApproverEmployeeId,
        ...(initialStatus === "APPROVED"
          ? {
              reviewedByUserId: actor.id,
              reviewedAt: new Date(),
              reviewComment: "Auto-approved per active leave policy",
            }
          : {}),
      },
    });

    if (initialStatus === "PENDING" && reservePendingBalance) {
      await recordBalanceLedgerChangeInTx(tx, {
        balanceId: balance.id,
        companyId: company.id,
        employeeId: emp.id,
        leaveTypeId: leaveType.id,
        leaveApplicationId: app.id,
        year,
        transactionType: "PENDING_RESERVE",
        deltaDays: -duration.totalDays,
        updateFields: { pendingDelta: duration.totalDays },
        referenceKey: `reserve:${app.id}`,
        reason: `Reserved balance for pending ${leaveType.code} application`,
        actorUserId: actor.id,
      });
    } else if (initialStatus === "APPROVED") {
      await recordBalanceLedgerChangeInTx(tx, {
        balanceId: balance.id,
        companyId: company.id,
        employeeId: emp.id,
        leaveTypeId: leaveType.id,
        leaveApplicationId: app.id,
        year,
        transactionType: "APPROVED_DEDUCTION",
        deltaDays: -duration.totalDays,
        updateFields: { usedDelta: duration.totalDays },
        referenceKey: `deduct:${app.id}`,
        reason: `Auto-approved ${leaveType.code} leave deduction`,
        actorUserId: actor.id,
      });

      await applyAttendanceLeaveIntegrationInTx(
        tx,
        {
          id: app.id,
          companyId: company.id,
          employeeId: emp.id,
          isHalfDay: app.isHalfDay,
          leaveDates: app.leaveDates,
          leaveTypeName: leaveType.name,
        },
        actor.id
      );
    }

    await tx.leaveApproval.create({
      data: {
        leaveApplicationId: app.id,
        actorUserId: actor.id,
        actorRole: actor.role,
        action: initialStatus === "APPROVED" ? "APPROVED" : "SUBMITTED",
        comment:
          initialStatus === "DRAFT"
            ? "Saved as draft"
            : initialStatus === "APPROVED"
              ? "Auto-approved per policy"
              : "Submitted for manager review",
      },
    });

    return tx.leaveApplication.findUniqueOrThrow({
      where: { id: app.id },
      include: LEAVE_APPLICATION_INCLUDE,
    });
  });

  await Promise.all([
    recordAuditLog({
      actorUserId: actor.id,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: "LEAVE_APPLY",
      entityType: "LeaveApplication",
      entityId: created.id,
      summary: `Applied for ${duration.totalDays}d ${leaveType.code} (${startDate.toISOString().slice(0, 10)} – ${endDate.toISOString().slice(0, 10)})`,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    }),
    ...(initialStatus === "PENDING"
      ? [
          notifyAssignedManagersAndAdmins({
            employeeId: emp.id,
            type: "LEAVE_SUBMITTED",
            title: "Leave Approval Required",
            message: `${emp.firstName} ${emp.lastName} applied for ${duration.totalDays} day(s) of ${leaveType.name} (${startDate.toISOString().slice(0, 10)} – ${endDate.toISOString().slice(0, 10)}).`,
            linkUrl: "/leaves/approvals",
          }),
        ]
      : []),
  ]);

  return created;
}

// =============================================================================
// LISTING, DETAILS & ROLE ISOLATION
// =============================================================================

export async function listLeaveApplicationsForActor(
  actor: AuthenticatedUser,
  scope: "self" | "team" | "all",
  rawQuery: Record<string, unknown>
) {
  const query = leaveListQuerySchema.parse(rawQuery);
  const pagination = normalizePagination(query.page, query.pageSize);
  const sortField = resolveAllowedSortField(
    query.sortBy,
    ["startDate", "appliedAt", "totalDays", "status"] as const,
    "appliedAt"
  );
  const sortOrder = resolveSortOrder(query.sortOrder, "desc");

  let scopedEmployeeFilter: Prisma.LeaveApplicationWhereInput = {};

  if (scope === "self" || actor.role === "EMPLOYEE") {
    assertPermission(actor.role, PERMISSIONS.LEAVE_SELF);
    if (!actor.employeeId) {
      return {
        items: [],
        pagination: buildPaginationMeta(pagination.page, pagination.pageSize, 0),
      };
    }
    if (query.employeeId && query.employeeId !== actor.employeeId) {
      throw new ForbiddenError("Employees can only view their own leave applications.");
    }
    scopedEmployeeFilter = { employeeId: actor.employeeId };
  } else if (scope === "team" || actor.role === "MANAGER") {
    assertPermission(actor.role, PERMISSIONS.LEAVE_READ_TEAM);
    const subIds = actor.employeeId
      ? await listActiveSubordinateIds(actor.employeeId)
      : [];
    if (query.employeeId && !subIds.includes(query.employeeId) && query.employeeId !== actor.employeeId) {
      throw new ForbiddenError("Cannot view leave applications for unassigned employees.");
    }
    scopedEmployeeFilter = query.employeeId
      ? { employeeId: query.employeeId }
      : { employeeId: { in: subIds } };
  } else {
    assertPermission(actor.role, PERMISSIONS.LEAVE_READ_ALL);
    if (query.employeeId) {
      scopedEmployeeFilter = { employeeId: query.employeeId };
    }
  }

  let managerEmployeeIds: string[] | undefined;
  if (query.managerId && isFullAccessRole(actor.role)) {
    managerEmployeeIds = await listActiveSubordinateIds(query.managerId);
  }

  const search = normalizeSearchTerm(query.search);
  const empSearch = buildCaseInsensitiveSearchFilter(search, [
    "firstName",
    "lastName",
    "employeeCode",
  ]);

  const dateFilter: Prisma.LeaveApplicationWhereInput = {};
  if (query.startDate && !Number.isNaN(Date.parse(query.startDate))) {
    dateFilter.endDate = { gte: normalizeUtcDateOnly(query.startDate) };
  }
  if (query.endDate && !Number.isNaN(Date.parse(query.endDate))) {
    dateFilter.startDate = { lte: normalizeUtcDateOnly(query.endDate) };
  }

  const where: Prisma.LeaveApplicationWhereInput = {
    ...scopedEmployeeFilter,
    ...(managerEmployeeIds ? { employeeId: { in: managerEmployeeIds } } : {}),
    ...(query.leaveTypeId ? { leaveTypeId: query.leaveTypeId } : {}),
    ...(query.status ? { status: query.status } : {}),
    ...dateFilter,
    ...(query.departmentId || empSearch
      ? {
          employee: {
            ...(query.departmentId ? { departmentId: query.departmentId } : {}),
            ...(empSearch ?? {}),
          },
        }
      : {}),
  };

  const [items, total] = await Promise.all([
    prisma.leaveApplication.findMany({
      where,
      orderBy: { [sortField]: sortOrder },
      skip: pagination.skip,
      take: pagination.take,
      include: LEAVE_APPLICATION_INCLUDE,
    }),
    prisma.leaveApplication.count({ where }),
  ]);

  return {
    items,
    pagination: buildPaginationMeta(pagination.page, pagination.pageSize, total),
  };
}

export async function getLeaveApplicationDetailForActor(
  actor: AuthenticatedUser,
  id: string
) {
  assertPermission(actor.role, PERMISSIONS.LEAVE_SELF);
  const app = await prisma.leaveApplication.findUnique({
    where: { id },
    include: LEAVE_APPLICATION_INCLUDE,
  });
  if (!app) throw new NotFoundError("Leave application not found");

  if (actor.role === "EMPLOYEE" && app.employeeId !== actor.employeeId) {
    throw new ForbiddenError("Employees can only view their own leave details.");
  }
  if (actor.role === "MANAGER" && app.employeeId !== actor.employeeId) {
    const allowed = actor.employeeId
      ? (await isEmployeeAssignedToManager(app.employeeId, actor.employeeId)) ||
        app.assignedApproverEmployeeId === actor.employeeId
      : false;
    if (!allowed) {
      throw new ForbiddenError("Cannot view unassigned employee leave details.");
    }
  }

  // Also include overlapping team leaves if Manager/Admin
  const overlappingTeamLeaves =
    actor.role === "EMPLOYEE"
      ? []
      : await prisma.leaveApplication.findMany({
          where: {
            id: { not: app.id },
            status: { in: ["APPROVED", "PENDING"] },
            employee: {
              departmentId: app.employee.departmentId ?? undefined,
            },
            startDate: { lte: app.endDate },
            endDate: { gte: app.startDate },
          },
          select: {
            id: true,
            startDate: true,
            endDate: true,
            status: true,
            employee: {
              select: { id: true, employeeCode: true, firstName: true, lastName: true },
            },
            leaveType: { select: { name: true, code: true } },
          },
          take: 10,
        });

  return { application: app, overlappingTeamLeaves };
}

// =============================================================================
// APPROVAL WORKFLOW (APPROVE, REJECT, REASSIGN APPROVER, WITHDRAW)
// =============================================================================

async function assertCanReviewApplication(
  actor: AuthenticatedUser,
  app: {
    employeeId: string;
    assignedApproverEmployeeId: string | null;
    companyId: string;
    policyId: string | null;
  },
  isOverride = false
) {
  if (actor.role === "EMPLOYEE") {
    throw new ForbiddenError("Employees cannot approve or reject leave requests.");
  }

  if (actor.employeeId && app.employeeId === actor.employeeId) {
    if (actor.role === "MANAGER" && !isOverride) {
      const policy = app.policyId
        ? await prisma.leavePolicy.findUnique({ where: { id: app.policyId } })
        : null;
      if (!policy?.allowManagerSelfApproval) {
        throw new ForbiddenError(
          "Managers cannot approve or reject their own leave request."
        );
      }
    } else if (!isFullAccessRole(actor.role)) {
      throw new ForbiddenError("Cannot review your own leave request.");
    }
  }

  if (actor.role === "MANAGER") {
    assertPermission(actor.role, PERMISSIONS.LEAVE_APPROVE);
    const assigned = actor.employeeId
      ? (await isEmployeeAssignedToManager(app.employeeId, actor.employeeId)) ||
        app.assignedApproverEmployeeId === actor.employeeId
      : false;
    if (!assigned) {
      throw new ForbiddenError(
        "You can only review leave requests for your assigned team members."
      );
    }
  } else {
    assertPermission(
      actor.role,
      isOverride ? PERMISSIONS.LEAVE_MANAGE : PERMISSIONS.LEAVE_APPROVE
    );
  }
}

export async function approveLeaveApplication(
  actor: AuthenticatedUser,
  id: string,
  rawInput: unknown,
  meta: RequestMetadata = {}
) {
  const input = leaveReviewSchema.parse(rawInput);

  const existing = await prisma.leaveApplication.findUnique({
    where: { id },
    include: LEAVE_APPLICATION_INCLUDE,
  });
  if (!existing) throw new NotFoundError("Leave application not found");

  await assertCanReviewApplication(actor, existing, input.isOverride);

  if (existing.status !== "PENDING" && !(isFullAccessRole(actor.role) && input.isOverride)) {
    throw new ConflictError(
      `Only pending leave requests can be approved (current status: ${existing.status}).`
    );
  }

  if (isFullAccessRole(actor.role) && input.isOverride && (!input.comment || input.comment.trim().length < 5)) {
    throw new BadRequestError("Admin override requires an explanation comment (min 5 chars).");
  }

  const days = Number(existing.totalDays);

  const updated = await prisma.$transaction(async (tx) => {
    const balance = await ensureLeaveBalanceInTx(tx, {
      companyId: existing.companyId,
      employeeId: existing.employeeId,
      leaveTypeId: existing.leaveTypeId,
      year: existing.year,
      initialAnnualAllocation: 0,
      actorUserId: actor.id,
    });

    // Check if there was an active PENDING_RESERVE transaction not yet released
    const hasReserve = await tx.leaveBalanceTransaction.findUnique({
      where: { referenceKey: `reserve:${existing.id}` },
      select: { id: true },
    });
    const hasRelease = await tx.leaveBalanceTransaction.findUnique({
      where: { referenceKey: `release:${existing.id}` },
      select: { id: true },
    });

    if (hasReserve && !hasRelease) {
      await recordBalanceLedgerChangeInTx(tx, {
        balanceId: balance.id,
        companyId: existing.companyId,
        employeeId: existing.employeeId,
        leaveTypeId: existing.leaveTypeId,
        leaveApplicationId: existing.id,
        year: existing.year,
        transactionType: "PENDING_RELEASE",
        deltaDays: days,
        updateFields: { pendingDelta: -days },
        referenceKey: `release:${existing.id}`,
        reason: `Released pending reservation upon approval`,
        actorUserId: actor.id,
      });
    }

    await recordBalanceLedgerChangeInTx(tx, {
      balanceId: balance.id,
      companyId: existing.companyId,
      employeeId: existing.employeeId,
      leaveTypeId: existing.leaveTypeId,
      leaveApplicationId: existing.id,
      year: existing.year,
      transactionType: "APPROVED_DEDUCTION",
      deltaDays: -days,
      updateFields: { usedDelta: days },
      referenceKey: `deduct:${existing.id}`,
      reason: `Approved ${existing.leaveType.code} leave deduction (${days}d)`,
      actorUserId: actor.id,
    });

    await tx.leaveApplication.update({
      where: { id: existing.id },
      data: {
        status: "APPROVED",
        reviewedByUserId: actor.id,
        reviewedAt: new Date(),
        reviewComment: input.comment ?? null,
      },
    });

    await tx.leaveApproval.create({
      data: {
        leaveApplicationId: existing.id,
        actorUserId: actor.id,
        actorRole: actor.role,
        action: input.isOverride ? "OVERRIDDEN" : "APPROVED",
        comment: input.comment ?? null,
        isOverride: input.isOverride,
      },
    });

    await applyAttendanceLeaveIntegrationInTx(
      tx,
      {
        id: existing.id,
        companyId: existing.companyId,
        employeeId: existing.employeeId,
        isHalfDay: existing.isHalfDay,
        leaveDates: existing.leaveDates,
        leaveTypeName: existing.leaveType.name,
      },
      actor.id
    );

    return tx.leaveApplication.findUniqueOrThrow({
      where: { id: existing.id },
      include: LEAVE_APPLICATION_INCLUDE,
    });
  });

  await Promise.all([
    recordAuditLog({
      actorUserId: actor.id,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: "LEAVE_APPROVE",
      entityType: "LeaveApplication",
      entityId: existing.id,
      summary: `${input.isOverride ? "Override-approved" : "Approved"} ${days}d ${existing.leaveType.code} for ${existing.employee.employeeCode}`,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    }),
    sendNotification({
      userId: existing.employee.userId,
      type: "LEAVE_APPROVED",
      title: "Leave Request Approved",
      message: `Your ${existing.leaveType.name} request (${existing.startDate.toISOString().slice(0, 10)} – ${existing.endDate.toISOString().slice(0, 10)}) has been approved.`,
      linkUrl: "/leaves/history",
    }),
  ]);

  return updated;
}

export async function rejectLeaveApplication(
  actor: AuthenticatedUser,
  id: string,
  rawInput: unknown,
  meta: RequestMetadata = {}
) {
  const input = leaveReviewSchema.parse(rawInput);

  const existing = await prisma.leaveApplication.findUnique({
    where: { id },
    include: LEAVE_APPLICATION_INCLUDE,
  });
  if (!existing) throw new NotFoundError("Leave application not found");

  await assertCanReviewApplication(actor, existing, input.isOverride);

  if (existing.status !== "PENDING" && !(isFullAccessRole(actor.role) && input.isOverride)) {
    throw new ConflictError(
      `Only pending leave requests can be rejected (current status: ${existing.status}).`
    );
  }

  const days = Number(existing.totalDays);

  const updated = await prisma.$transaction(async (tx) => {
    const hasReserve = await tx.leaveBalanceTransaction.findUnique({
      where: { referenceKey: `reserve:${existing.id}` },
      select: { id: true },
    });
    const hasRelease = await tx.leaveBalanceTransaction.findUnique({
      where: { referenceKey: `release:${existing.id}` },
      select: { id: true },
    });

    if (hasReserve && !hasRelease) {
      const balance = await ensureLeaveBalanceInTx(tx, {
        companyId: existing.companyId,
        employeeId: existing.employeeId,
        leaveTypeId: existing.leaveTypeId,
        year: existing.year,
        actorUserId: actor.id,
      });

      await recordBalanceLedgerChangeInTx(tx, {
        balanceId: balance.id,
        companyId: existing.companyId,
        employeeId: existing.employeeId,
        leaveTypeId: existing.leaveTypeId,
        leaveApplicationId: existing.id,
        year: existing.year,
        transactionType: "PENDING_RELEASE",
        deltaDays: days,
        updateFields: { pendingDelta: -days },
        referenceKey: `release:${existing.id}`,
        reason: `Released pending reservation upon rejection`,
        actorUserId: actor.id,
      });
    }

    await tx.leaveApplication.update({
      where: { id: existing.id },
      data: {
        status: "REJECTED",
        reviewedByUserId: actor.id,
        reviewedAt: new Date(),
        reviewComment: input.comment ?? null,
      },
    });

    await tx.leaveApproval.create({
      data: {
        leaveApplicationId: existing.id,
        actorUserId: actor.id,
        actorRole: actor.role,
        action: input.isOverride ? "OVERRIDDEN" : "REJECTED",
        comment: input.comment ?? null,
        isOverride: input.isOverride,
      },
    });

    return tx.leaveApplication.findUniqueOrThrow({
      where: { id: existing.id },
      include: LEAVE_APPLICATION_INCLUDE,
    });
  });

  await Promise.all([
    recordAuditLog({
      actorUserId: actor.id,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: "LEAVE_REJECT",
      entityType: "LeaveApplication",
      entityId: existing.id,
      summary: `Rejected ${days}d ${existing.leaveType.code} for ${existing.employee.employeeCode}`,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    }),
    sendNotification({
      userId: existing.employee.userId,
      type: "LEAVE_REJECTED",
      title: "Leave Request Rejected",
      message: `Your ${existing.leaveType.name} request (${existing.startDate.toISOString().slice(0, 10)}) was rejected.${input.comment ? ` Note: ${input.comment}` : ""}`,
      linkUrl: "/leaves/history",
    }),
  ]);

  return updated;
}

export async function reassignLeaveApprover(
  actor: AuthenticatedUser,
  id: string,
  rawInput: unknown,
  meta: RequestMetadata = {}
) {
  assertPermission(actor.role, PERMISSIONS.LEAVE_MANAGE);
  const input = reassignApproverSchema.parse(rawInput);

  const [existing, targetApprover] = await Promise.all([
    prisma.leaveApplication.findUnique({ where: { id } }),
    prisma.employee.findUnique({
      where: { id: input.approverEmployeeId },
      select: { id: true, userId: true, firstName: true, lastName: true, employeeCode: true },
    }),
  ]);
  if (!existing) throw new NotFoundError("Leave application not found");
  if (!targetApprover) throw new NotFoundError("Target approver not found");
  if (targetApprover.id === existing.employeeId) {
    throw new BadRequestError("Cannot assign the applicant as their own approver.");
  }

  const updated = await prisma.$transaction(async (tx) => {
    await tx.leaveApplication.update({
      where: { id: existing.id },
      data: { assignedApproverEmployeeId: targetApprover.id },
    });

    await tx.leaveApproval.create({
      data: {
        leaveApplicationId: existing.id,
        actorUserId: actor.id,
        actorRole: actor.role,
        action: "APPROVER_REASSIGNED",
        comment: `Reassigned approver to ${targetApprover.firstName} ${targetApprover.lastName}${input.comment ? `: ${input.comment}` : ""}`,
      },
    });

    return tx.leaveApplication.findUniqueOrThrow({
      where: { id: existing.id },
      include: LEAVE_APPLICATION_INCLUDE,
    });
  });

  await Promise.all([
    recordAuditLog({
      actorUserId: actor.id,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: "UPDATE",
      entityType: "LeaveApplication",
      entityId: existing.id,
      summary: `Reassigned leave approver to ${targetApprover.employeeCode}`,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    }),
    sendNotification({
      userId: targetApprover.userId,
      type: "LEAVE_SUBMITTED",
      title: "Leave Approval Assigned",
      message: `A leave application was assigned to you for review.`,
      linkUrl: "/leaves/approvals",
    }),
  ]);

  return updated;
}

// =============================================================================
// WITHDRAWAL & APPROVED LEAVE CANCELLATION WORKFLOW
// =============================================================================

export async function withdrawLeaveApplication(
  actor: AuthenticatedUser,
  id: string,
  meta: RequestMetadata = {}
) {
  assertPermission(actor.role, PERMISSIONS.LEAVE_SELF);
  const existing = await prisma.leaveApplication.findUnique({
    where: { id },
    include: LEAVE_APPLICATION_INCLUDE,
  });
  if (!existing) throw new NotFoundError("Leave application not found");
  if (existing.employeeId !== actor.employeeId) {
    throw new ForbiddenError("You can only withdraw your own leave applications.");
  }
  if (existing.status !== "PENDING" && existing.status !== "DRAFT") {
    throw new ConflictError(
      `Only draft or pending applications can be withdrawn (status: ${existing.status}).`
    );
  }

  const days = Number(existing.totalDays);

  const updated = await prisma.$transaction(async (tx) => {
    const hasReserve = await tx.leaveBalanceTransaction.findUnique({
      where: { referenceKey: `reserve:${existing.id}` },
      select: { id: true },
    });
    const hasRelease = await tx.leaveBalanceTransaction.findUnique({
      where: { referenceKey: `release:${existing.id}` },
      select: { id: true },
    });

    if (hasReserve && !hasRelease) {
      const balance = await ensureLeaveBalanceInTx(tx, {
        companyId: existing.companyId,
        employeeId: existing.employeeId,
        leaveTypeId: existing.leaveTypeId,
        year: existing.year,
        actorUserId: actor.id,
      });

      await recordBalanceLedgerChangeInTx(tx, {
        balanceId: balance.id,
        companyId: existing.companyId,
        employeeId: existing.employeeId,
        leaveTypeId: existing.leaveTypeId,
        leaveApplicationId: existing.id,
        year: existing.year,
        transactionType: "PENDING_RELEASE",
        deltaDays: days,
        updateFields: { pendingDelta: -days },
        referenceKey: `release:${existing.id}`,
        reason: `Released pending reservation upon applicant withdrawal`,
        actorUserId: actor.id,
      });
    }

    await tx.leaveApplication.update({
      where: { id: existing.id },
      data: { status: "WITHDRAWN", withdrawnAt: new Date() },
    });

    await tx.leaveApproval.create({
      data: {
        leaveApplicationId: existing.id,
        actorUserId: actor.id,
        actorRole: actor.role,
        action: "WITHDRAWN",
        comment: "Withdrawn by applicant",
      },
    });

    return tx.leaveApplication.findUniqueOrThrow({
      where: { id: existing.id },
      include: LEAVE_APPLICATION_INCLUDE,
    });
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "LEAVE_WITHDRAW",
    entityType: "LeaveApplication",
    entityId: existing.id,
    summary: `Withdrew ${days}d ${existing.leaveType.code} application`,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });

  return updated;
}

async function finalizeApprovedCancellationInTx(
  tx: Prisma.TransactionClient,
  existing: {
    id: string;
    companyId: string;
    employeeId: string;
    leaveTypeId: string;
    year: number;
    totalDays: Prisma.Decimal | number;
    leaveDates: string[];
    leaveType: { code: string };
  },
  actor: AuthenticatedUser,
  comment?: string | null
) {
  const days = Number(existing.totalDays);

  const balance = await ensureLeaveBalanceInTx(tx, {
    companyId: existing.companyId,
    employeeId: existing.employeeId,
    leaveTypeId: existing.leaveTypeId,
    year: existing.year,
    actorUserId: actor.id,
  });

  await recordBalanceLedgerChangeInTx(tx, {
    balanceId: balance.id,
    companyId: existing.companyId,
    employeeId: existing.employeeId,
    leaveTypeId: existing.leaveTypeId,
    leaveApplicationId: existing.id,
    year: existing.year,
    transactionType: "CANCELLATION_RESTORE",
    deltaDays: days,
    updateFields: { usedDelta: -days },
    referenceKey: `restore:${existing.id}`,
    reason: `Restored balance after cancellation of approved ${existing.leaveType.code} leave`,
    actorUserId: actor.id,
  });

  await tx.leaveApplication.update({
    where: { id: existing.id },
    data: { status: "CANCELLED", cancelledAt: new Date() },
  });

  await restoreAttendanceAfterLeaveCancellationInTx(
    tx,
    {
      id: existing.id,
      employeeId: existing.employeeId,
      leaveDates: existing.leaveDates,
    },
    actor.id
  );

  await tx.leaveApproval.create({
    data: {
      leaveApplicationId: existing.id,
      actorUserId: actor.id,
      actorRole: actor.role,
      action: "CANCEL_APPROVED",
      comment: comment ?? "Leave cancellation finalized",
    },
  });
}

export async function requestLeaveCancellation(
  actor: AuthenticatedUser,
  id: string,
  rawInput: unknown,
  meta: RequestMetadata = {}
) {
  assertPermission(actor.role, PERMISSIONS.LEAVE_SELF);
  const input = cancelLeaveSchema.parse(rawInput);

  const existing = await prisma.leaveApplication.findUnique({
    where: { id },
    include: LEAVE_APPLICATION_INCLUDE,
  });
  if (!existing) throw new NotFoundError("Leave application not found");
  if (existing.employeeId !== actor.employeeId && !isFullAccessRole(actor.role)) {
    throw new ForbiddenError("You can only cancel your own approved leave.");
  }
  if (existing.status !== "APPROVED") {
    throw new ConflictError("Only approved leaves can be cancelled.");
  }

  const today = normalizeUtcDateOnly(new Date());
  if (existing.endDate < today && !isFullAccessRole(actor.role)) {
    throw new BadRequestError(
      "Already-completed past leave cannot be cancelled directly; contact HR/Admin."
    );
  }

  if (existing.policy && !existing.policy.allowApprovedCancellation && !isFullAccessRole(actor.role)) {
    throw new ForbiddenError(
      "Cancellation of approved leave is disabled under the active leave policy."
    );
  }

  const pendingCancel = existing.cancellations.find((c) => c.status === "PENDING");
  if (pendingCancel) {
    throw new ConflictError("A cancellation request is already pending for this leave.");
  }

  const requiresCancelApproval =
    isFullAccessRole(actor.role)
      ? false
      : (existing.policy?.requireCancellationApproval ?? true);

  const updated = await prisma.$transaction(async (tx) => {
    const cancelReq = await tx.leaveCancellationRequest.create({
      data: {
        leaveApplicationId: existing.id,
        employeeId: existing.employeeId,
        reason: input.reason,
        requiresApproval: requiresCancelApproval,
        status: requiresCancelApproval ? "PENDING" : "APPROVED",
        ...(requiresCancelApproval
          ? {}
          : {
              reviewedByUserId: actor.id,
              reviewedAt: new Date(),
              reviewComment: "Instant cancellation finalized per policy",
            }),
      },
    });

    await tx.leaveApproval.create({
      data: {
        leaveApplicationId: existing.id,
        actorUserId: actor.id,
        actorRole: actor.role,
        action: "CANCEL_REQUESTED",
        comment: input.reason,
      },
    });

    if (!requiresCancelApproval) {
      await finalizeApprovedCancellationInTx(tx, existing, actor, input.reason);
    }

    const refreshed = await tx.leaveApplication.findUniqueOrThrow({
      where: { id: existing.id },
      include: LEAVE_APPLICATION_INCLUDE,
    });

    return { application: refreshed, cancellationRequest: cancelReq };
  });

  await Promise.all([
    recordAuditLog({
      actorUserId: actor.id,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: requiresCancelApproval ? "LEAVE_CANCEL_REQUEST" : "LEAVE_CANCEL_APPROVE",
      entityType: "LeaveApplication",
      entityId: existing.id,
      summary: `${requiresCancelApproval ? "Requested cancellation for" : "Cancelled"} approved ${existing.leaveType.code} leave: ${input.reason}`,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    }),
    ...(requiresCancelApproval
      ? [
          notifyAssignedManagersAndAdmins({
            employeeId: existing.employeeId,
            type: "LEAVE_CANCELLATION_REQUESTED",
            title: "Leave Cancellation Requested",
            message: `${existing.employee.firstName} ${existing.employee.lastName} requested to cancel approved ${existing.leaveType.name} (${existing.startDate.toISOString().slice(0, 10)}).`,
            linkUrl: "/leaves/approvals",
          }),
        ]
      : []),
  ]);

  return updated;
}

export async function reviewLeaveCancellation(
  actor: AuthenticatedUser,
  cancellationId: string,
  rawInput: unknown,
  meta: RequestMetadata = {}
) {
  const input = reviewCancellationSchema.parse(rawInput);

  const cancelReq = await prisma.leaveCancellationRequest.findUnique({
    where: { id: cancellationId },
    include: {
      leaveApplication: { include: LEAVE_APPLICATION_INCLUDE },
    },
  });
  if (!cancelReq) throw new NotFoundError("Cancellation request not found");

  const app = cancelReq.leaveApplication;
  await assertCanReviewApplication(actor, app, false);

  if (cancelReq.status !== "PENDING") {
    throw new ConflictError(`Cancellation request is already ${cancelReq.status.toLowerCase()}.`);
  }

  const updated = await prisma.$transaction(async (tx) => {
    await tx.leaveCancellationRequest.update({
      where: { id: cancelReq.id },
      data: {
        status: input.decision === "approve" ? "APPROVED" : "REJECTED",
        reviewedByUserId: actor.id,
        reviewedAt: new Date(),
        reviewComment: input.comment ?? null,
      },
    });

    if (input.decision === "approve") {
      await finalizeApprovedCancellationInTx(tx, app, actor, input.comment);
    } else {
      await tx.leaveApproval.create({
        data: {
          leaveApplicationId: app.id,
          actorUserId: actor.id,
          actorRole: actor.role,
          action: "CANCEL_REJECTED",
          comment: input.comment ?? "Cancellation rejected",
        },
      });
    }

    return tx.leaveApplication.findUniqueOrThrow({
      where: { id: app.id },
      include: LEAVE_APPLICATION_INCLUDE,
    });
  });

  await Promise.all([
    recordAuditLog({
      actorUserId: actor.id,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: input.decision === "approve" ? "LEAVE_CANCEL_APPROVE" : "LEAVE_CANCEL_REJECT",
      entityType: "LeaveCancellationRequest",
      entityId: cancelReq.id,
      summary: `${input.decision === "approve" ? "Approved" : "Rejected"} leave cancellation for ${app.employee.employeeCode}`,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    }),
    sendNotification({
      userId: app.employee.userId,
      type:
        input.decision === "approve"
          ? "LEAVE_CANCELLATION_APPROVED"
          : "LEAVE_CANCELLATION_REJECTED",
      title:
        input.decision === "approve"
          ? "Leave Cancellation Approved"
          : "Leave Cancellation Rejected",
      message:
        input.decision === "approve"
          ? `Your cancellation request for ${app.leaveType.name} was approved and balance restored.`
          : `Your cancellation request for ${app.leaveType.name} was rejected.`,
      linkUrl: "/leaves/history",
    }),
  ]);

  return updated;
}

export async function listPendingCancellationsForActor(actor: AuthenticatedUser) {
  if (actor.role === "EMPLOYEE") {
    throw new ForbiddenError("Employees cannot review cancellations.");
  }

  let scopedEmployeeFilter: Prisma.LeaveCancellationRequestWhereInput = {};
  if (actor.role === "MANAGER") {
    assertPermission(actor.role, PERMISSIONS.LEAVE_APPROVE);
    const subIds = actor.employeeId ? await listActiveSubordinateIds(actor.employeeId) : [];
    scopedEmployeeFilter = { employeeId: { in: subIds } };
  } else {
    assertPermission(actor.role, PERMISSIONS.LEAVE_READ_ALL);
  }

  return prisma.leaveCancellationRequest.findMany({
    where: {
      status: "PENDING",
      ...scopedEmployeeFilter,
    },
    orderBy: { createdAt: "desc" },
    include: {
      employee: {
        select: { id: true, employeeCode: true, firstName: true, lastName: true },
      },
      leaveApplication: {
        include: { leaveType: { select: { name: true, code: true } } },
      },
    },
  });
}
