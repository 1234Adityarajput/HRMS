import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db/prisma";
import {
  computeAvailableBalance,
  roundLeaveDays,
} from "@/modules/leaves/utils/leave-calculator";
import { ConflictError } from "@/utils/errors";

export const LEAVE_POLICY_INCLUDE = {
  rules: {
    include: {
      leaveType: {
        select: {
          id: true,
          name: true,
          code: true,
          isPaid: true,
          isActive: true,
          halfDayAllowed: true,
          negativeBalanceAllowed: true,
        },
      },
    },
    orderBy: { leaveType: { name: "asc" as const } },
  },
  assignments: {
    where: { isActive: true },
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
      department: { select: { id: true, name: true, code: true } },
    },
  },
} satisfies Prisma.LeavePolicyInclude;

export const LEAVE_APPLICATION_INCLUDE = {
  leaveType: {
    select: {
      id: true,
      name: true,
      code: true,
      isPaid: true,
      halfDayAllowed: true,
      requiresDocument: true,
    },
  },
  policy: {
    select: {
      id: true,
      name: true,
      code: true,
      allowApprovedCancellation: true,
      requireCancellationApproval: true,
      reservePendingBalance: true,
    },
  },
  employee: {
    select: {
      id: true,
      employeeCode: true,
      firstName: true,
      lastName: true,
      workEmail: true,
      userId: true,
      departmentId: true,
      employmentType: true,
      employmentStatus: true,
      joiningDate: true,
      gender: true,
      department: { select: { id: true, name: true, code: true } },
      designation: { select: { id: true, title: true } },
    },
  },
  assignedApprover: {
    select: {
      id: true,
      employeeCode: true,
      firstName: true,
      lastName: true,
      workEmail: true,
      userId: true,
    },
  },
  approvals: {
    orderBy: { createdAt: "asc" as const },
  },
  cancellations: {
    orderBy: { createdAt: "desc" as const },
  },
} satisfies Prisma.LeaveApplicationInclude;

export async function findLeaveTypeById(id: string) {
  return prisma.leaveType.findUnique({
    where: { id },
    include: {
      _count: { select: { applications: true, policyRules: true, balances: true } },
    },
  });
}

export async function queryLeaveTypes(params: {
  where: Prisma.LeaveTypeWhereInput;
  skip: number;
  take: number;
}) {
  return Promise.all([
    prisma.leaveType.findMany({
      where: params.where,
      orderBy: [{ isActive: "desc" }, { name: "asc" }],
      skip: params.skip,
      take: params.take,
      include: {
        _count: { select: { applications: true, policyRules: true } },
      },
    }),
    prisma.leaveType.count({ where: params.where }),
  ]);
}

export async function findLeavePolicyById(id: string) {
  return prisma.leavePolicy.findUnique({
    where: { id },
    include: LEAVE_POLICY_INCLUDE,
  });
}

export async function resolveEffectiveLeavePolicy(
  companyId: string,
  employeeId: string,
  departmentId: string | null | undefined,
  onDate: Date
) {
  // 1. Direct employee assignment active on date
  const empAssignment = await prisma.leavePolicyAssignment.findFirst({
    where: {
      employeeId,
      isActive: true,
      effectiveFrom: { lte: onDate },
      OR: [{ effectiveTo: null }, { effectiveTo: { gte: onDate } }],
      policy: { isActive: true },
    },
    orderBy: { effectiveFrom: "desc" },
    include: { policy: { include: LEAVE_POLICY_INCLUDE } },
  });
  if (empAssignment) return empAssignment.policy;

  // 2. Department assignment active on date
  if (departmentId) {
    const deptAssignment = await prisma.leavePolicyAssignment.findFirst({
      where: {
        departmentId,
        isActive: true,
        effectiveFrom: { lte: onDate },
        OR: [{ effectiveTo: null }, { effectiveTo: { gte: onDate } }],
        policy: { isActive: true },
      },
      orderBy: { effectiveFrom: "desc" },
      include: { policy: { include: LEAVE_POLICY_INCLUDE } },
    });
    if (deptAssignment) return deptAssignment.policy;
  }

  // 3. Company default policy active on date
  const defaultPolicy = await prisma.leavePolicy.findFirst({
    where: {
      companyId,
      isActive: true,
      isDefault: true,
      effectiveFrom: { lte: onDate },
      OR: [{ effectiveTo: null }, { effectiveTo: { gte: onDate } }],
    },
    orderBy: { effectiveFrom: "desc" },
    include: LEAVE_POLICY_INCLUDE,
  });
  if (defaultPolicy) return defaultPolicy;

  // Fallback: any active company policy effective by date
  return prisma.leavePolicy.findFirst({
    where: {
      companyId,
      isActive: true,
      effectiveFrom: { lte: onDate },
      OR: [{ effectiveTo: null }, { effectiveTo: { gte: onDate } }],
    },
    orderBy: { effectiveFrom: "desc" },
    include: LEAVE_POLICY_INCLUDE,
  });
}

export async function ensureLeaveBalanceInTx(
  tx: Prisma.TransactionClient,
  params: {
    companyId: string;
    employeeId: string;
    leaveTypeId: string;
    year: number;
    initialAnnualAllocation?: number;
    actorUserId?: string | null;
  }
) {
  const existing = await tx.leaveBalance.findUnique({
    where: {
      employeeId_leaveTypeId_year: {
        employeeId: params.employeeId,
        leaveTypeId: params.leaveTypeId,
        year: params.year,
      },
    },
  });
  if (existing) return existing;

  const alloc = roundLeaveDays(params.initialAnnualAllocation ?? 0);
  const created = await tx.leaveBalance.create({
    data: {
      companyId: params.companyId,
      employeeId: params.employeeId,
      leaveTypeId: params.leaveTypeId,
      year: params.year,
      annualAllocation: alloc,
      availableDays: alloc,
    },
  });

  if (alloc > 0) {
    await tx.leaveBalanceTransaction.create({
      data: {
        companyId: params.companyId,
        leaveBalanceId: created.id,
        employeeId: params.employeeId,
        leaveTypeId: params.leaveTypeId,
        year: params.year,
        transactionType: "ANNUAL_ALLOCATION",
        days: alloc,
        balanceBefore: 0,
        balanceAfter: alloc,
        referenceKey: `init_alloc:${params.employeeId}:${params.leaveTypeId}:${params.year}`,
        reason: `Initial ${params.year} annual leave allocation`,
        createdByUserId: params.actorUserId ?? null,
      },
    });
  }

  return created;
}

export async function recordBalanceLedgerChangeInTx(
  tx: Prisma.TransactionClient,
  params: {
    balanceId: string;
    companyId: string;
    employeeId: string;
    leaveTypeId: string;
    year: number;
    leaveApplicationId?: string | null;
    transactionType: Prisma.LeaveBalanceTransactionCreateInput["transactionType"];
    deltaDays: number; // Positive increases available/credit, negative reduces available
    updateFields: Partial<{
      openingDelta: number;
      annualAllocationDelta: number;
      accruedDelta: number;
      usedDelta: number;
      pendingDelta: number;
      carryForwardDelta: number;
      expiredDelta: number;
      manualAdjustmentDelta: number;
      encashedDelta: number;
    }>;
    referenceKey?: string;
    reason: string;
    actorUserId?: string | null;
  }
) {
  if (params.referenceKey) {
    const duplicate = await tx.leaveBalanceTransaction.findUnique({
      where: { referenceKey: params.referenceKey },
      select: { id: true },
    });
    if (duplicate) {
      throw new ConflictError(
        `Duplicate leave balance transaction blocked (${params.referenceKey}).`
      );
    }
  }

  const current = await tx.leaveBalance.findUniqueOrThrow({
    where: { id: params.balanceId },
  });

  const balanceBefore = Number(current.availableDays);
  const nextOpening = roundLeaveDays(
    Number(current.openingBalance) + (params.updateFields.openingDelta ?? 0)
  );
  const nextAlloc = roundLeaveDays(
    Number(current.annualAllocation) +
      (params.updateFields.annualAllocationDelta ?? 0)
  );
  const nextAccrued = roundLeaveDays(
    Number(current.accruedBalance) + (params.updateFields.accruedDelta ?? 0)
  );
  const nextUsed = roundLeaveDays(
    Math.max(0, Number(current.usedDays) + (params.updateFields.usedDelta ?? 0))
  );
  const nextPending = roundLeaveDays(
    Math.max(
      0,
      Number(current.pendingDays) + (params.updateFields.pendingDelta ?? 0)
    )
  );
  const nextCarry = roundLeaveDays(
    Number(current.carryForwardDays) +
      (params.updateFields.carryForwardDelta ?? 0)
  );
  const nextExpired = roundLeaveDays(
    Number(current.expiredDays) + (params.updateFields.expiredDelta ?? 0)
  );
  const nextManual = roundLeaveDays(
    Number(current.manualAdjustmentDays) +
      (params.updateFields.manualAdjustmentDelta ?? 0)
  );
  const nextEncashed = roundLeaveDays(
    Number(current.encashedDays) + (params.updateFields.encashedDelta ?? 0)
  );

  const balanceAfter = computeAvailableBalance({
    openingBalance: nextOpening,
    annualAllocation: nextAlloc,
    accruedBalance: nextAccrued,
    carryForwardDays: nextCarry,
    manualAdjustmentDays: nextManual,
    usedDays: nextUsed,
    pendingDays: nextPending,
    expiredDays: nextExpired,
    encashedDays: nextEncashed,
  });

  const updatedBalance = await tx.leaveBalance.update({
    where: { id: current.id },
    data: {
      openingBalance: nextOpening,
      annualAllocation: nextAlloc,
      accruedBalance: nextAccrued,
      usedDays: nextUsed,
      pendingDays: nextPending,
      carryForwardDays: nextCarry,
      expiredDays: nextExpired,
      manualAdjustmentDays: nextManual,
      encashedDays: nextEncashed,
      availableDays: balanceAfter,
    },
  });

  const txn = await tx.leaveBalanceTransaction.create({
    data: {
      companyId: params.companyId,
      leaveBalanceId: current.id,
      employeeId: params.employeeId,
      leaveTypeId: params.leaveTypeId,
      leaveApplicationId: params.leaveApplicationId ?? null,
      year: params.year,
      transactionType: params.transactionType,
      days: roundLeaveDays(params.deltaDays),
      balanceBefore,
      balanceAfter,
      referenceKey: params.referenceKey ?? null,
      reason: params.reason,
      createdByUserId: params.actorUserId ?? null,
    },
  });

  return { updatedBalance, txn };
}
