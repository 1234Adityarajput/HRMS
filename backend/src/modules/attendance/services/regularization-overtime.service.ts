import { isFullAccessRole } from "@/types/auth";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db/prisma";
import { assertPermission, PERMISSIONS } from "@/lib/permissions/rbac";
import {
  approveOvertimeSchema,
  createOvertimeRequestSchema,
  createRegularizationSchema,
  reviewRequestSchema,
} from "@/modules/attendance/schemas/attendance.schema";
import {
  calculateEarlyDeparture,
  calculateLateArrival,
  calculateWorkingAndOvertime,
  getCompanyDateParts,
} from "@/modules/attendance/utils/attendance-calculator";
import { recordAuditLog } from "@/modules/audit/services/audit.service";
import type { RequestMetadata } from "@/modules/auth/services/auth.service";
import {
  notifyAssignedManagersAndAdmins,
  sendNotification,
} from "@/modules/notifications/services/notification.service";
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
import { getPrivateStorage } from "@/utils/storage";

const ATTACHMENT_MIME_TYPES = new Set([
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/webp",
]);

function parseRegularizationDateTime(
  dateOnlyStr: string,
  value?: string | null
): Date | null {
  if (!value) return null;
  // Support full ISO string or HH:mm combined with attendanceDate
  if (/^\d{2}:\d{2}$/.test(value.trim())) {
    return new Date(`${dateOnlyStr}T${value.trim()}:00.000Z`);
  }
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    throw new BadRequestError(`Invalid date/time value: ${value}`);
  }
  return parsed;
}

// =============================================================================
// ATTENDANCE REGULARIZATION
// =============================================================================

export async function createRegularizationRequest(
  actor: AuthenticatedUser,
  rawInput: unknown,
  attachment?: { name: string; type: string; buffer: Buffer } | null,
  meta: RequestMetadata = {}
) {
  assertPermission(actor.role, PERMISSIONS.REGULARIZATION_SELF);
  if (!actor.employeeId) {
    throw new BadRequestError("Linked employee profile required.");
  }

  const input = createRegularizationSchema.parse(rawInput);
  const dateStr = new Date(input.attendanceDate).toISOString().slice(0, 10);
  const attendanceDate = new Date(`${dateStr}T00:00:00.000Z`);

  const requestedCheckIn = parseRegularizationDateTime(
    dateStr,
    input.requestedCheckIn
  );
  const requestedCheckOut = parseRegularizationDateTime(
    dateStr,
    input.requestedCheckOut
  );

  if (
    requestedCheckIn &&
    requestedCheckOut &&
    requestedCheckOut <= requestedCheckIn
  ) {
    throw new BadRequestError(
      "Requested check-out time must be after check-in time."
    );
  }

  let attachmentStorageKey: string | null = null;
  let attachmentName: string | null = null;

  if (attachment) {
    if (!ATTACHMENT_MIME_TYPES.has(attachment.type)) {
      throw new BadRequestError(
        "Supporting attachment must be PDF, PNG, JPEG, or WebP."
      );
    }
    if (attachment.buffer.byteLength > 5 * 1024 * 1024) {
      throw new BadRequestError("Attachment must not exceed 5 MB.");
    }
    const stored = await getPrivateStorage().put({
      namespace: "regularization-attachments",
      originalName: attachment.name,
      mimeType: attachment.type,
      content: attachment.buffer,
    });
    attachmentStorageKey = stored.storageKey;
    attachmentName = stored.originalName;
  }

  const existingAttendance = await prisma.attendance.findUnique({
    where: {
      employeeId_attendanceDate: {
        employeeId: actor.employeeId,
        attendanceDate,
      },
    },
    select: { id: true },
  });

  const created = await prisma.attendanceRegularization.create({
    data: {
      employeeId: actor.employeeId,
      attendanceId: existingAttendance?.id ?? null,
      attendanceDate,
      requestedCheckIn,
      requestedCheckOut,
      reason: input.reason,
      attachmentStorageKey,
      attachmentName,
      status: "PENDING",
    },
    include: {
      employee: {
        select: {
          id: true,
          employeeCode: true,
          firstName: true,
          lastName: true,
        },
      },
    },
  });

  await Promise.all([
    recordAuditLog({
      actorUserId: actor.id,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: "REGULARIZATION_SUBMIT",
      entityType: "AttendanceRegularization",
      entityId: created.id,
      summary: `Submitted attendance regularization for ${dateStr}`,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    }),
    notifyAssignedManagersAndAdmins({
      employeeId: actor.employeeId,
      type: "REGULARIZATION_SUBMITTED",
      title: "New Regularization Request",
      message: `${created.employee.firstName} ${created.employee.lastName} requested an attendance correction for ${dateStr}.`,
      linkUrl: "/regularizations",
    }),
  ]);

  return created;
}

export async function listRegularizationsForActor(
  actor: AuthenticatedUser,
  scope: "self" | "team" | "all",
  rawQuery: { page?: number; pageSize?: number; status?: string }
) {
  const pagination = normalizePagination(rawQuery.page, rawQuery.pageSize);
  let employeeFilter: Prisma.AttendanceRegularizationWhereInput = {};

  if (scope === "self") {
    assertPermission(actor.role, PERMISSIONS.REGULARIZATION_SELF);
    if (!actor.employeeId) {
      return {
        items: [],
        pagination: buildPaginationMeta(pagination.page, pagination.pageSize, 0),
      };
    }
    employeeFilter = { employeeId: actor.employeeId };
  } else if (scope === "team") {
    assertPermission(actor.role, PERMISSIONS.REGULARIZATION_APPROVE);
    if (actor.role === "MANAGER") {
      const subIds = actor.employeeId
        ? await listActiveSubordinateIds(actor.employeeId)
        : [];
      if (subIds.length === 0) {
        return {
          items: [],
          pagination: buildPaginationMeta(pagination.page, pagination.pageSize, 0),
        };
      }
      employeeFilter = { employeeId: { in: subIds } };
    }
  } else {
    if (!isFullAccessRole(actor.role)) {
      throw new ForbiddenError(
        "Only administrators can view all company regularization requests."
      );
    }
  }

  const where: Prisma.AttendanceRegularizationWhereInput = {
    ...employeeFilter,
    ...(rawQuery.status ? { status: rawQuery.status as never } : {}),
  };

  const [items, totalItems] = await Promise.all([
    prisma.attendanceRegularization.findMany({
      where,
      orderBy: [{ status: "asc" }, { createdAt: "desc" }],
      skip: pagination.skip,
      take: pagination.take,
      include: {
        employee: {
          select: {
            id: true,
            employeeCode: true,
            firstName: true,
            lastName: true,
            workEmail: true,
            department: { select: { name: true } },
            designation: { select: { title: true } },
          },
        },
        attendance: {
          select: {
            id: true,
            checkInTime: true,
            checkOutTime: true,
            status: true,
          },
        },
      },
    }),
    prisma.attendanceRegularization.count({ where }),
  ]);

  return {
    items,
    pagination: buildPaginationMeta(
      pagination.page,
      pagination.pageSize,
      totalItems
    ),
  };
}

async function assertCanReviewEmployeeRequest(
  actor: AuthenticatedUser,
  targetEmployeeId: string
) {
  if (isFullAccessRole(actor.role)) return;
  if (actor.role === "MANAGER") {
    if (targetEmployeeId === actor.employeeId) {
      throw new ForbiddenError("You cannot approve your own request.");
    }
    const assigned = actor.employeeId
      ? await isEmployeeAssignedToManager(targetEmployeeId, actor.employeeId)
      : false;
    if (!assigned) {
      throw new ForbiddenError(
        "You can only review requests from your assigned team."
      );
    }
    return;
  }
  throw new ForbiddenError("Employees cannot review requests.");
}

export async function approveRegularizationRequest(
  actor: AuthenticatedUser,
  requestId: string,
  rawInput: unknown,
  meta: RequestMetadata = {}
) {
  assertPermission(actor.role, PERMISSIONS.REGULARIZATION_APPROVE);
  const input = reviewRequestSchema.parse(rawInput ?? {});

  const requestRecord = await prisma.attendanceRegularization.findUnique({
    where: { id: requestId },
    include: {
      employee: {
        select: { id: true, userId: true, employeeCode: true, firstName: true, lastName: true },
      },
    },
  });
  if (!requestRecord) {
    throw new NotFoundError("Regularization request not found");
  }
  if (requestRecord.status !== "PENDING") {
    throw new ConflictError("Only pending requests can be approved.");
  }

  await assertCanReviewEmployeeRequest(actor, requestRecord.employeeId);

  const company = await getPrimaryCompany();
  if (!company) throw new BadRequestError("Company record not found");
  const policy = await prisma.attendancePolicy.findUnique({
    where: { companyId: company.id },
  });
  const timezone = policy?.timezone ?? company.timezone ?? "UTC";

  const shiftAssignment = await findActiveShiftForEmployee(
    requestRecord.employeeId,
    requestRecord.attendanceDate
  );
  const shift = shiftAssignment?.shift ?? null;

  const updated = await prisma.$transaction(async (tx) => {
    const existingAtt = await tx.attendance.findUnique({
      where: {
        employeeId_attendanceDate: {
          employeeId: requestRecord.employeeId,
          attendanceDate: requestRecord.attendanceDate,
        },
      },
      include: { breaks: true },
    });

    const finalCheckIn =
      requestRecord.requestedCheckIn ?? existingAtt?.checkInTime ?? null;
    const finalCheckOut =
      requestRecord.requestedCheckOut ?? existingAtt?.checkOutTime ?? null;

    if (finalCheckIn && finalCheckOut && finalCheckOut <= finalCheckIn) {
      throw new BadRequestError(
        "Resulting check-out time must be after check-in time."
      );
    }

    let isLate = false;
    let lateByMinutes = 0;
    let isEarlyDeparture = false;
    let earlyDepartureMinutes = 0;
    let totalWorkingMinutes = 0;
    let calculatedOvertimeMinutes = 0;
    let status: "PRESENT" | "LATE" | "HALF_DAY" = "PRESENT";

    if (finalCheckIn && shift) {
      const inParts = getCompanyDateParts(finalCheckIn, timezone);
      const late = calculateLateArrival({
        checkInMinutes: inParts.minutesSinceMidnight,
        shiftStartTime: shift.startTime,
        gracePeriodMinutes: shift.gracePeriodMinutes,
        lateArrivalThresholdMinutes: shift.lateArrivalThresholdMinutes,
      });
      isLate = late.isLate;
      lateByMinutes = late.lateByMinutes;
      if (isLate) status = "LATE";
    }

    const totalBreakMinutes = existingAtt?.totalBreakMinutes ?? 0;

    if (finalCheckIn && finalCheckOut) {
      const metrics = calculateWorkingAndOvertime({
        checkInTime: finalCheckIn,
        checkOutTime: finalCheckOut,
        totalBreakMinutes,
        expectedWorkingMinutes:
          shift?.expectedWorkingMinutes ?? policy?.fullDayThresholdMinutes ?? 480,
        overtimeEligible: shift?.overtimeEligible ?? true,
        overtimeMinMinutes: policy?.overtimeMinMinutes ?? 30,
        halfDayThresholdMinutes: policy?.halfDayThresholdMinutes ?? 240,
        isLate,
      });
      totalWorkingMinutes = metrics.totalWorkingMinutes;
      calculatedOvertimeMinutes = metrics.calculatedOvertimeMinutes;
      if (
        metrics.status === "PRESENT" ||
        metrics.status === "LATE" ||
        metrics.status === "HALF_DAY"
      ) {
        status = metrics.status;
      }

      if (shift) {
        const inParts = getCompanyDateParts(finalCheckIn, timezone);
        const outParts = getCompanyDateParts(finalCheckOut, timezone);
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

    const savedAtt = await tx.attendance.upsert({
      where: {
        employeeId_attendanceDate: {
          employeeId: requestRecord.employeeId,
          attendanceDate: requestRecord.attendanceDate,
        },
      },
      update: {
        shiftId: existingAtt?.shiftId ?? shift?.id ?? null,
        checkInTime: finalCheckIn,
        checkOutTime: finalCheckOut,
        totalWorkingMinutes,
        calculatedOvertimeMinutes,
        isLate,
        lateByMinutes,
        isEarlyDeparture,
        earlyDepartureMinutes,
        status,
        lastModifiedByUserId: actor.id,
      },
      create: {
        companyId: company.id,
        employeeId: requestRecord.employeeId,
        shiftId: shift?.id ?? null,
        attendanceDate: requestRecord.attendanceDate,
        checkInTime: finalCheckIn,
        checkOutTime: finalCheckOut,
        totalWorkingMinutes,
        calculatedOvertimeMinutes,
        isLate,
        lateByMinutes,
        isEarlyDeparture,
        earlyDepartureMinutes,
        status,
        lastModifiedByUserId: actor.id,
      },
    });

    return tx.attendanceRegularization.update({
      where: { id: requestId },
      data: {
        status: "APPROVED",
        attendanceId: savedAtt.id,
        reviewedByUserId: actor.id,
        reviewedAt: new Date(),
        reviewComment: input.comment ?? null,
      },
    });
  });

  const dateStr = requestRecord.attendanceDate.toISOString().slice(0, 10);

  await Promise.all([
    recordAuditLog({
      actorUserId: actor.id,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: "REGULARIZATION_APPROVE",
      entityType: "AttendanceRegularization",
      entityId: updated.id,
      summary: `Approved regularization for ${requestRecord.employee.employeeCode} (${dateStr})`,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    }),
    sendNotification({
      userId: requestRecord.employee.userId,
      type: "REGULARIZATION_APPROVED",
      title: "Regularization Approved",
      message: `Your attendance correction for ${dateStr} was approved.`,
      linkUrl: "/regularizations",
    }),
  ]);

  return updated;
}

export async function rejectRegularizationRequest(
  actor: AuthenticatedUser,
  requestId: string,
  rawInput: unknown,
  meta: RequestMetadata = {}
) {
  assertPermission(actor.role, PERMISSIONS.REGULARIZATION_APPROVE);
  const input = reviewRequestSchema.parse(rawInput ?? {});

  const requestRecord = await prisma.attendanceRegularization.findUnique({
    where: { id: requestId },
    include: {
      employee: {
        select: { id: true, userId: true, employeeCode: true },
      },
    },
  });
  if (!requestRecord) {
    throw new NotFoundError("Regularization request not found");
  }
  if (requestRecord.status !== "PENDING") {
    throw new ConflictError("Only pending requests can be rejected.");
  }

  await assertCanReviewEmployeeRequest(actor, requestRecord.employeeId);

  const updated = await prisma.attendanceRegularization.update({
    where: { id: requestId },
    data: {
      status: "REJECTED",
      reviewedByUserId: actor.id,
      reviewedAt: new Date(),
      reviewComment: input.comment ?? null,
    },
  });

  const dateStr = requestRecord.attendanceDate.toISOString().slice(0, 10);

  await Promise.all([
    recordAuditLog({
      actorUserId: actor.id,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: "REGULARIZATION_REJECT",
      entityType: "AttendanceRegularization",
      entityId: updated.id,
      summary: `Rejected regularization for ${requestRecord.employee.employeeCode} (${dateStr})`,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    }),
    sendNotification({
      userId: requestRecord.employee.userId,
      type: "REGULARIZATION_REJECTED",
      title: "Regularization Rejected",
      message: `Your attendance correction for ${dateStr} was rejected.${input.comment ? ` Note: ${input.comment}` : ""}`,
      linkUrl: "/regularizations",
    }),
  ]);

  return updated;
}

// =============================================================================
// OVERTIME REQUESTS & SUMMARY
// =============================================================================

export async function createOvertimeRequest(
  actor: AuthenticatedUser,
  rawInput: unknown,
  meta: RequestMetadata = {}
) {
  assertPermission(actor.role, PERMISSIONS.OVERTIME_SELF);
  if (!actor.employeeId) {
    throw new BadRequestError("Linked employee profile required.");
  }

  const input = createOvertimeRequestSchema.parse(rawInput);

  const attendance = await prisma.attendance.findUnique({
    where: { id: input.attendanceId },
    include: {
      employee: { select: { id: true, firstName: true, lastName: true, employeeCode: true } },
    },
  });

  if (!attendance || attendance.employeeId !== actor.employeeId) {
    throw new ForbiddenError(
      "You can only submit overtime requests for your own attendance records."
    );
  }

  if (attendance.calculatedOvertimeMinutes <= 0) {
    throw new BadRequestError(
      "No eligible calculated overtime exists on this attendance record."
    );
  }

  if (input.requestedMinutes > attendance.calculatedOvertimeMinutes) {
    throw new BadRequestError(
      `Requested overtime (${input.requestedMinutes}m) cannot exceed calculated overtime (${attendance.calculatedOvertimeMinutes}m).`
    );
  }

  const existing = await prisma.overtimeRequest.findFirst({
    where: {
      attendanceId: attendance.id,
      status: { in: ["PENDING", "APPROVED"] },
    },
    select: { id: true },
  });
  if (existing) {
    throw new ConflictError(
      "An active or approved overtime request already exists for this date."
    );
  }

  const created = await prisma.overtimeRequest.create({
    data: {
      employeeId: actor.employeeId,
      attendanceId: attendance.id,
      attendanceDate: attendance.attendanceDate,
      calculatedMinutes: attendance.calculatedOvertimeMinutes,
      requestedMinutes: input.requestedMinutes,
      reason: input.reason,
      status: "PENDING",
    },
  });

  const dateStr = attendance.attendanceDate.toISOString().slice(0, 10);

  await Promise.all([
    recordAuditLog({
      actorUserId: actor.id,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: "OVERTIME_SUBMIT",
      entityType: "OvertimeRequest",
      entityId: created.id,
      summary: `Submitted ${input.requestedMinutes}m overtime request for ${dateStr}`,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    }),
    notifyAssignedManagersAndAdmins({
      employeeId: actor.employeeId,
      type: "OVERTIME_SUBMITTED",
      title: "New Overtime Request",
      message: `${attendance.employee.firstName} ${attendance.employee.lastName} requested ${input.requestedMinutes}m overtime for ${dateStr}.`,
      linkUrl: "/overtime",
    }),
  ]);

  return created;
}

export async function listOvertimeRequestsForActor(
  actor: AuthenticatedUser,
  rawQuery: { page?: number; pageSize?: number; status?: string; scope?: string }
) {
  const pagination = normalizePagination(rawQuery.page, rawQuery.pageSize);
  const scope =
    rawQuery.scope ?? (isFullAccessRole(actor.role) ? "all" : actor.role === "MANAGER" ? "team" : "self");

  let employeeFilter: Prisma.OvertimeRequestWhereInput = {};
  if (scope === "self" || actor.role === "EMPLOYEE") {
    assertPermission(actor.role, PERMISSIONS.OVERTIME_SELF);
    if (!actor.employeeId) {
      return {
        items: [],
        pagination: buildPaginationMeta(pagination.page, pagination.pageSize, 0),
      };
    }
    employeeFilter = { employeeId: actor.employeeId };
  } else if (scope === "team" && actor.role === "MANAGER") {
    assertPermission(actor.role, PERMISSIONS.OVERTIME_APPROVE);
    const subIds = actor.employeeId
      ? await listActiveSubordinateIds(actor.employeeId)
      : [];
    if (subIds.length === 0) {
      return {
        items: [],
        pagination: buildPaginationMeta(pagination.page, pagination.pageSize, 0),
      };
    }
    employeeFilter = { employeeId: { in: subIds } };
  } else if (!isFullAccessRole(actor.role)) {
    throw new ForbiddenError("Insufficient permissions for company-wide overtime.");
  }

  const where: Prisma.OvertimeRequestWhereInput = {
    ...employeeFilter,
    ...(rawQuery.status ? { status: rawQuery.status as never } : {}),
  };

  const [items, totalItems] = await Promise.all([
    prisma.overtimeRequest.findMany({
      where,
      orderBy: [{ status: "asc" }, { createdAt: "desc" }],
      skip: pagination.skip,
      take: pagination.take,
      include: {
        employee: {
          select: {
            id: true,
            employeeCode: true,
            firstName: true,
            lastName: true,
            department: { select: { id: true, name: true } },
          },
        },
        attendance: {
          select: {
            id: true,
            totalWorkingMinutes: true,
            calculatedOvertimeMinutes: true,
            approvedOvertimeMinutes: true,
          },
        },
      },
    }),
    prisma.overtimeRequest.count({ where }),
  ]);

  return {
    items,
    pagination: buildPaginationMeta(
      pagination.page,
      pagination.pageSize,
      totalItems
    ),
  };
}

export async function approveOvertimeRequest(
  actor: AuthenticatedUser,
  requestId: string,
  rawInput: unknown,
  meta: RequestMetadata = {}
) {
  assertPermission(actor.role, PERMISSIONS.OVERTIME_APPROVE);
  const input = approveOvertimeSchema.parse(rawInput ?? {});

  const otRecord = await prisma.overtimeRequest.findUnique({
    where: { id: requestId },
    include: {
      employee: { select: { id: true, userId: true, employeeCode: true } },
    },
  });
  if (!otRecord) throw new NotFoundError("Overtime request not found");
  if (otRecord.status !== "PENDING") {
    throw new ConflictError("Only pending overtime requests can be approved.");
  }

  await assertCanReviewEmployeeRequest(actor, otRecord.employeeId);

  const approvedMinutes = input.approvedMinutes ?? otRecord.requestedMinutes;
  if (approvedMinutes > otRecord.calculatedMinutes) {
    throw new BadRequestError(
      "Approved overtime cannot exceed calculated overtime."
    );
  }

  const updated = await prisma.$transaction(async (tx) => {
    await tx.attendance.update({
      where: { id: otRecord.attendanceId },
      data: {
        approvedOvertimeMinutes: approvedMinutes,
        lastModifiedByUserId: actor.id,
      },
    });

    return tx.overtimeRequest.update({
      where: { id: requestId },
      data: {
        status: "APPROVED",
        approvedMinutes,
        reviewedByUserId: actor.id,
        reviewedAt: new Date(),
        reviewComment: input.comment ?? null,
      },
    });
  });

  const dateStr = otRecord.attendanceDate.toISOString().slice(0, 10);

  await Promise.all([
    recordAuditLog({
      actorUserId: actor.id,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: "OVERTIME_APPROVE",
      entityType: "OvertimeRequest",
      entityId: updated.id,
      summary: `Approved ${approvedMinutes}m overtime for ${otRecord.employee.employeeCode} (${dateStr})`,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    }),
    sendNotification({
      userId: otRecord.employee.userId,
      type: "OVERTIME_APPROVED",
      title: "Overtime Approved",
      message: `Your overtime request (${approvedMinutes}m) for ${dateStr} was approved.`,
      linkUrl: "/overtime",
    }),
  ]);

  return updated;
}

export async function rejectOvertimeRequest(
  actor: AuthenticatedUser,
  requestId: string,
  rawInput: unknown,
  meta: RequestMetadata = {}
) {
  assertPermission(actor.role, PERMISSIONS.OVERTIME_APPROVE);
  const input = reviewRequestSchema.parse(rawInput ?? {});

  const otRecord = await prisma.overtimeRequest.findUnique({
    where: { id: requestId },
    include: {
      employee: { select: { id: true, userId: true, employeeCode: true } },
    },
  });
  if (!otRecord) throw new NotFoundError("Overtime request not found");
  if (otRecord.status !== "PENDING") {
    throw new ConflictError("Only pending overtime requests can be rejected.");
  }

  await assertCanReviewEmployeeRequest(actor, otRecord.employeeId);

  const updated = await prisma.overtimeRequest.update({
    where: { id: requestId },
    data: {
      status: "REJECTED",
      approvedMinutes: 0,
      reviewedByUserId: actor.id,
      reviewedAt: new Date(),
      reviewComment: input.comment ?? null,
    },
  });

  const dateStr = otRecord.attendanceDate.toISOString().slice(0, 10);

  await Promise.all([
    recordAuditLog({
      actorUserId: actor.id,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: "OVERTIME_REJECT",
      entityType: "OvertimeRequest",
      entityId: updated.id,
      summary: `Rejected overtime for ${otRecord.employee.employeeCode} (${dateStr})`,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    }),
    sendNotification({
      userId: otRecord.employee.userId,
      type: "OVERTIME_REJECTED",
      title: "Overtime Rejected",
      message: `Your overtime request for ${dateStr} was rejected.${input.comment ? ` Note: ${input.comment}` : ""}`,
      linkUrl: "/overtime",
    }),
  ]);

  return updated;
}

export async function getOvertimeSummaryForActor(
  actor: AuthenticatedUser,
  monthParam?: string
) {
  const month = monthParam ?? new Date().toISOString().slice(0, 7);
  const [yStr, mStr] = month.split("-");
  const year = Number(yStr);
  const m = Number(mStr);
  const gte = new Date(Date.UTC(year, m - 1, 1));
  const lt = new Date(Date.UTC(year, m, 1));

  let scopedIds: string[] | undefined;
  if (actor.role === "EMPLOYEE") {
    scopedIds = actor.employeeId ? [actor.employeeId] : [];
  } else if (actor.role === "MANAGER") {
    const subs = actor.employeeId
      ? await listActiveSubordinateIds(actor.employeeId)
      : [];
    scopedIds = actor.employeeId ? [actor.employeeId, ...subs] : subs;
  }

  const whereAtt: Prisma.AttendanceWhereInput = {
    attendanceDate: { gte, lt },
    ...(scopedIds ? { employeeId: { in: scopedIds } } : {}),
  };

  const whereOt: Prisma.OvertimeRequestWhereInput = {
    attendanceDate: { gte, lt },
    ...(scopedIds ? { employeeId: { in: scopedIds } } : {}),
  };

  const [attendances, otRequests] = await Promise.all([
    prisma.attendance.findMany({
      where: whereAtt,
      include: {
        employee: {
          select: {
            id: true,
            employeeCode: true,
            firstName: true,
            lastName: true,
            department: { select: { id: true, name: true } },
          },
        },
      },
    }),
    prisma.overtimeRequest.findMany({
      where: whereOt,
    }),
  ]);

  let totalCalculatedMinutes = 0;
  let totalApprovedMinutes = 0;
  let totalRequestedMinutes = 0;
  let totalRejectedMinutes = 0;

  for (const r of otRequests) {
    if (r.status === "PENDING") totalRequestedMinutes += r.requestedMinutes;
    else if (r.status === "REJECTED") totalRejectedMinutes += r.requestedMinutes;
  }

  const byEmployee = new Map<
    string,
    {
      employeeId: string;
      employeeCode: string;
      name: string;
      department: string;
      calculatedMinutes: number;
      approvedMinutes: number;
    }
  >();

  const byDepartment = new Map<
    string,
    { department: string; calculatedMinutes: number; approvedMinutes: number }
  >();

  for (const att of attendances) {
    totalCalculatedMinutes += att.calculatedOvertimeMinutes;
    totalApprovedMinutes += att.approvedOvertimeMinutes;

    if (att.calculatedOvertimeMinutes > 0 || att.approvedOvertimeMinutes > 0) {
      const empKey = att.employeeId;
      const empRow = byEmployee.get(empKey) ?? {
        employeeId: att.employeeId,
        employeeCode: att.employee.employeeCode,
        name: `${att.employee.firstName} ${att.employee.lastName}`,
        department: att.employee.department?.name ?? "Unassigned",
        calculatedMinutes: 0,
        approvedMinutes: 0,
      };
      empRow.calculatedMinutes += att.calculatedOvertimeMinutes;
      empRow.approvedMinutes += att.approvedOvertimeMinutes;
      byEmployee.set(empKey, empRow);

      const deptName = att.employee.department?.name ?? "Unassigned";
      const deptRow = byDepartment.get(deptName) ?? {
        department: deptName,
        calculatedMinutes: 0,
        approvedMinutes: 0,
      };
      deptRow.calculatedMinutes += att.calculatedOvertimeMinutes;
      deptRow.approvedMinutes += att.approvedOvertimeMinutes;
      byDepartment.set(deptName, deptRow);
    }
  }

  return {
    month,
    totals: {
      calculatedMinutes: totalCalculatedMinutes,
      requestedMinutes: totalRequestedMinutes,
      approvedMinutes: totalApprovedMinutes,
      rejectedMinutes: totalRejectedMinutes,
    },
    byEmployee: Array.from(byEmployee.values()),
    byDepartment: Array.from(byDepartment.values()),
  };
}
