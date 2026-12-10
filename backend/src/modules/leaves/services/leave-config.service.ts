import { isFullAccessRole } from "@/types/auth";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db/prisma";
import { assertPermission, PERMISSIONS } from "@/lib/permissions/rbac";
import { recordAuditLog } from "@/modules/audit/services/audit.service";
import type { RequestMetadata } from "@/modules/auth/services/auth.service";
import {
  assignLeavePolicySchema,
  leaveTypeListQuerySchema,
  manualBalanceAdjustmentSchema,
  toggleLeaveTypeStatusSchema,
  upsertLeavePolicySchema,
  upsertLeaveTypeSchema,
} from "@/modules/leaves/schemas/leave.schema";
import { roundLeaveDays } from "@/modules/leaves/utils/leave-calculator";
import { sendNotification } from "@/modules/notifications/services/notification.service";
import { getPrimaryCompany } from "@/repositories/company.repository";
import {
  isEmployeeAssignedToManager,
  listActiveSubordinateIds,
} from "@/repositories/employee.repository";
import {
  ensureLeaveBalanceInTx,
  findLeavePolicyById,
  findLeaveTypeById,
  LEAVE_POLICY_INCLUDE,
  queryLeaveTypes,
  recordBalanceLedgerChangeInTx,
  resolveEffectiveLeavePolicy,
} from "@/repositories/leave.repository";
import type { AuthenticatedUser } from "@/types/auth";
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from "@/utils/errors";
import { buildPaginationMeta, normalizePagination } from "@/utils/pagination";
import { buildCaseInsensitiveSearchFilter, normalizeSearchTerm } from "@/utils/search-filter";

const DEFAULT_LEAVE_TYPE_PRESETS = [
  { name: "Casual Leave", code: "CL", isPaid: true, maxAnnualAllocation: 12, halfDayAllowed: true, carryForwardAllowed: false, maxCarryForwardDays: 0, requiresDocument: false, minNoticeDays: 1 },
  { name: "Sick Leave", code: "SL", isPaid: true, maxAnnualAllocation: 10, halfDayAllowed: true, carryForwardAllowed: false, maxCarryForwardDays: 0, requiresDocument: false, minNoticeDays: 0 },
  { name: "Earned Leave", code: "EL", isPaid: true, maxAnnualAllocation: 15, monthlyAccrualDays: 1.25, halfDayAllowed: true, carryForwardAllowed: true, maxCarryForwardDays: 30, encashmentAllowed: true, minNoticeDays: 7 },
  { name: "Privilege Leave", code: "PL", isPaid: true, maxAnnualAllocation: 15, halfDayAllowed: false, carryForwardAllowed: true, maxCarryForwardDays: 30, minNoticeDays: 7 },
  { name: "Paid Leave", code: "PAID", isPaid: true, maxAnnualAllocation: 12, halfDayAllowed: true, carryForwardAllowed: false, maxCarryForwardDays: 0, minNoticeDays: 2 },
  { name: "Unpaid Leave (LWP)", code: "LWP", isPaid: false, maxAnnualAllocation: 0, halfDayAllowed: true, negativeBalanceAllowed: true, minNoticeDays: 0 },
  { name: "Compensatory Off", code: "COMP_OFF", isPaid: true, maxAnnualAllocation: 10, halfDayAllowed: true, minNoticeDays: 1 },
  { name: "Maternity Leave", code: "ML", isPaid: true, maxAnnualAllocation: 182, halfDayAllowed: false, minNoticeDays: 30, applicableGenders: ["FEMALE" as const] },
  { name: "Paternity Leave", code: "PAT", isPaid: true, maxAnnualAllocation: 15, halfDayAllowed: false, minNoticeDays: 7, applicableGenders: ["MALE" as const] },
  { name: "Bereavement Leave", code: "BL", isPaid: true, maxAnnualAllocation: 5, halfDayAllowed: false, minNoticeDays: 0 },
  { name: "Marriage Leave", code: "MAR", isPaid: true, maxAnnualAllocation: 5, halfDayAllowed: false, minNoticeDays: 14 },
];

// =============================================================================
// LEAVE TYPES MANAGEMENT
// =============================================================================

export async function listLeaveTypesForActor(
  actor: AuthenticatedUser,
  rawQuery: Record<string, unknown>
) {
  assertPermission(actor.role, PERMISSIONS.LEAVE_SELF);
  const query = leaveTypeListQuerySchema.parse(rawQuery);
  const pagination = normalizePagination(query.page, query.pageSize);
  const search = normalizeSearchTerm(query.search);
  const searchFilter = buildCaseInsensitiveSearchFilter(search, ["name", "code"]);

  const where: Prisma.LeaveTypeWhereInput = {
    ...(query.isActive !== undefined ? { isActive: query.isActive } : {}),
    ...(query.isPaid !== undefined ? { isPaid: query.isPaid } : {}),
    ...(searchFilter ?? {}),
  };

  const [items, total] = await queryLeaveTypes({
    where,
    skip: pagination.skip,
    take: pagination.take,
  });

  return {
    items,
    pagination: buildPaginationMeta(pagination.page, pagination.pageSize, total),
  };
}

export async function createLeaveType(
  actor: AuthenticatedUser,
  rawInput: unknown,
  meta: RequestMetadata = {}
) {
  assertPermission(actor.role, PERMISSIONS.LEAVE_POLICY_MANAGE);
  const input = upsertLeaveTypeSchema.parse(rawInput);

  const company = await getPrimaryCompany();
  if (!company) throw new BadRequestError("Company record not found");

  const dup = await prisma.leaveType.findUnique({
    where: { companyId_code: { companyId: company.id, code: input.code } },
    select: { id: true },
  });
  if (dup) throw new ConflictError(`Leave type code "${input.code}" already exists.`);

  const created = await prisma.leaveType.create({
    data: {
      companyId: company.id,
      name: input.name,
      code: input.code,
      description: input.description ?? null,
      isPaid: input.isPaid,
      maxAnnualAllocation: input.maxAnnualAllocation,
      monthlyAccrualDays: input.monthlyAccrualDays,
      carryForwardAllowed: input.carryForwardAllowed,
      maxCarryForwardDays: input.carryForwardAllowed ? input.maxCarryForwardDays : 0,
      encashmentAllowed: input.encashmentAllowed,
      minNoticeDays: input.minNoticeDays,
      maxConsecutiveDays: input.maxConsecutiveDays ?? null,
      halfDayAllowed: input.halfDayAllowed,
      negativeBalanceAllowed: input.negativeBalanceAllowed,
      requiresDocument: input.requiresDocument,
      applicableEmploymentTypes: input.applicableEmploymentTypes,
      applicableDepartmentIds: input.applicableDepartmentIds,
      applicableGenders: input.applicableGenders,
    },
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "CREATE",
    entityType: "LeaveType",
    entityId: created.id,
    summary: `Created leave type ${created.name} (${created.code})`,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });

  return created;
}

export async function seedStandardLeaveTypes(
  actor: AuthenticatedUser,
  meta: RequestMetadata = {}
) {
  assertPermission(actor.role, PERMISSIONS.LEAVE_POLICY_MANAGE);
  const company = await getPrimaryCompany();
  if (!company) throw new BadRequestError("Company record not found");

  let createdCount = 0;
  for (const preset of DEFAULT_LEAVE_TYPE_PRESETS) {
    const exists = await prisma.leaveType.findUnique({
      where: { companyId_code: { companyId: company.id, code: preset.code } },
      select: { id: true },
    });
    if (!exists) {
      await prisma.leaveType.create({
        data: {
          companyId: company.id,
          name: preset.name,
          code: preset.code,
          isPaid: preset.isPaid,
          maxAnnualAllocation: preset.maxAnnualAllocation,
          monthlyAccrualDays: preset.monthlyAccrualDays ?? 0,
          carryForwardAllowed: preset.carryForwardAllowed ?? false,
          maxCarryForwardDays: preset.maxCarryForwardDays ?? 0,
          encashmentAllowed: preset.encashmentAllowed ?? false,
          minNoticeDays: preset.minNoticeDays ?? 0,
          halfDayAllowed: preset.halfDayAllowed,
          negativeBalanceAllowed: preset.negativeBalanceAllowed ?? false,
          requiresDocument: preset.requiresDocument ?? false,
          applicableGenders: preset.applicableGenders ?? [],
        },
      });
      createdCount += 1;
    }
  }

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "CREATE",
    entityType: "LeaveType",
    summary: `Seeded ${createdCount} configurable leave type template(s)`,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });

  return { createdCount };
}

export async function updateLeaveType(
  actor: AuthenticatedUser,
  id: string,
  rawInput: unknown,
  meta: RequestMetadata = {}
) {
  assertPermission(actor.role, PERMISSIONS.LEAVE_POLICY_MANAGE);
  const input = upsertLeaveTypeSchema.parse(rawInput);

  const existing = await findLeaveTypeById(id);
  if (!existing) throw new NotFoundError("Leave type not found");

  const duplicate = await prisma.leaveType.findFirst({
    where: {
      companyId: existing.companyId,
      code: input.code,
      NOT: { id },
    },
    select: { id: true },
  });
  if (duplicate) throw new ConflictError(`Leave code "${input.code}" is already in use.`);

  const updated = await prisma.leaveType.update({
    where: { id },
    data: {
      name: input.name,
      code: input.code,
      description: input.description ?? null,
      isPaid: input.isPaid,
      maxAnnualAllocation: input.maxAnnualAllocation,
      monthlyAccrualDays: input.monthlyAccrualDays,
      carryForwardAllowed: input.carryForwardAllowed,
      maxCarryForwardDays: input.carryForwardAllowed ? input.maxCarryForwardDays : 0,
      encashmentAllowed: input.encashmentAllowed,
      minNoticeDays: input.minNoticeDays,
      maxConsecutiveDays: input.maxConsecutiveDays ?? null,
      halfDayAllowed: input.halfDayAllowed,
      negativeBalanceAllowed: input.negativeBalanceAllowed,
      requiresDocument: input.requiresDocument,
      applicableEmploymentTypes: input.applicableEmploymentTypes,
      applicableDepartmentIds: input.applicableDepartmentIds,
      applicableGenders: input.applicableGenders,
    },
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "UPDATE",
    entityType: "LeaveType",
    entityId: updated.id,
    summary: `Updated leave type ${updated.name} (${updated.code})`,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });

  return updated;
}

export async function toggleLeaveTypeStatus(
  actor: AuthenticatedUser,
  id: string,
  rawInput: unknown,
  meta: RequestMetadata = {}
) {
  assertPermission(actor.role, PERMISSIONS.LEAVE_POLICY_MANAGE);
  const { isActive } = toggleLeaveTypeStatusSchema.parse(rawInput);

  const existing = await findLeaveTypeById(id);
  if (!existing) throw new NotFoundError("Leave type not found");

  if (!isActive) {
    const pendingApps = await prisma.leaveApplication.count({
      where: { leaveTypeId: id, status: "PENDING" },
    });
    if (pendingApps > 0) {
      throw new ConflictError(
        `Cannot deactivate leave type with ${pendingApps} pending leave application(s).`
      );
    }
  }

  const updated = await prisma.leaveType.update({
    where: { id },
    data: { isActive },
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: isActive ? "ACTIVATE" : "DEACTIVATE",
    entityType: "LeaveType",
    entityId: updated.id,
    summary: `${isActive ? "Activated" : "Deactivated"} leave type ${updated.name}`,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });

  return updated;
}

// =============================================================================
// LEAVE POLICY MANAGEMENT & ASSIGNMENTS
// =============================================================================

export async function listLeavePolicies(actor: AuthenticatedUser) {
  assertPermission(actor.role, PERMISSIONS.LEAVE_SELF);
  const where: Prisma.LeavePolicyWhereInput =
    isFullAccessRole(actor.role) ? {} : { isActive: true };

  return prisma.leavePolicy.findMany({
    where,
    orderBy: [{ isDefault: "desc" }, { effectiveFrom: "desc" }],
    include: LEAVE_POLICY_INCLUDE,
  });
}

export async function createLeavePolicy(
  actor: AuthenticatedUser,
  rawInput: unknown,
  meta: RequestMetadata = {}
) {
  assertPermission(actor.role, PERMISSIONS.LEAVE_POLICY_MANAGE);
  const input = upsertLeavePolicySchema.parse(rawInput);
  const company = await getPrimaryCompany();
  if (!company) throw new BadRequestError("Company record not found");

  const dup = await prisma.leavePolicy.findUnique({
    where: { companyId_code: { companyId: company.id, code: input.code } },
    select: { id: true },
  });
  if (dup) throw new ConflictError(`Policy code "${input.code}" already exists.`);

  const effectiveFrom = new Date(`${new Date(input.effectiveFrom).toISOString().slice(0, 10)}T00:00:00.000Z`);
  const effectiveTo = input.effectiveTo
    ? new Date(`${new Date(input.effectiveTo).toISOString().slice(0, 10)}T00:00:00.000Z`)
    : null;
  if (effectiveTo && effectiveTo < effectiveFrom) {
    throw new BadRequestError("Policy effectiveTo cannot be before effectiveFrom.");
  }

  const created = await prisma.$transaction(async (tx) => {
    if (input.isDefault) {
      await tx.leavePolicy.updateMany({
        where: { companyId: company.id, isDefault: true },
        data: { isDefault: false },
      });
    }

    return tx.leavePolicy.create({
      data: {
        companyId: company.id,
        name: input.name,
        code: input.code,
        description: input.description ?? null,
        effectiveFrom,
        effectiveTo,
        excludeWeeklyOffs: input.excludeWeeklyOffs,
        excludeHolidays: input.excludeHolidays,
        allowPastDateLeave: input.allowPastDateLeave,
        maxPastDateDays: input.maxPastDateDays,
        probationRestricted: input.probationRestricted,
        probationMonths: input.probationMonths,
        joiningDateEligibilityDays: input.joiningDateEligibilityDays,
        requiresApproval: input.requiresApproval,
        reservePendingBalance: input.reservePendingBalance,
        allowApprovedCancellation: input.allowApprovedCancellation,
        requireCancellationApproval: input.requireCancellationApproval,
        allowManagerSelfApproval: input.allowManagerSelfApproval,
        requireEmergencyContact: input.requireEmergencyContact,
        isDefault: input.isDefault,
        rules: {
          create: input.rules.map((r) => ({
            leaveTypeId: r.leaveTypeId,
            annualAllocation: r.annualAllocation,
            monthlyAccrual: r.monthlyAccrual,
            carryForwardAllowed: r.carryForwardAllowed,
            maxCarryForward: r.maxCarryForward,
            maxAccumulation: r.maxAccumulation,
            probationAllowed: r.probationAllowed,
            requiresApproval: r.requiresApproval,
          })),
        },
      },
      include: LEAVE_POLICY_INCLUDE,
    });
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "CREATE",
    entityType: "LeavePolicy",
    entityId: created.id,
    summary: `Created leave policy ${created.name} (${created.code}) with ${input.rules.length} rule(s)`,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });

  return created;
}

export async function updateLeavePolicy(
  actor: AuthenticatedUser,
  id: string,
  rawInput: unknown,
  meta: RequestMetadata = {}
) {
  assertPermission(actor.role, PERMISSIONS.LEAVE_POLICY_MANAGE);
  const input = upsertLeavePolicySchema.parse(rawInput);

  const existing = await findLeavePolicyById(id);
  if (!existing) throw new NotFoundError("Leave policy not found");

  const dup = await prisma.leavePolicy.findFirst({
    where: {
      companyId: existing.companyId,
      code: input.code,
      NOT: { id },
    },
    select: { id: true },
  });
  if (dup) throw new ConflictError(`Policy code "${input.code}" is already in use.`);

  const effectiveFrom = new Date(`${new Date(input.effectiveFrom).toISOString().slice(0, 10)}T00:00:00.000Z`);
  const effectiveTo = input.effectiveTo
    ? new Date(`${new Date(input.effectiveTo).toISOString().slice(0, 10)}T00:00:00.000Z`)
    : null;
  if (effectiveTo && effectiveTo < effectiveFrom) {
    throw new BadRequestError("Policy effectiveTo cannot be before effectiveFrom.");
  }

  const updated = await prisma.$transaction(async (tx) => {
    if (input.isDefault) {
      await tx.leavePolicy.updateMany({
        where: { companyId: existing.companyId, isDefault: true, NOT: { id } },
        data: { isDefault: false },
      });
    }

    await tx.leavePolicyRule.deleteMany({ where: { policyId: id } });

    return tx.leavePolicy.update({
      where: { id },
      data: {
        name: input.name,
        code: input.code,
        description: input.description ?? null,
        effectiveFrom,
        effectiveTo,
        excludeWeeklyOffs: input.excludeWeeklyOffs,
        excludeHolidays: input.excludeHolidays,
        allowPastDateLeave: input.allowPastDateLeave,
        maxPastDateDays: input.maxPastDateDays,
        probationRestricted: input.probationRestricted,
        probationMonths: input.probationMonths,
        joiningDateEligibilityDays: input.joiningDateEligibilityDays,
        requiresApproval: input.requiresApproval,
        reservePendingBalance: input.reservePendingBalance,
        allowApprovedCancellation: input.allowApprovedCancellation,
        requireCancellationApproval: input.requireCancellationApproval,
        allowManagerSelfApproval: input.allowManagerSelfApproval,
        requireEmergencyContact: input.requireEmergencyContact,
        isDefault: input.isDefault,
        rules: {
          create: input.rules.map((r) => ({
            leaveTypeId: r.leaveTypeId,
            annualAllocation: r.annualAllocation,
            monthlyAccrual: r.monthlyAccrual,
            carryForwardAllowed: r.carryForwardAllowed,
            maxCarryForward: r.maxCarryForward,
            maxAccumulation: r.maxAccumulation,
            probationAllowed: r.probationAllowed,
            requiresApproval: r.requiresApproval,
          })),
        },
      },
      include: LEAVE_POLICY_INCLUDE,
    });
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "UPDATE",
    entityType: "LeavePolicy",
    entityId: updated.id,
    summary: `Updated leave policy ${updated.name} (${updated.code})`,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });

  return updated;
}

export async function assignLeavePolicy(
  actor: AuthenticatedUser,
  rawInput: unknown,
  meta: RequestMetadata = {}
) {
  assertPermission(actor.role, PERMISSIONS.LEAVE_POLICY_MANAGE);
  const input = assignLeavePolicySchema.parse(rawInput);

  const policy = await findLeavePolicyById(input.policyId);
  if (!policy || !policy.isActive) {
    throw new BadRequestError("Selected leave policy does not exist or is inactive.");
  }

  const effectiveFrom = new Date(`${new Date(input.effectiveFrom).toISOString().slice(0, 10)}T00:00:00.000Z`);
  const effectiveTo = input.effectiveTo
    ? new Date(`${new Date(input.effectiveTo).toISOString().slice(0, 10)}T00:00:00.000Z`)
    : null;
  if (effectiveTo && effectiveTo < effectiveFrom) {
    throw new BadRequestError("Assignment effectiveTo cannot precede effectiveFrom.");
  }

  const previousEnd = new Date(effectiveFrom.getTime() - 24 * 60 * 60 * 1000);
  const currentYear = effectiveFrom.getUTCFullYear();

  const createdAssignments = await prisma.$transaction(async (tx) => {
    const created: Prisma.LeavePolicyAssignmentGetPayload<{
      include: { policy: true; employee: true; department: true };
    }>[] = [];

    if (input.departmentId) {
      // Prevent conflicting assignment on the exact same start/overlap window unless closing prior open-ended
      const overlap = await tx.leavePolicyAssignment.findFirst({
        where: {
          departmentId: input.departmentId,
          isActive: true,
          effectiveFrom: { gte: effectiveFrom },
        },
      });
      if (overlap) {
        throw new ConflictError(
          `Department already has an active policy assignment starting ${overlap.effectiveFrom.toISOString().slice(0, 10)} or later.`
        );
      }

      await tx.leavePolicyAssignment.updateMany({
        where: { departmentId: input.departmentId, isActive: true },
        data: { isActive: false, effectiveTo: previousEnd },
      });

      const deptAssign = await tx.leavePolicyAssignment.create({
        data: {
          policyId: policy.id,
          departmentId: input.departmentId,
          assignedByUserId: actor.id,
          effectiveFrom,
          effectiveTo,
          isActive: true,
          notes: input.notes ?? null,
        },
        include: { policy: true, employee: true, department: true },
      });
      created.push(deptAssign);

      // Initialize balances for active employees in department
      const deptEmployees = await tx.employee.findMany({
        where: { departmentId: input.departmentId, isActive: true },
        select: { id: true },
      });
      for (const emp of deptEmployees) {
        for (const rule of policy.rules) {
          await ensureLeaveBalanceInTx(tx, {
            companyId: policy.companyId,
            employeeId: emp.id,
            leaveTypeId: rule.leaveTypeId,
            year: currentYear,
            initialAnnualAllocation: Number(rule.annualAllocation),
            actorUserId: actor.id,
          });
        }
      }
    }

    if (input.employeeIds && input.employeeIds.length > 0) {
      for (const empId of input.employeeIds) {
        const overlap = await tx.leavePolicyAssignment.findFirst({
          where: {
            employeeId: empId,
            isActive: true,
            effectiveFrom: { gte: effectiveFrom },
          },
        });
        if (overlap) {
          throw new ConflictError(
            `Employee already has an active policy assignment starting ${overlap.effectiveFrom.toISOString().slice(0, 10)} or later.`
          );
        }

        await tx.leavePolicyAssignment.updateMany({
          where: { employeeId: empId, isActive: true },
          data: { isActive: false, effectiveTo: previousEnd },
        });

        const empAssign = await tx.leavePolicyAssignment.create({
          data: {
            policyId: policy.id,
            employeeId: empId,
            assignedByUserId: actor.id,
            effectiveFrom,
            effectiveTo,
            isActive: true,
            notes: input.notes ?? null,
          },
          include: { policy: true, employee: true, department: true },
        });
        created.push(empAssign);

        for (const rule of policy.rules) {
          await ensureLeaveBalanceInTx(tx, {
            companyId: policy.companyId,
            employeeId: empId,
            leaveTypeId: rule.leaveTypeId,
            year: currentYear,
            initialAnnualAllocation: Number(rule.annualAllocation),
            actorUserId: actor.id,
          });
        }
      }
    }

    return created;
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "LEAVE_POLICY_ASSIGN",
    entityType: "LeavePolicy",
    entityId: policy.id,
    summary: `Assigned leave policy ${policy.name} effective ${effectiveFrom.toISOString().slice(0, 10)} (${createdAssignments.length} assignment(s))`,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });

  return { assignedCount: createdAssignments.length, assignments: createdAssignments };
}

// =============================================================================
// LEAVE BALANCES & MANUAL LEDGER ADJUSTMENTS
// =============================================================================

export async function getBalancesForEmployeeActor(
  actor: AuthenticatedUser,
  requestedEmployeeId?: string,
  yearParam?: number
) {
  const targetEmployeeId = requestedEmployeeId ?? actor.employeeId;
  if (!targetEmployeeId) {
    throw new BadRequestError("Linked employee profile required.");
  }

  if (targetEmployeeId !== actor.employeeId) {
    if (actor.role === "EMPLOYEE") {
      throw new ForbiddenError("Employees can only view their own leave balances.");
    }
    if (actor.role === "MANAGER") {
      assertPermission(actor.role, PERMISSIONS.LEAVE_READ_TEAM);
      const allowed = actor.employeeId
        ? await isEmployeeAssignedToManager(targetEmployeeId, actor.employeeId)
        : false;
      if (!allowed) {
        throw new ForbiddenError("Cannot view leave balances for unassigned employees.");
      }
    } else {
      assertPermission(actor.role, PERMISSIONS.LEAVE_READ_ALL);
    }
  } else {
    assertPermission(actor.role, PERMISSIONS.LEAVE_SELF);
  }

  const employee = await prisma.employee.findUnique({
    where: { id: targetEmployeeId },
    select: {
      id: true,
      companyId: true,
      departmentId: true,
      employmentType: true,
      gender: true,
      firstName: true,
      lastName: true,
      employeeCode: true,
    },
  });
  if (!employee) throw new NotFoundError("Employee not found");

  const year = yearParam ?? new Date().getUTCFullYear();
  const today = new Date(`${new Date().toISOString().slice(0, 10)}T00:00:00.000Z`);

  const policy = await resolveEffectiveLeavePolicy(
    employee.companyId,
    employee.id,
    employee.departmentId,
    today
  );

  const activeLeaveTypes = await prisma.leaveType.findMany({
    where: { companyId: employee.companyId, isActive: true },
    orderBy: { name: "asc" },
  });

  // Sync missing annual balances strictly from effective policy rules or leave type defaults
  await prisma.$transaction(async (tx) => {
    for (const lt of activeLeaveTypes) {
      const deptMatch =
        lt.applicableDepartmentIds.length === 0 ||
        (employee.departmentId && lt.applicableDepartmentIds.includes(employee.departmentId));
      const empTypeMatch =
        lt.applicableEmploymentTypes.length === 0 ||
        lt.applicableEmploymentTypes.includes(employee.employmentType);
      const genderMatch =
        lt.applicableGenders.length === 0 ||
        (employee.gender && lt.applicableGenders.includes(employee.gender));

      if (!deptMatch || !empTypeMatch || !genderMatch) continue;

      const rule = policy?.rules.find((r) => r.leaveTypeId === lt.id);
      const annualAlloc = rule
        ? Number(rule.annualAllocation)
        : Number(lt.maxAnnualAllocation);

      await ensureLeaveBalanceInTx(tx, {
        companyId: employee.companyId,
        employeeId: employee.id,
        leaveTypeId: lt.id,
        year,
        initialAnnualAllocation: annualAlloc,
        actorUserId: actor.id,
      });
    }
  });

  const balances = await prisma.leaveBalance.findMany({
    where: { employeeId: employee.id, year },
    include: {
      leaveType: {
        select: {
          id: true,
          name: true,
          code: true,
          isPaid: true,
          halfDayAllowed: true,
          negativeBalanceAllowed: true,
          requiresDocument: true,
          minNoticeDays: true,
          maxConsecutiveDays: true,
          isActive: true,
        },
      },
    },
    orderBy: { leaveType: { name: "asc" } },
  });

  return {
    year,
    employee: {
      id: employee.id,
      employeeCode: employee.employeeCode,
      name: `${employee.firstName} ${employee.lastName}`,
    },
    policy: policy
      ? { id: policy.id, name: policy.name, code: policy.code }
      : null,
    balances,
  };
}

export async function getBalanceLedgerForActor(
  actor: AuthenticatedUser,
  params: { employeeId?: string; leaveTypeId?: string; year?: number }
) {
  const targetEmployeeId = params.employeeId ?? actor.employeeId;
  if (!targetEmployeeId && !isFullAccessRole(actor.role)) {
    throw new BadRequestError("Linked employee profile required.");
  }

  if (actor.role === "EMPLOYEE" && targetEmployeeId !== actor.employeeId) {
    throw new ForbiddenError("Employees can only view their own balance ledger.");
  }
  if (actor.role === "MANAGER" && targetEmployeeId && targetEmployeeId !== actor.employeeId) {
    const subs = actor.employeeId ? await listActiveSubordinateIds(actor.employeeId) : [];
    if (!subs.includes(targetEmployeeId)) {
      throw new ForbiddenError("Cannot view balance ledger for unassigned employees.");
    }
  }

  return prisma.leaveBalanceTransaction.findMany({
    where: {
      ...(targetEmployeeId ? { employeeId: targetEmployeeId } : {}),
      ...(params.leaveTypeId ? { leaveTypeId: params.leaveTypeId } : {}),
      ...(params.year ? { year: params.year } : {}),
    },
    orderBy: { createdAt: "desc" },
    take: 100,
    include: {
      employee: {
        select: { id: true, employeeCode: true, firstName: true, lastName: true },
      },
      leaveType: { select: { id: true, name: true, code: true } },
    },
  });
}

export async function adjustLeaveBalanceManually(
  actor: AuthenticatedUser,
  rawInput: unknown,
  meta: RequestMetadata = {}
) {
  assertPermission(actor.role, PERMISSIONS.LEAVE_BALANCE_ADJUST);
  const input = manualBalanceAdjustmentSchema.parse(rawInput);

  const employee = await prisma.employee.findUnique({
    where: { id: input.employeeId },
    select: {
      id: true,
      companyId: true,
      userId: true,
      firstName: true,
      lastName: true,
      employeeCode: true,
    },
  });
  if (!employee) throw new NotFoundError("Employee not found");

  const leaveType = await prisma.leaveType.findUnique({
    where: { id: input.leaveTypeId },
    select: { id: true, name: true, code: true },
  });
  if (!leaveType) throw new NotFoundError("Leave type not found");

  const result = await prisma.$transaction(async (tx) => {
    const bal = await ensureLeaveBalanceInTx(tx, {
      companyId: employee.companyId,
      employeeId: employee.id,
      leaveTypeId: leaveType.id,
      year: input.year,
      initialAnnualAllocation: 0,
      actorUserId: actor.id,
    });

    const updateFields: Record<string, number> = {};
    if (input.transactionType === "ANNUAL_ALLOCATION") {
      updateFields.annualAllocationDelta = input.daysDelta;
    } else if (input.transactionType === "MONTHLY_ACCRUAL") {
      updateFields.accruedDelta = input.daysDelta;
    } else if (input.transactionType === "CARRY_FORWARD") {
      updateFields.carryForwardDelta = input.daysDelta;
    } else if (input.transactionType === "EXPIRED") {
      updateFields.expiredDelta = Math.abs(input.daysDelta);
    } else if (input.transactionType === "ENCASHMENT") {
      updateFields.encashedDelta = Math.abs(input.daysDelta);
    } else {
      updateFields.manualAdjustmentDelta = input.daysDelta;
    }

    const signedDelta =
      input.transactionType === "EXPIRED" || input.transactionType === "ENCASHMENT"
        ? -Math.abs(input.daysDelta)
        : roundLeaveDays(input.daysDelta);

    return recordBalanceLedgerChangeInTx(tx, {
      balanceId: bal.id,
      companyId: employee.companyId,
      employeeId: employee.id,
      leaveTypeId: leaveType.id,
      year: input.year,
      transactionType: input.transactionType,
      deltaDays: signedDelta,
      updateFields,
      reason: input.reason,
      actorUserId: actor.id,
    });
  });

  await Promise.all([
    recordAuditLog({
      actorUserId: actor.id,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: "LEAVE_BALANCE_ADJUST",
      entityType: "LeaveBalance",
      entityId: result.updatedBalance.id,
      summary: `Adjusted ${leaveType.code} balance for ${employee.employeeCode} (${input.year}) by ${input.daysDelta}d: ${input.reason}`,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    }),
    sendNotification({
      userId: employee.userId,
      type: "LEAVE_BALANCE_ADJUSTED",
      title: "Leave Balance Updated",
      message: `Your ${leaveType.name} balance (${input.year}) was adjusted by ${input.daysDelta > 0 ? `+${input.daysDelta}` : input.daysDelta} day(s). Reason: ${input.reason}`,
      linkUrl: "/leaves/balances",
    }),
  ]);

  return result;
}
