import { isFullAccessRole } from "@/types/auth";
import Decimal from "decimal.js";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db/prisma";
import { assertPermission, PERMISSIONS } from "@/lib/permissions/rbac";
import { recordAuditLog } from "@/modules/audit/services/audit.service";
import type { RequestMetadata } from "@/modules/auth/services/auth.service";
import { sendNotification } from "@/modules/notifications/services/notification.service";
import {
  advanceLoanDecisionSchema,
  bonusDecisionSchema,
  createAdvanceSchema,
  createBonusSchema,
  createIncentiveSchema,
  createLoanSchema,
  payrollReportQuerySchema,
  updatePaymentStatusSchema,
} from "@/modules/payroll/schemas/payroll.schema";
import { maskAccountNumber } from "@/modules/payroll/services/salary-statutory.service";
import {
  moneyNumber,
  roundMoney,
  toDec,
} from "@/modules/payroll/utils/payroll-calculator";
import { getPrimaryCompany } from "@/repositories/company.repository";
import { isEmployeeAssignedToManager } from "@/repositories/employee.repository";
import type { AuthenticatedUser } from "@/types/auth";
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from "@/utils/errors";
import { getExportAdapter, type ExportColumn } from "@/utils/export";

// =============================================================================
// BONUSES & INCENTIVES
// =============================================================================

export async function listBonusesForActor(
  actor: AuthenticatedUser,
  payMonth?: string
) {
  assertPermission(actor.role, PERMISSIONS.PAYROLL_SALARY_READ);
  return prisma.bonus.findMany({
    where: payMonth ? { payMonth } : {},
    orderBy: [{ payMonth: "desc" }, { createdAt: "desc" }],
    include: {
      employee: {
        select: {
          id: true,
          employeeCode: true,
          firstName: true,
          lastName: true,
          department: { select: { name: true } },
        },
      },
      department: { select: { name: true } },
    },
  });
}

export async function createBonusForAdmin(
  actor: AuthenticatedUser,
  rawInput: unknown,
  meta: RequestMetadata = {}
) {
  assertPermission(actor.role, PERMISSIONS.PAYROLL_PROCESS);
  const input = createBonusSchema.parse(rawInput);
  const emp = await prisma.employee.findUnique({
    where: { id: input.employeeId },
    select: { id: true, companyId: true, employeeCode: true, departmentId: true },
  });
  if (!emp) throw new NotFoundError("Employee not found");

  const created = await prisma.bonus.create({
    data: {
      companyId: emp.companyId,
      employeeId: emp.id,
      departmentId: input.departmentId ?? emp.departmentId ?? null,
      bonusType: input.bonusType,
      title: input.title,
      amount: input.amount,
      payMonth: input.payMonth,
      isRecurring: input.isRecurring,
      remarks: input.remarks ?? null,
    },
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "CREATE",
    entityType: "Bonus",
    entityId: created.id,
    summary: `Created ${input.bonusType} bonus "${input.title}" (${input.amount}) for ${emp.employeeCode}`,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });

  return created;
}

export async function decideBonusForAdmin(
  actor: AuthenticatedUser,
  bonusId: string,
  rawInput: unknown,
  meta: RequestMetadata = {}
) {
  assertPermission(actor.role, PERMISSIONS.PAYROLL_APPROVE);
  const input = bonusDecisionSchema.parse(rawInput);

  const existing = await prisma.bonus.findUnique({ where: { id: bonusId } });
  if (!existing) throw new NotFoundError("Bonus entry not found");
  if (existing.status === "PAID") {
    throw new ConflictError("Paid bonus entries cannot be modified.");
  }

  const nextStatus = input.decision === "approve" ? "APPROVED" : "REJECTED";
  const updated = await prisma.bonus.update({
    where: { id: bonusId },
    data: {
      status: nextStatus,
      approvedByUserId: actor.id,
      approvedAt: new Date(),
      ...(input.remarks ? { remarks: input.remarks } : {}),
    },
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: input.decision === "approve" ? "BONUS_APPROVE" : "BONUS_REJECT",
    entityType: "Bonus",
    entityId: updated.id,
    summary: `${nextStatus} bonus "${updated.title}"`,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });

  return updated;
}

export async function listIncentivesForActor(actor: AuthenticatedUser) {
  if (isFullAccessRole(actor.role)) {
    assertPermission(actor.role, PERMISSIONS.PAYROLL_SALARY_READ);
    return prisma.incentive.findMany({
      orderBy: [{ payMonth: "desc" }, { createdAt: "desc" }],
      include: {
        employee: {
          select: {
            id: true,
            employeeCode: true,
            firstName: true,
            lastName: true,
            department: { select: { name: true } },
          },
        },
      },
    });
  }
  assertPermission(actor.role, PERMISSIONS.PAYROLL_INCENTIVE_APPROVE);
  return prisma.incentive.findMany({
    where: { proposedByUserId: actor.id },
    orderBy: [{ payMonth: "desc" }],
    include: {
      employee: {
        select: { id: true, employeeCode: true, firstName: true, lastName: true },
      },
    },
  });
}

export async function createIncentiveForActor(
  actor: AuthenticatedUser,
  rawInput: unknown,
  meta: RequestMetadata = {}
) {
  assertPermission(actor.role, PERMISSIONS.PAYROLL_INCENTIVE_APPROVE);
  const input = createIncentiveSchema.parse(rawInput);

  if (actor.role === "MANAGER") {
    const allowed = actor.employeeId
      ? await isEmployeeAssignedToManager(input.employeeId, actor.employeeId)
      : false;
    if (!allowed) {
      throw new ForbiddenError("Managers can only propose incentives for assigned team members.");
    }
  }

  const emp = await prisma.employee.findUnique({
    where: { id: input.employeeId },
    select: { id: true, companyId: true, employeeCode: true, departmentId: true },
  });
  if (!emp) throw new NotFoundError("Employee not found");

  const created = await prisma.incentive.create({
    data: {
      companyId: emp.companyId,
      employeeId: emp.id,
      departmentId: input.departmentId ?? emp.departmentId ?? null,
      title: input.title,
      amount: input.amount,
      payMonth: input.payMonth,
      remarks: input.remarks ?? null,
      proposedByUserId: actor.id,
    },
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "CREATE",
    entityType: "Incentive",
    entityId: created.id,
    summary: `Proposed performance incentive "${input.title}" (${input.amount}) for ${emp.employeeCode}`,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });

  return created;
}

export async function decideIncentiveForAdmin(
  actor: AuthenticatedUser,
  incentiveId: string,
  rawInput: unknown,
  meta: RequestMetadata = {}
) {
  assertPermission(actor.role, PERMISSIONS.PAYROLL_APPROVE);
  const input = bonusDecisionSchema.parse(rawInput);

  const existing = await prisma.incentive.findUnique({ where: { id: incentiveId } });
  if (!existing) throw new NotFoundError("Incentive entry not found");
  if (existing.status === "PAID") {
    throw new ConflictError("Paid incentives cannot be modified.");
  }

  const updated = await prisma.incentive.update({
    where: { id: incentiveId },
    data: {
      status: input.decision === "approve" ? "APPROVED" : "REJECTED",
      approvedByUserId: actor.id,
      approvedAt: new Date(),
      ...(input.remarks ? { remarks: input.remarks } : {}),
    },
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: input.decision === "approve" ? "BONUS_APPROVE" : "BONUS_REJECT",
    entityType: "Incentive",
    entityId: updated.id,
    summary: `${updated.status} incentive "${updated.title}"`,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });

  return updated;
}

// =============================================================================
// SALARY ADVANCES & EMPLOYEE LOANS
// =============================================================================

export async function listAdvancesAndLoansForActor(
  actor: AuthenticatedUser,
  employeeIdParam?: string
) {
  let targetEmpId = actor.employeeId ?? undefined;
  if (isFullAccessRole(actor.role)) {
    assertPermission(actor.role, PERMISSIONS.PAYROLL_ADVANCE_MANAGE);
    targetEmpId = employeeIdParam;
  } else {
    assertPermission(actor.role, PERMISSIONS.PAYROLL_SELF);
    if (employeeIdParam && employeeIdParam !== actor.employeeId) {
      throw new ForbiddenError("You can only view your own advance and loan records.");
    }
  }

  const [advances, loans, repayments] = await Promise.all([
    prisma.salaryAdvance.findMany({
      where: targetEmpId ? { employeeId: targetEmpId } : {},
      orderBy: { createdAt: "desc" },
      include: {
        employee: {
          select: { id: true, employeeCode: true, firstName: true, lastName: true },
        },
      },
    }),
    prisma.employeeLoan.findMany({
      where: targetEmpId ? { employeeId: targetEmpId } : {},
      orderBy: { createdAt: "desc" },
      include: {
        employee: {
          select: { id: true, employeeCode: true, firstName: true, lastName: true },
        },
      },
    }),
    prisma.loanRepayment.findMany({
      where: targetEmpId ? { employeeId: targetEmpId } : {},
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
  ]);

  return { advances, loans, repayments };
}

export async function createSalaryAdvanceForActor(
  actor: AuthenticatedUser,
  rawInput: unknown,
  meta: RequestMetadata = {}
) {
  assertPermission(actor.role, PERMISSIONS.PAYROLL_SELF);
  if (!actor.employeeId) throw new BadRequestError("Linked employee profile required");
  const input = createAdvanceSchema.parse(rawInput);

  const emp = await prisma.employee.findUnique({
    where: { id: actor.employeeId },
    select: { id: true, companyId: true, employeeCode: true },
  });
  if (!emp) throw new NotFoundError("Employee not found");

  const created = await prisma.salaryAdvance.create({
    data: {
      companyId: emp.companyId,
      employeeId: emp.id,
      amount: input.amount,
      monthlyRecovery: input.monthlyRecovery,
      outstandingBalance: input.amount,
      startMonth: input.startMonth,
      reason: input.reason,
      status: "PENDING",
    },
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "CREATE",
    entityType: "SalaryAdvance",
    entityId: created.id,
    summary: `Requested salary advance of ${input.amount} (${emp.employeeCode})`,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });

  return created;
}

export async function createEmployeeLoanForActor(
  actor: AuthenticatedUser,
  rawInput: unknown,
  meta: RequestMetadata = {}
) {
  assertPermission(actor.role, PERMISSIONS.PAYROLL_SELF);
  if (!actor.employeeId) throw new BadRequestError("Linked employee profile required");
  const input = createLoanSchema.parse(rawInput);

  const emp = await prisma.employee.findUnique({
    where: { id: actor.employeeId },
    select: { id: true, companyId: true, employeeCode: true },
  });
  if (!emp) throw new NotFoundError("Employee not found");

  const totalPayable = roundMoney(
    toDec(input.principalAmount).mul(
      Decimal.sum(
        1,
        toDec(input.interestRateAnnual).div(100).mul(input.tenureMonths).div(12)
      )
    )
  );

  const created = await prisma.employeeLoan.create({
    data: {
      companyId: emp.companyId,
      employeeId: emp.id,
      loanType: input.loanType,
      principalAmount: input.principalAmount,
      interestRateAnnual: input.interestRateAnnual,
      tenureMonths: input.tenureMonths,
      monthlyEmi: input.monthlyEmi,
      outstandingBalance: moneyNumber(totalPayable),
      startMonth: input.startMonth,
      reason: input.reason,
      status: "PENDING",
    },
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "CREATE",
    entityType: "EmployeeLoan",
    entityId: created.id,
    summary: `Requested ${input.loanType} loan of ${input.principalAmount} (${emp.employeeCode})`,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });

  return created;
}

export async function decideAdvanceForAdmin(
  actor: AuthenticatedUser,
  id: string,
  rawInput: unknown,
  meta: RequestMetadata = {}
) {
  assertPermission(actor.role, PERMISSIONS.PAYROLL_ADVANCE_MANAGE);
  const input = advanceLoanDecisionSchema.parse(rawInput);

  const existing = await prisma.salaryAdvance.findUnique({
    where: { id },
    include: { employee: { select: { userId: true, employeeCode: true } } },
  });
  if (!existing) throw new NotFoundError("Salary advance request not found");

  const statusMap: Record<typeof input.decision, "APPROVED" | "REJECTED" | "DISBURSED" | "CLOSED"> = {
    approve: "APPROVED",
    reject: "REJECTED",
    disburse: "DISBURSED",
    close: "CLOSED",
  };
  const nextStatus = statusMap[input.decision];

  const updated = await prisma.salaryAdvance.update({
    where: { id },
    data: {
      status: nextStatus,
      ...(input.monthlyRecovery ? { monthlyRecovery: input.monthlyRecovery } : {}),
      ...(input.startMonth ? { startMonth: input.startMonth } : {}),
      ...(input.decision === "disburse" ? { disbursedAt: new Date() } : {}),
      ...(input.decision === "close" ? { outstandingBalance: 0 } : {}),
      reviewedByUserId: actor.id,
      reviewedAt: new Date(),
      reviewComment: input.comment ?? null,
    },
  });

  await Promise.all([
    recordAuditLog({
      actorUserId: actor.id,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: input.decision === "reject" ? "ADVANCE_REJECT" : "ADVANCE_APPROVE",
      entityType: "SalaryAdvance",
      entityId: updated.id,
      summary: `Updated salary advance for ${existing.employee.employeeCode} -> ${nextStatus}`,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    }),
    sendNotification({
      userId: existing.employee.userId,
      type: "ADVANCE_DECISION",
      title: `Salary Advance ${nextStatus}`,
      message: `Your salary advance request (${Number(existing.amount)}) is now ${nextStatus}.`,
      linkUrl: "/payroll/advances",
    }),
  ]);

  return updated;
}

export async function decideLoanForAdmin(
  actor: AuthenticatedUser,
  id: string,
  rawInput: unknown,
  meta: RequestMetadata = {}
) {
  assertPermission(actor.role, PERMISSIONS.PAYROLL_ADVANCE_MANAGE);
  const input = advanceLoanDecisionSchema.parse(rawInput);

  const existing = await prisma.employeeLoan.findUnique({
    where: { id },
    include: { employee: { select: { userId: true, employeeCode: true } } },
  });
  if (!existing) throw new NotFoundError("Employee loan request not found");

  const statusMap: Record<typeof input.decision, "APPROVED" | "REJECTED" | "DISBURSED" | "CLOSED"> = {
    approve: "APPROVED",
    reject: "REJECTED",
    disburse: "DISBURSED",
    close: "CLOSED",
  };
  const nextStatus = statusMap[input.decision];

  const updated = await prisma.employeeLoan.update({
    where: { id },
    data: {
      status: nextStatus,
      ...(input.monthlyRecovery ? { monthlyEmi: input.monthlyRecovery } : {}),
      ...(input.startMonth ? { startMonth: input.startMonth } : {}),
      ...(input.decision === "disburse" ? { disbursedAt: new Date() } : {}),
      ...(input.decision === "close" ? { outstandingBalance: 0 } : {}),
      reviewedByUserId: actor.id,
      reviewedAt: new Date(),
      reviewComment: input.comment ?? null,
    },
  });

  await Promise.all([
    recordAuditLog({
      actorUserId: actor.id,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: input.decision === "reject" ? "LOAN_REJECT" : "LOAN_APPROVE",
      entityType: "EmployeeLoan",
      entityId: updated.id,
      summary: `Updated loan for ${existing.employee.employeeCode} -> ${nextStatus}`,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    }),
    sendNotification({
      userId: existing.employee.userId,
      type: "LOAN_DECISION",
      title: `Loan Request ${nextStatus}`,
      message: `Your ${existing.loanType} loan request is now ${nextStatus}.`,
      linkUrl: "/payroll/advances",
    }),
  ]);

  return updated;
}

// =============================================================================
// PAYROLL PAYMENTS & BANK TRANSFER EXPORTS
// =============================================================================

export async function listPayrollPaymentsForAdmin(
  actor: AuthenticatedUser,
  payrollRunId?: string
) {
  assertPermission(actor.role, PERMISSIONS.PAYROLL_PAYMENT_MANAGE);
  return prisma.payrollPayment.findMany({
    where: payrollRunId ? { payrollRunId } : {},
    orderBy: [{ createdAt: "desc" }],
    include: {
      payrollRun: { select: { monthKey: true, financialYear: true } },
      employee: {
        select: {
          id: true,
          employeeCode: true,
          firstName: true,
          lastName: true,
          department: { select: { name: true } },
          payrollProfile: {
            select: {
              bankName: true,
              bankAccountNumber: true,
              bankIfscCode: true,
            },
          },
        },
      },
    },
  });
}

export async function updatePayrollPaymentStatus(
  actor: AuthenticatedUser,
  paymentId: string,
  rawInput: unknown,
  meta: RequestMetadata = {}
) {
  assertPermission(actor.role, PERMISSIONS.PAYROLL_PAYMENT_MANAGE);
  const input = updatePaymentStatusSchema.parse(rawInput);

  const existing = await prisma.payrollPayment.findUnique({
    where: { id: paymentId },
    include: {
      employee: { select: { userId: true, employeeCode: true } },
      payrollRun: { select: { id: true, monthKey: true } },
    },
  });
  if (!existing) throw new NotFoundError("Payment record not found");

  const updated = await prisma.payrollPayment.update({
    where: { id: paymentId },
    data: {
      status: input.status,
      paymentDate: input.paymentDate
        ? new Date(`${new Date(input.paymentDate).toISOString().slice(0, 10)}T00:00:00.000Z`)
        : input.status === "PAID"
          ? new Date()
          : null,
      referenceNumber: input.referenceNumber ?? null,
      remarks: input.remarks ?? null,
      updatedByUserId: actor.id,
    },
  });

  if (input.status === "PAID") {
    const unpaid = await prisma.payrollPayment.count({
      where: {
        payrollRunId: existing.payrollRunId,
        status: { not: "PAID" },
      },
    });
    if (unpaid === 0) {
      await prisma.payrollRun.update({
        where: { id: existing.payrollRunId },
        data: { status: "PAID", paidAt: new Date() },
      });
    }
  }

  await Promise.all([
    recordAuditLog({
      actorUserId: actor.id,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: input.status === "PAID" ? "PAYROLL_PAID" : "UPDATE",
      entityType: "PayrollPayment",
      entityId: updated.id,
      summary: `Marked payment for ${existing.employee.employeeCode} (${existing.payrollRun.monthKey}) as ${input.status}`,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    }),
    ...(input.status === "PAID"
      ? [
          sendNotification({
            userId: existing.employee.userId,
            type: "PAYROLL_PAID",
            title: `Salary Paid (${existing.payrollRun.monthKey})`,
            message: `Your salary payment for ${existing.payrollRun.monthKey} (${Number(updated.amount)}) has been processed.`,
            linkUrl: "/payroll/payslips",
          }),
        ]
      : []),
  ]);

  return updated;
}

export async function exportBankTransferSheet(
  actor: AuthenticatedUser,
  payrollRunId: string,
  format: "csv" | "xlsx" = "csv",
  meta: RequestMetadata = {}
) {
  assertPermission(actor.role, PERMISSIONS.PAYROLL_PAYMENT_MANAGE);

  const run = await prisma.payrollRun.findUnique({ where: { id: payrollRunId } });
  if (!run) throw new NotFoundError("Payroll run not found");
  if (run.status !== "FINALIZED" && run.status !== "PAID") {
    throw new BadRequestError("Bank transfer exports are allowed only after payroll finalization.");
  }

  const payments = await prisma.payrollPayment.findMany({
    where: { payrollRunId },
    include: {
      employee: {
        select: {
          employeeCode: true,
          firstName: true,
          lastName: true,
          payrollProfile: true,
        },
      },
    },
    orderBy: { employee: { employeeCode: "asc" } },
  });

  const rows = payments.map((p) => {
    const prof = p.employee.payrollProfile;
    return {
      employeeCode: p.employee.employeeCode,
      beneficiaryName:
        prof?.bankAccountName ?? `${p.employee.firstName} ${p.employee.lastName}`,
      bankName: prof?.bankName ?? "MISSING",
      accountMaskedOrRef: maskAccountNumber(prof?.bankAccountNumber) ?? "MISSING",
      ifscCode: prof?.bankIfscCode ?? "MISSING",
      amount: Number(p.amount).toFixed(2),
      month: run.monthKey,
      status: p.status,
    };
  });

  const columns: ExportColumn<(typeof rows)[number]>[] = [
    { key: "employeeCode", header: "Emp Code" },
    { key: "beneficiaryName", header: "Beneficiary Name" },
    { key: "bankName", header: "Bank Name" },
    { key: "accountMaskedOrRef", header: "Account No" },
    { key: "ifscCode", header: "IFSC" },
    { key: "amount", header: "Amount (INR)" },
    { key: "month", header: "Month" },
    { key: "status", header: "Payment Status" },
  ];

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "EXPORT",
    entityType: "PayrollPayment",
    entityId: payrollRunId,
    summary: `Exported ${format.toUpperCase()} bank transfer file for payroll ${run.monthKey}`,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });

  return getExportAdapter(format).render({
    filename: `hrms-bank-transfer-${run.monthKey}`,
    title: `Payroll Bank Transfer Schedule — ${run.monthKey}`,
    columns,
    rows,
    generatedAt: new Date().toISOString(),
    generatedBy: actor.email,
  });
}

// =============================================================================
// PAYROLL REPORTS & EXPORTS (14 CATEGORIES)
// =============================================================================

export async function generatePayrollReport(
  actor: AuthenticatedUser,
  rawQuery: Record<string, unknown>
) {
  assertPermission(actor.role, PERMISSIONS.REPORTS_PAYROLL);
  if (!isFullAccessRole(actor.role)) {
    throw new ForbiddenError("Only authorized payroll administrators may generate payroll reports.");
  }

  const query = payrollReportQuerySchema.parse(rawQuery);
  const company = await getPrimaryCompany();
  if (!company) throw new BadRequestError("Company record not found");

  if (query.reportType === "employee_salary") {
    const assignments = await prisma.employeeSalaryAssignment.findMany({
      where: {
        companyId: company.id,
        isActive: true,
        ...(query.employeeId ? { employeeId: query.employeeId } : {}),
        ...(query.departmentId ? { employee: { departmentId: query.departmentId } } : {}),
      },
      include: {
        employee: {
          select: {
            employeeCode: true,
            firstName: true,
            lastName: true,
            department: { select: { name: true } },
          },
        },
        salaryStructure: { select: { name: true } },
      },
      orderBy: { employee: { employeeCode: "asc" } },
    });

    const rows = assignments.map((a) => ({
      employeeCode: a.employee.employeeCode,
      employeeName: `${a.employee.firstName} ${a.employee.lastName}`,
      department: a.employee.department?.name ?? "Unassigned",
      structure: a.salaryStructure.name,
      annualCtc: Number(a.annualCtc),
      monthlyGross: Number(a.monthlyGross),
      monthlyNetEst: Number(a.monthlyNetEst),
    }));
    const columns: ExportColumn<(typeof rows)[number]>[] = [
      { key: "employeeCode", header: "Emp Code" },
      { key: "employeeName", header: "Employee" },
      { key: "department", header: "Department" },
      { key: "structure", header: "Salary Structure" },
      { key: "annualCtc", header: "Annual CTC" },
      { key: "monthlyGross", header: "Monthly Gross" },
      { key: "monthlyNetEst", header: "Est Net" },
    ];
    if (query.format === "json") return { reportType: query.reportType, columns, rows };
    return getExportAdapter(query.format).render({
      filename: `hrms-payroll-employee-salaries`,
      title: "Employee Salary Structure Report",
      columns,
      rows,
      generatedAt: new Date().toISOString(),
      generatedBy: actor.email,
    });
  }

  if (query.reportType === "loan_advance") {
    const repayments = await prisma.loanRepayment.findMany({
      where: {
        companyId: company.id,
        ...(query.monthKey ? { repaymentMonth: query.monthKey } : {}),
        ...(query.employeeId ? { employeeId: query.employeeId } : {}),
      },
      include: {
        employee: { select: { employeeCode: true, firstName: true, lastName: true } },
      },
      orderBy: { createdAt: "desc" },
    });
    const rows = repayments.map((r) => ({
      month: r.repaymentMonth,
      employeeCode: r.employee.employeeCode,
      employeeName: `${r.employee.firstName} ${r.employee.lastName}`,
      kind: r.loanId ? "Loan EMI" : "Salary Advance",
      recoveredAmount: Number(r.amount),
      balanceBefore: Number(r.balanceBefore),
      balanceAfter: Number(r.balanceAfter),
    }));
    const columns: ExportColumn<(typeof rows)[number]>[] = [
      { key: "month", header: "Month" },
      { key: "employeeCode", header: "Emp Code" },
      { key: "employeeName", header: "Employee" },
      { key: "kind", header: "Recovery Type" },
      { key: "recoveredAmount", header: "Recovered (INR)" },
      { key: "balanceBefore", header: "Bal Before" },
      { key: "balanceAfter", header: "Bal After" },
    ];
    if (query.format === "json") return { reportType: query.reportType, columns, rows };
    return getExportAdapter(query.format).render({
      filename: `hrms-loan-advance-recovery`,
      title: "Loan & Salary Advance Recovery Report",
      columns,
      rows,
      generatedAt: new Date().toISOString(),
      generatedBy: actor.email,
    });
  }

  const epWhere: Prisma.EmployeePayrollWhereInput = {
    companyId: company.id,
    ...(query.monthKey ? { monthKey: query.monthKey } : {}),
    ...(query.financialYear ? { payrollRun: { financialYear: query.financialYear } } : {}),
    ...(query.employeeId ? { employeeId: query.employeeId } : {}),
    ...(query.departmentId ? { employee: { departmentId: query.departmentId } } : {}),
  };

  const records = await prisma.employeePayroll.findMany({
    where: epWhere,
    orderBy: [{ monthKey: "desc" }, { employee: { employeeCode: "asc" } }],
    include: {
      employee: {
        select: {
          employeeCode: true,
          firstName: true,
          lastName: true,
          department: { select: { name: true } },
        },
      },
      payment: true,
    },
  });

  if (query.reportType === "department") {
    const map = new Map<
      string,
      { department: string; headcount: number; gross: number; deductions: number; net: number }
    >();
    for (const r of records) {
      const dept = r.employee.department?.name ?? "Unassigned";
      const cur = map.get(dept) ?? { department: dept, headcount: 0, gross: 0, deductions: 0, net: 0 };
      cur.headcount += 1;
      cur.gross = moneyNumber(toDec(cur.gross).plus(r.grossSalary.toString()));
      cur.deductions = moneyNumber(toDec(cur.deductions).plus(r.totalDeductions.toString()));
      cur.net = moneyNumber(toDec(cur.net).plus(r.netSalary.toString()));
      map.set(dept, cur);
    }
    const rows = Array.from(map.values());
    const columns: ExportColumn<(typeof rows)[number]>[] = [
      { key: "department", header: "Department" },
      { key: "headcount", header: "Employees" },
      { key: "gross", header: "Gross Salary" },
      { key: "deductions", header: "Total Deductions" },
      { key: "net", header: "Net Salary" },
    ];
    if (query.format === "json") return { reportType: query.reportType, columns, rows };
    return getExportAdapter(query.format).render({
      filename: `hrms-payroll-department`,
      title: "Department-wise Payroll Report",
      columns,
      rows,
      generatedAt: new Date().toISOString(),
      generatedBy: actor.email,
    });
  }

  const rows = records.map((r) => ({
    month: r.monthKey,
    employeeCode: r.employee.employeeCode,
    employeeName: `${r.employee.firstName} ${r.employee.lastName}`,
    department: r.employee.department?.name ?? "Unassigned",
    payableDays: Number(r.payableDays),
    basic: Number(r.basicSalary),
    hra: Number(r.hraAmount),
    bonus: Number(r.bonusTotal),
    overtime: Number(r.overtimeAmount),
    gross: Number(r.grossSalary),
    pfEmp: Number(r.pfEmployee),
    pfEmpr: Number(r.pfEmployer),
    esiEmp: Number(r.esiEmployee),
    esiEmpr: Number(r.esiEmployer),
    pt: Number(r.professionalTax),
    tds: Number(r.tdsAmount),
    deductions: Number(r.totalDeductions),
    net: Number(r.netSalary),
    paymentStatus: r.payment?.status ?? r.status,
  }));

  const columns: ExportColumn<(typeof rows)[number]>[] =
    query.reportType === "pf"
      ? [
          { key: "month", header: "Month" },
          { key: "employeeCode", header: "Emp Code" },
          { key: "employeeName", header: "Employee" },
          { key: "basic", header: "Basic" },
          { key: "pfEmp", header: "PF Employee" },
          { key: "pfEmpr", header: "PF Employer" },
        ]
      : query.reportType === "esi"
        ? [
            { key: "month", header: "Month" },
            { key: "employeeCode", header: "Emp Code" },
            { key: "employeeName", header: "Employee" },
            { key: "gross", header: "Gross" },
            { key: "esiEmp", header: "ESI Employee" },
            { key: "esiEmpr", header: "ESI Employer" },
          ]
        : query.reportType === "professional_tax"
          ? [
              { key: "month", header: "Month" },
              { key: "employeeCode", header: "Emp Code" },
              { key: "employeeName", header: "Employee" },
              { key: "gross", header: "Gross" },
              { key: "pt", header: "Professional Tax" },
            ]
          : query.reportType === "tds"
            ? [
                { key: "month", header: "Month" },
                { key: "employeeCode", header: "Emp Code" },
                { key: "employeeName", header: "Employee" },
                { key: "gross", header: "Gross" },
                { key: "tds", header: "TDS" },
              ]
            : query.reportType === "overtime"
              ? [
                  { key: "month", header: "Month" },
                  { key: "employeeCode", header: "Emp Code" },
                  { key: "employeeName", header: "Employee" },
                  { key: "overtime", header: "OT Earnings (INR)" },
                ]
              : [
                  { key: "month", header: "Month" },
                  { key: "employeeCode", header: "Emp Code" },
                  { key: "employeeName", header: "Employee" },
                  { key: "department", header: "Department" },
                  { key: "payableDays", header: "Paid Days" },
                  { key: "gross", header: "Gross" },
                  { key: "deductions", header: "Deductions" },
                  { key: "net", header: "Net Salary" },
                  { key: "paymentStatus", header: "Status" },
                ];

  if (query.format === "json") {
    return { reportType: query.reportType, columns, rows };
  }

  return getExportAdapter(query.format).render({
    filename: `hrms-payroll-${query.reportType}`,
    title: `Payroll Report — ${query.reportType.replace("_", " ").toUpperCase()}`,
    columns,
    rows,
    generatedAt: new Date().toISOString(),
    generatedBy: actor.email,
  });
}
