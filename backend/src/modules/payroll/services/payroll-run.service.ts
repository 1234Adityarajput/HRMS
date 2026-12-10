import { isFullAccessRole } from "@/types/auth";
import Decimal from "decimal.js";
import PDFDocument from "pdfkit";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db/prisma";
import { assertPermission, PERMISSIONS } from "@/lib/permissions/rbac";
import { recordAuditLog } from "@/modules/audit/services/audit.service";
import type { RequestMetadata } from "@/modules/auth/services/auth.service";
import { sendNotification } from "@/modules/notifications/services/notification.service";
import {
  calculatePayrollSchema,
  createPayrollPeriodSchema,
  payrollActionSchema,
} from "@/modules/payroll/schemas/payroll.schema";
import { maskAccountNumber } from "@/modules/payroll/services/salary-statutory.service";
import {
  calculateEmployeeMonthlyPayroll,
  computeSalaryStructureBreakdown,
  inrAmountInWords,
  moneyNumber,
  moneyString,
  roundMoney,
  toDec,
  type EsiRulesConfig,
  type PfRulesConfig,
  type PtRulesConfig,
  type StatutoryRuleBundle,
  type TdsRulesConfig,
} from "@/modules/payroll/utils/payroll-calculator";
import { getPrimaryCompany } from "@/repositories/company.repository";
import type { AuthenticatedUser } from "@/types/auth";
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from "@/utils/errors";

export function resolveIndianFiscalYear(year: number, month: number) {
  // Indian FY runs Apr (4) to Mar (3)
  const fyStartYear = month >= 4 ? year : year - 1;
  const fyEndShort = String((fyStartYear + 1) % 100).padStart(2, "0");
  const financialYear = `${fyStartYear}-${fyEndShort}`;
  const remainingMonthsInFy = month >= 4 ? 16 - month : 4 - month;
  return { financialYear, remainingMonthsInFy };
}

// =============================================================================
// PAYROLL DASHBOARD & PERIODS
// =============================================================================

export async function getPayrollDashboardForAdmin(
  actor: AuthenticatedUser,
  filters?: { monthKey?: string; financialYear?: string; departmentId?: string; status?: string }
) {
  assertPermission(actor.role, PERMISSIONS.PAYROLL_SALARY_READ);
  if (!isFullAccessRole(actor.role)) {
    throw new ForbiddenError("Only authorized payroll administrators can access the payroll dashboard.");
  }

  const company = await getPrimaryCompany();
  if (!company) throw new BadRequestError("Company record not found");

  const now = new Date();
  const targetMonthKey =
    filters?.monthKey ??
    `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;

  const [
    eligibleCount,
    activeRuns,
    currentMonthRun,
    recentRuns,
    deptRecords,
  ] = await Promise.all([
    prisma.employee.count({
      where: { companyId: company.id, isActive: true },
    }),
    prisma.payrollRun.findMany({
      where: {
        companyId: company.id,
        ...(filters?.financialYear ? { financialYear: filters.financialYear } : {}),
        ...(filters?.status ? { status: filters.status as never } : {}),
      },
      orderBy: { monthKey: "asc" },
      take: 12,
    }),
    prisma.payrollRun.findFirst({
      where: {
        companyId: company.id,
        monthKey: targetMonthKey,
        isSupplementary: false,
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.payrollRun.findMany({
      where: { companyId: company.id },
      orderBy: [{ monthKey: "desc" }, { createdAt: "desc" }],
      take: 10,
      include: { payrollPeriod: true },
    }),
    prisma.employeePayroll.findMany({
      where: {
        companyId: company.id,
        monthKey: targetMonthKey,
        ...(filters?.departmentId
          ? { employee: { departmentId: filters.departmentId } }
          : {}),
      },
      include: {
        employee: { select: { department: { select: { name: true } } } },
      },
    }),
  ]);

  let pendingProcessing = 0;
  let pendingApproval = 0;
  let approvedCount = 0;
  let finalizedCount = 0;

  for (const r of activeRuns) {
    if (r.status === "DRAFT" || r.status === "PROCESSING" || r.status === "CALCULATED") {
      pendingProcessing += 1;
    } else if (r.status === "PENDING_APPROVAL") {
      pendingApproval += 1;
    } else if (r.status === "APPROVED") {
      approvedCount += 1;
    } else if (r.status === "FINALIZED" || r.status === "PAID") {
      finalizedCount += 1;
    }
  }

  const deptMap = new Map<string, number>();
  for (const rec of deptRecords) {
    const dept = rec.employee.department?.name ?? "Unassigned";
    deptMap.set(
      dept,
      moneyNumber(toDec(deptMap.get(dept) ?? 0).plus(rec.netSalary.toString()))
    );
  }

  return {
    currentMonthKey: targetMonthKey,
    summary: {
      eligibleEmployees: eligibleCount,
      totalGrossSalary: Number(currentMonthRun?.totalGross ?? 0),
      totalDeductions: Number(currentMonthRun?.totalDeductions ?? 0),
      totalNetSalary: Number(currentMonthRun?.totalNet ?? 0),
      employeesWithErrors: currentMonthRun?.errorCount ?? 0,
      pendingProcessing,
      pendingApproval,
      approvedRuns: approvedCount,
      finalizedRuns: finalizedCount,
    },
    monthlyExpenseTrend: activeRuns.map((r) => ({
      monthKey: r.monthKey,
      gross: Number(r.totalGross),
      net: Number(r.totalNet),
      deductions: Number(r.totalDeductions),
    })),
    departmentDistribution: Array.from(deptMap.entries()).map(
      ([department, netSalary]) => ({ department, netSalary })
    ),
    recentRuns,
  };
}

export async function createPayrollPeriod(
  actor: AuthenticatedUser,
  rawInput: unknown,
  meta: RequestMetadata = {}
) {
  assertPermission(actor.role, PERMISSIONS.PAYROLL_PROCESS);
  const input = createPayrollPeriodSchema.parse(rawInput);

  const company = await getPrimaryCompany();
  if (!company) throw new BadRequestError("Company record not found");

  const monthKey = `${input.year}-${String(input.month).padStart(2, "0")}`;
  const existing = await prisma.payrollPeriod.findUnique({
    where: { companyId_monthKey: { companyId: company.id, monthKey } },
  });
  if (existing) return existing;

  const startDate = new Date(Date.UTC(input.year, input.month - 1, 1));
  const endDate = new Date(Date.UTC(input.year, input.month, 0));
  const totalCalendarDays = endDate.getUTCDate();

  const [attPolicy, holidayCount] = await Promise.all([
    prisma.attendancePolicy.findUnique({
      where: { companyId: company.id },
      select: { weeklyOffDays: true },
    }),
    prisma.holiday.count({
      where: {
        companyId: company.id,
        isActive: true,
        date: { gte: startDate, lte: endDate },
      },
    }),
  ]);

  const offSet = new Set(attPolicy?.weeklyOffDays ?? [0, 6]);
  let workingDaysCount = 0;
  for (let d = 1; d <= totalCalendarDays; d++) {
    const dow = new Date(Date.UTC(input.year, input.month - 1, d)).getUTCDay();
    if (!offSet.has(dow)) workingDaysCount += 1;
  }
  const standardWorkingDays =
    input.standardWorkingDays ?? Math.max(1, workingDaysCount - holidayCount);

  const { financialYear } = resolveIndianFiscalYear(input.year, input.month);

  const created = await prisma.payrollPeriod.create({
    data: {
      companyId: company.id,
      month: input.month,
      year: input.year,
      monthKey,
      financialYear,
      startDate,
      endDate,
      totalCalendarDays,
      standardWorkingDays,
      status: "DRAFT",
    },
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "CREATE",
    entityType: "PayrollPeriod",
    entityId: created.id,
    summary: `Created payroll period ${monthKey} (FY ${financialYear})`,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });

  return created;
}

export async function listPayrollPeriods(actor: AuthenticatedUser) {
  assertPermission(actor.role, PERMISSIONS.PAYROLL_SALARY_READ);
  return prisma.payrollPeriod.findMany({
    orderBy: [{ year: "desc" }, { month: "desc" }],
    include: {
      payrollRuns: { orderBy: { createdAt: "desc" } },
    },
  });
}

// =============================================================================
// PAYROLL CALCULATION & PREVIEW ENGINE
// =============================================================================

export async function calculatePayrollRun(
  actor: AuthenticatedUser,
  rawInput: unknown,
  meta: RequestMetadata = {}
) {
  assertPermission(actor.role, PERMISSIONS.PAYROLL_PROCESS);
  const input = calculatePayrollSchema.parse(rawInput);

  const period = await prisma.payrollPeriod.findUnique({
    where: { id: input.payrollPeriodId },
  });
  if (!period) throw new NotFoundError("Payroll period not found");

  if (!input.isSupplementary) {
    const finalizedExisting = await prisma.payrollRun.findFirst({
      where: {
        payrollPeriodId: period.id,
        isSupplementary: false,
        status: { in: ["APPROVED", "FINALIZED", "PAID"] },
      },
    });
    if (finalizedExisting) {
      throw new ConflictError(
        `Payroll for ${period.monthKey} is already ${finalizedExisting.status.toLowerCase()}. Create a supplementary run for adjustments.`
      );
    }
  }

  const { remainingMonthsInFy } = resolveIndianFiscalYear(period.year, period.month);

  // Load company statutory configs, active employees, holidays, attendance & approved leaves
  const [
    employees,
    statutoryConfigs,
    attPolicy,
    holidays,
    allAttendances,
    allApprovedLeaves,
    allBonuses,
    allIncentives,
    allAdvances,
    allLoans,
  ] = await Promise.all([
    prisma.employee.findMany({
      where: {
        companyId: period.companyId,
        isActive: true,
        ...(input.employeeIds && input.employeeIds.length > 0
          ? { id: { in: input.employeeIds } }
          : input.employeeId
            ? { id: input.employeeId }
            : {}),
      },
      include: {
        department: { select: { id: true, name: true } },
        payrollProfile: true,
        salaryAssignments: {
          where: {
            isActive: true,
            effectiveFrom: { lte: period.endDate },
          },
          orderBy: { effectiveFrom: "desc" },
          take: 1,
          include: {
            salaryStructure: {
              include: {
                components: {
                  orderBy: { sortOrder: "asc" },
                  include: { salaryComponent: true },
                },
              },
            },
          },
        },
        shiftAssignments: {
          where: { isActive: true, effectiveFrom: { lte: period.endDate } },
          orderBy: { effectiveFrom: "desc" },
          take: 1,
          include: { shift: true },
        },
        taxDeclarations: {
          where: { financialYear: period.financialYear },
          take: 1,
        },
      },
      orderBy: { employeeCode: "asc" },
    }),
    prisma.statutoryConfiguration.findMany({
      where: {
        companyId: period.companyId,
        isActive: true,
        effectiveFrom: { lte: period.endDate },
        OR: [{ effectiveTo: null }, { effectiveTo: { gte: period.startDate } }],
      },
      orderBy: { version: "desc" },
    }),
    prisma.attendancePolicy.findUnique({
      where: { companyId: period.companyId },
    }),
    prisma.holiday.findMany({
      where: {
        companyId: period.companyId,
        isActive: true,
        date: { gte: period.startDate, lte: period.endDate },
      },
    }),
    prisma.attendance.findMany({
      where: {
        companyId: period.companyId,
        attendanceDate: { gte: period.startDate, lte: period.endDate },
      },
    }),
    prisma.leaveApplication.findMany({
      where: {
        companyId: period.companyId,
        status: "APPROVED",
        startDate: { lte: period.endDate },
        endDate: { gte: period.startDate },
      },
      include: { leaveType: { select: { isPaid: true } } },
    }),
    prisma.bonus.findMany({
      where: {
        companyId: period.companyId,
        status: "APPROVED",
        OR: [{ payMonth: period.monthKey }, { isRecurring: true }],
      },
    }),
    prisma.incentive.findMany({
      where: {
        companyId: period.companyId,
        status: "APPROVED",
        payMonth: period.monthKey,
      },
    }),
    prisma.salaryAdvance.findMany({
      where: {
        companyId: period.companyId,
        status: { in: ["APPROVED", "DISBURSED", "ACTIVE"] },
        startMonth: { lte: period.monthKey },
        outstandingBalance: { gt: 0 },
      },
    }),
    prisma.employeeLoan.findMany({
      where: {
        companyId: period.companyId,
        status: { in: ["APPROVED", "DISBURSED", "ACTIVE"] },
        startMonth: { lte: period.monthKey },
        outstandingBalance: { gt: 0 },
      },
    }),
  ]);

  if (employees.length === 0) {
    throw new BadRequestError("No active employees eligible for payroll.");
  }

  const pfRow = statutoryConfigs.find((c) => c.statutoryType === "PF");
  const esiRow = statutoryConfigs.find((c) => c.statutoryType === "ESI");
  const tdsRow = statutoryConfigs.find(
    (c) =>
      c.statutoryType === "TDS" &&
      (!c.financialYear || c.financialYear === period.financialYear)
  );
  const ptByState = new Map<string, typeof statutoryConfigs[number]>();
  for (const c of statutoryConfigs) {
    if (c.statutoryType === "PROFESSIONAL_TAX" && c.stateCode && !ptByState.has(c.stateCode)) {
      ptByState.set(c.stateCode, c);
    }
  }

  const holidaySet = new Set(holidays.map((h) => h.date.toISOString().slice(0, 10)));
  const defaultWeeklyOffs = attPolicy?.weeklyOffDays ?? [0, 6];

  // Reuse or create active DRAFT/CALCULATED run for this period
  const existingRun = !input.isSupplementary
    ? await prisma.payrollRun.findFirst({
        where: {
          payrollPeriodId: period.id,
          isSupplementary: false,
          status: { in: ["DRAFT", "CALCULATED", "REJECTED"] },
        },
        orderBy: { createdAt: "desc" },
      })
    : null;

  const statutorySnapshot = {
    pfVersion: pfRow ? { id: pfRow.id, version: pfRow.version } : null,
    esiVersion: esiRow ? { id: esiRow.id, version: esiRow.version } : null,
    tdsVersion: tdsRow ? { id: tdsRow.id, version: tdsRow.version } : null,
    ptStates: Array.from(ptByState.entries()).map(([st, c]) => ({
      stateCode: st,
      id: c.id,
      version: c.version,
    })),
  };

  let totalGross = toDec(0);
  let totalDeductions = toDec(0);
  let totalEmployerContrib = toDec(0);
  let totalNet = toDec(0);
  let errorCount = 0;

  const preparedRecords: Array<{
    emp: (typeof employees)[number];
    salaryAssignmentId: string | null;
    method: (typeof input)["calculationMethod"];
    calc: ReturnType<typeof calculateEmployeeMonthlyPayroll>;
    attendanceStats: {
      presentDays: number;
      absentDays: number;
      paidLeaveDays: number;
      unpaidLeaveDays: number;
      halfDays: number;
      weeklyOffDays: number;
      holidayDays: number;
      approvedOvertimeMinutes: number;
    };
  }> = [];

  for (const emp of employees) {
    const empAssign = emp.salaryAssignments[0] ?? null;
    const method = empAssign?.salaryStructure.calculationMethod ?? input.calculationMethod;
    const fixedPayableDays = empAssign?.salaryStructure.fixedPayableDays ?? 30;
    const empWeeklyOffs = new Set(emp.shiftAssignments[0]?.shift.weeklyOffDays ?? defaultWeeklyOffs);

    let weeklyOffCount = 0;
    for (let d = 1; d <= period.totalCalendarDays; d++) {
      const dow = new Date(Date.UTC(period.year, period.month - 1, d)).getUTCDay();
      if (empWeeklyOffs.has(dow)) weeklyOffCount += 1;
    }

    const empAtt = allAttendances.filter((a) => a.employeeId === emp.id);
    let presentDays = 0;
    let absentDays = 0;
    let halfDays = 0;
    let approvedOvertimeMinutes = 0;

    for (const a of empAtt) {
      approvedOvertimeMinutes += a.approvedOvertimeMinutes;
      if (a.status === "PRESENT" || a.status === "LATE") presentDays += 1;
      else if (a.status === "HALF_DAY") halfDays += 0.5;
      else if (a.status === "ABSENT") absentDays += 1;
    }

    // Integrate strictly APPROVED leaves clipped to period month dates
    const empLeaves = allApprovedLeaves.filter((l) => l.employeeId === emp.id);
    let paidLeaveDays = 0;
    let unpaidLeaveDays = 0;
    for (const l of empLeaves) {
      const datesInPeriod = l.leaveDates.filter((ds) => ds.startsWith(period.monthKey));
      const dayCount = l.isHalfDay
        ? datesInPeriod.length > 0
          ? 0.5
          : 0
        : datesInPeriod.length;
      if (l.leaveType.isPaid) paidLeaveDays += dayCount;
      else unpaidLeaveDays += dayCount;
    }

    const breakdown = empAssign
      ? computeSalaryStructureBreakdown({
          annualCtc: empAssign.annualCtc.toString(),
          components: empAssign.salaryStructure.components.map((sc) => ({
            salaryComponentId: sc.salaryComponentId,
            code: sc.salaryComponent.code,
            name: sc.salaryComponent.name,
            category: sc.salaryComponent.category,
            calculationType: sc.calculationType,
            value: sc.value.toString(),
            isTaxable: sc.salaryComponent.isTaxable,
            isStatutoryApplicable: sc.salaryComponent.isStatutoryApplicable,
          })),
          overrides:
            (empAssign.componentOverrides as Record<string, number> | null) ??
            undefined,
        })
      : null;

    const empBonuses = allBonuses
      .filter((b) => b.employeeId === emp.id)
      .map((b) => ({ title: b.title, amount: Number(b.amount) }));
    const empIncentives = allIncentives
      .filter((i) => i.employeeId === emp.id)
      .map((i) => ({ title: i.title, amount: Number(i.amount) }));

    const empAdvRecovery = allAdvances
      .filter((a) => a.employeeId === emp.id)
      .reduce(
        (sum, a) =>
          sum + Math.min(Number(a.monthlyRecovery), Number(a.outstandingBalance)),
        0
      );
    const empLoanRecovery = allLoans
      .filter((l) => l.employeeId === emp.id)
      .reduce(
        (sum, l) =>
          sum + Math.min(Number(l.monthlyEmi), Number(l.outstandingBalance)),
        0
      );

    const profile = emp.payrollProfile;
    const workState = profile?.workState ?? null;
    const ptConfigRow = workState ? ptByState.get(workState) : null;
    const taxDecl = emp.taxDeclarations[0] ?? null;

    const bundle: StatutoryRuleBundle = {
      pfConfig: pfRow
        ? {
            id: pfRow.id,
            version: pfRow.version,
            rules: pfRow.rulesJson as unknown as PfRulesConfig,
          }
        : null,
      esiConfig: esiRow
        ? {
            id: esiRow.id,
            version: esiRow.version,
            rules: esiRow.rulesJson as unknown as EsiRulesConfig,
          }
        : null,
      ptConfig: ptConfigRow
        ? {
            id: ptConfigRow.id,
            version: ptConfigRow.version,
            stateCode: ptConfigRow.stateCode ?? "",
            rules: ptConfigRow.rulesJson as unknown as PtRulesConfig,
          }
        : null,
      tdsConfig: tdsRow
        ? {
            id: tdsRow.id,
            version: tdsRow.version,
            financialYear: tdsRow.financialYear ?? period.financialYear,
            rules: tdsRow.rulesJson as unknown as TdsRulesConfig,
          }
        : null,
    };

    const annualExemptions = taxDecl
      ? moneyNumber(
          toDec(taxDecl.declaredExemptions.toString())
            .plus(taxDecl.section80C.toString())
            .plus(taxDecl.section80D.toString())
            .plus(taxDecl.hraExemption.toString())
            .plus(taxDecl.otherExemptions.toString())
        )
      : 0;

    const calc = calculateEmployeeMonthlyPayroll({
      employeeId: emp.id,
      employeeCode: emp.employeeCode,
      calculationMethod: method,
      calendarDays: period.totalCalendarDays,
      fixedPayableDays,
      standardWorkingDays: period.standardWorkingDays,
      presentDays,
      absentDays,
      paidLeaveDays,
      unpaidLeaveDays,
      halfDays,
      weeklyOffDays: weeklyOffCount,
      holidayDays: holidaySet.size,
      approvedOvertimeMinutes,
      componentLines: breakdown?.lines ?? [],
      approvedBonuses: empBonuses,
      approvedIncentives: empIncentives,
      activeAdvanceRecovery: empAdvRecovery,
      activeLoanRecovery: empLoanRecovery,
      statutoryProfile: {
        pfApplicable: profile?.pfApplicable ?? true,
        esiApplicable: profile?.esiApplicable ?? true,
        ptApplicable: profile?.ptApplicable ?? true,
        tdsApplicable: profile?.tdsApplicable ?? true,
        workState,
        taxRegime: taxDecl?.regime ?? profile?.taxRegime ?? "NEW_REGIME",
        annualExemptions,
        hasBankDetails: Boolean(profile?.bankAccountNumber && profile?.bankIfscCode),
      },
      statutoryConfigs: bundle,
      remainingMonthsInFy,
    });

    if (empAtt.length === 0) {
      calc.warnings.push("No attendance records logged in this period.");
    }
    if (calc.errors.length > 0) errorCount += 1;

    totalGross = totalGross.plus(calc.grossSalary);
    totalDeductions = totalDeductions.plus(calc.totalDeductions);
    totalEmployerContrib = totalEmployerContrib.plus(calc.employerContributions);
    totalNet = totalNet.plus(calc.netSalary);

    preparedRecords.push({
      emp,
      salaryAssignmentId: empAssign?.id ?? null,
      method,
      calc,
      attendanceStats: {
        presentDays,
        absentDays,
        paidLeaveDays,
        unpaidLeaveDays,
        halfDays,
        weeklyOffDays: weeklyOffCount,
        holidayDays: holidaySet.size,
        approvedOvertimeMinutes,
      },
    });
  }

  const savedRun = await prisma.$transaction(async (tx) => {
    const run = existingRun
      ? await tx.payrollRun.update({
          where: { id: existingRun.id },
          data: {
            calculationMethod: input.calculationMethod,
            status: "CALCULATED",
            totalEmployees: preparedRecords.length,
            errorCount,
            totalGross: moneyNumber(totalGross),
            totalDeductions: moneyNumber(totalDeductions),
            totalEmployerContrib: moneyNumber(totalEmployerContrib),
            totalNet: moneyNumber(totalNet),
            statutorySnapshotJson: statutorySnapshot as Prisma.InputJsonValue,
            calculatedByUserId: actor.id,
            calculatedAt: new Date(),
          },
        })
      : await tx.payrollRun.create({
          data: {
            companyId: period.companyId,
            payrollPeriodId: period.id,
            monthKey: period.monthKey,
            financialYear: period.financialYear,
            calculationMethod: input.calculationMethod,
            status: "CALCULATED",
            totalEmployees: preparedRecords.length,
            errorCount,
            totalGross: moneyNumber(totalGross),
            totalDeductions: moneyNumber(totalDeductions),
            totalEmployerContrib: moneyNumber(totalEmployerContrib),
            totalNet: moneyNumber(totalNet),
            statutorySnapshotJson: statutorySnapshot as Prisma.InputJsonValue,
            isSupplementary: input.isSupplementary,
            calculatedByUserId: actor.id,
            calculatedAt: new Date(),
          },
        });

    await tx.employeePayroll.deleteMany({ where: { payrollRunId: run.id } });

    for (const item of preparedRecords) {
      const ep = await tx.employeePayroll.create({
        data: {
          companyId: period.companyId,
          payrollRunId: run.id,
          payrollPeriodId: period.id,
          employeeId: item.emp.id,
          salaryAssignmentId: item.salaryAssignmentId,
          monthKey: period.monthKey,
          status: "CALCULATED",
          calculationMethod: item.method,
          calendarDays: period.totalCalendarDays,
          payableDays: item.calc.payableDays,
          presentDays: item.attendanceStats.presentDays,
          absentDays: item.attendanceStats.absentDays,
          paidLeaveDays: item.attendanceStats.paidLeaveDays,
          unpaidLeaveDays: item.attendanceStats.unpaidLeaveDays,
          halfDays: item.attendanceStats.halfDays,
          weeklyOffDays: item.attendanceStats.weeklyOffDays,
          holidayDays: item.attendanceStats.holidayDays,
          approvedOvertimeMinutes: item.attendanceStats.approvedOvertimeMinutes,
          overtimeAmount: item.calc.overtimeAmount,
          basicSalary: item.calc.basicSalary,
          hraAmount: item.calc.hraAmount,
          allowancesTotal: item.calc.allowancesTotal,
          bonusTotal: item.calc.bonusTotal,
          totalEarnings: item.calc.totalEarnings,
          grossSalary: item.calc.grossSalary,
          unpaidLeaveDeduction: item.calc.unpaidLeaveDeduction,
          pfEmployee: item.calc.pfEmployee,
          pfEmployer: item.calc.pfEmployer,
          esiEmployee: item.calc.esiEmployee,
          esiEmployer: item.calc.esiEmployer,
          professionalTax: item.calc.professionalTax,
          tdsAmount: item.calc.tdsAmount,
          loanRecovery: item.calc.loanRecovery,
          advanceRecovery: item.calc.advanceRecovery,
          otherDeductions: item.calc.otherDeductions,
          totalDeductions: item.calc.totalDeductions,
          employerContributions: item.calc.employerContributions,
          netSalary: item.calc.netSalary,
          ctcMonthly: item.calc.ctcMonthly,
          warningsJson: item.calc.warnings,
          errorsJson: item.calc.errors,
          hasErrors: item.calc.errors.length > 0,
          breakdownSnapshotJson: {
            earnings: item.calc.earnings,
            deductions: item.calc.deductions,
          },
          earnings: {
            create: item.calc.earnings.map((e) => ({
              salaryComponentId: e.salaryComponentId ?? null,
              componentCode: e.componentCode,
              componentName: e.componentName,
              amount: e.amount,
              isTaxable: e.isTaxable,
            })),
          },
          deductions: {
            create: item.calc.deductions.map((d) => ({
              salaryComponentId: d.salaryComponentId ?? null,
              componentCode: d.componentCode,
              componentName: d.componentName,
              amount: d.amount,
              isStatutory: d.isStatutory,
            })),
          },
        },
      });
      void ep;
    }

    await tx.payrollPeriod.update({
      where: { id: period.id },
      data: { status: "CALCULATED" },
    });

    await tx.payrollApproval.create({
      data: {
        payrollRunId: run.id,
        actorUserId: actor.id,
        actorRole: actor.role,
        action: "CALCULATED",
        statusAfter: "CALCULATED",
        comment: `Calculated payroll for ${preparedRecords.length} employee(s) with ${errorCount} error(s).`,
      },
    });

    return run;
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "PAYROLL_CALCULATE",
    entityType: "PayrollRun",
    entityId: savedRun.id,
    summary: `Calculated payroll ${period.monthKey} (${preparedRecords.length} employees, Net: ${moneyString(totalNet)}, Errors: ${errorCount})`,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });

  return getPayrollRunDetail(actor, savedRun.id);
}

// =============================================================================
// PAYROLL PREVIEW, RUN HISTORY & APPROVAL WORKFLOW
// =============================================================================

export async function listPayrollRuns(actor: AuthenticatedUser) {
  assertPermission(actor.role, PERMISSIONS.PAYROLL_SALARY_READ);
  return prisma.payrollRun.findMany({
    orderBy: [{ monthKey: "desc" }, { createdAt: "desc" }],
    include: {
      payrollPeriod: true,
      approvals: { orderBy: { createdAt: "desc" } },
    },
  });
}

export async function getPayrollRunDetail(
  actor: AuthenticatedUser,
  runId: string
) {
  assertPermission(actor.role, PERMISSIONS.PAYROLL_SALARY_READ);
  const run = await prisma.payrollRun.findUnique({
    where: { id: runId },
    include: {
      payrollPeriod: true,
      approvals: { orderBy: { createdAt: "asc" } },
      employeePayrolls: {
        orderBy: { employee: { employeeCode: "asc" } },
        include: {
          employee: {
            select: {
              id: true,
              employeeCode: true,
              firstName: true,
              lastName: true,
              workEmail: true,
              department: { select: { id: true, name: true } },
              designation: { select: { id: true, title: true } },
            },
          },
          earnings: true,
          deductions: true,
          payslip: { select: { id: true, payslipNumber: true } },
          payment: true,
        },
      },
    },
  });
  if (!run) throw new NotFoundError("Payroll run not found");
  return run;
}

export async function getEmployeePayrollDetailForActor(
  actor: AuthenticatedUser,
  employeePayrollId: string
) {
  const rec = await prisma.employeePayroll.findUnique({
    where: { id: employeePayrollId },
    include: {
      employee: {
        select: {
          id: true,
          employeeCode: true,
          firstName: true,
          lastName: true,
          department: { select: { name: true } },
          designation: { select: { title: true } },
        },
      },
      earnings: true,
      deductions: true,
      payslip: true,
      payment: true,
    },
  });
  if (!rec) throw new NotFoundError("Employee payroll record not found");

  if (rec.employeeId !== actor.employeeId) {
    assertPermission(actor.role, PERMISSIONS.PAYROLL_SALARY_READ);
  } else {
    assertPermission(actor.role, PERMISSIONS.PAYROLL_SELF);
  }
  return rec;
}

export async function submitPayrollForApproval(
  actor: AuthenticatedUser,
  runId: string,
  rawInput: unknown,
  meta: RequestMetadata = {}
) {
  assertPermission(actor.role, PERMISSIONS.PAYROLL_PROCESS);
  const input = payrollActionSchema.parse(rawInput);

  const run = await prisma.payrollRun.findUnique({ where: { id: runId } });
  if (!run) throw new NotFoundError("Payroll run not found");
  if (run.status !== "CALCULATED" && run.status !== "REJECTED") {
    throw new ConflictError(`Payroll must be calculated before submission (status: ${run.status}).`);
  }
  if (run.errorCount > 0) {
    throw new BadRequestError(
      `Cannot submit payroll while ${run.errorCount} employee calculation error(s) remain.`
    );
  }

  const updated = await prisma.$transaction(async (tx) => {
    const u = await tx.payrollRun.update({
      where: { id: run.id },
      data: {
        status: "PENDING_APPROVAL",
        submittedByUserId: actor.id,
        submittedAt: new Date(),
      },
    });
    await tx.employeePayroll.updateMany({
      where: { payrollRunId: run.id },
      data: { status: "PENDING_APPROVAL" },
    });
    await tx.payrollPeriod.update({
      where: { id: run.payrollPeriodId },
      data: { status: "PENDING_APPROVAL" },
    });
    await tx.payrollApproval.create({
      data: {
        payrollRunId: run.id,
        actorUserId: actor.id,
        actorRole: actor.role,
        action: "SUBMITTED_FOR_APPROVAL",
        statusAfter: "PENDING_APPROVAL",
        comment: input.comment ?? "Submitted for payroll approval",
      },
    });
    return u;
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "PAYROLL_SUBMIT",
    entityType: "PayrollRun",
    entityId: updated.id,
    summary: `Submitted payroll ${updated.monthKey} for approval`,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });

  return updated;
}

export async function approvePayrollRun(
  actor: AuthenticatedUser,
  runId: string,
  rawInput: unknown,
  meta: RequestMetadata = {}
) {
  assertPermission(actor.role, PERMISSIONS.PAYROLL_APPROVE);
  const input = payrollActionSchema.parse(rawInput);

  const run = await prisma.payrollRun.findUnique({ where: { id: runId } });
  if (!run) throw new NotFoundError("Payroll run not found");
  if (run.status !== "PENDING_APPROVAL") {
    throw new ConflictError(`Only pending payroll runs can be approved (status: ${run.status}).`);
  }

  const updated = await prisma.$transaction(async (tx) => {
    const u = await tx.payrollRun.update({
      where: { id: run.id },
      data: {
        status: "APPROVED",
        approvedByUserId: actor.id,
        approvedAt: new Date(),
      },
    });
    await tx.employeePayroll.updateMany({
      where: { payrollRunId: run.id },
      data: { status: "APPROVED" },
    });
    await tx.payrollPeriod.update({
      where: { id: run.payrollPeriodId },
      data: { status: "APPROVED" },
    });
    await tx.payrollApproval.create({
      data: {
        payrollRunId: run.id,
        actorUserId: actor.id,
        actorRole: actor.role,
        action: "APPROVED",
        statusAfter: "APPROVED",
        comment: input.comment ?? "Payroll approved",
      },
    });
    return u;
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "PAYROLL_APPROVE",
    entityType: "PayrollRun",
    entityId: updated.id,
    summary: `Approved payroll ${updated.monthKey}`,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });

  return updated;
}

export async function rejectPayrollRun(
  actor: AuthenticatedUser,
  runId: string,
  rawInput: unknown,
  meta: RequestMetadata = {}
) {
  assertPermission(actor.role, PERMISSIONS.PAYROLL_APPROVE);
  const input = payrollActionSchema.parse(rawInput);

  const run = await prisma.payrollRun.findUnique({ where: { id: runId } });
  if (!run) throw new NotFoundError("Payroll run not found");
  if (run.status === "FINALIZED" || run.status === "PAID") {
    throw new ConflictError("Finalized or paid payroll runs cannot be rejected or edited.");
  }

  const updated = await prisma.$transaction(async (tx) => {
    const u = await tx.payrollRun.update({
      where: { id: run.id },
      data: { status: "REJECTED" },
    });
    await tx.employeePayroll.updateMany({
      where: { payrollRunId: run.id },
      data: { status: "REJECTED" },
    });
    await tx.payrollPeriod.update({
      where: { id: run.payrollPeriodId },
      data: { status: "REJECTED" },
    });
    await tx.payrollApproval.create({
      data: {
        payrollRunId: run.id,
        actorUserId: actor.id,
        actorRole: actor.role,
        action: "REJECTED",
        statusAfter: "REJECTED",
        comment: input.comment ?? "Rejected for correction",
      },
    });
    return u;
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "PAYROLL_REJECT",
    entityType: "PayrollRun",
    entityId: updated.id,
    summary: `Rejected payroll ${updated.monthKey}`,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });

  return updated;
}

export async function finalizePayrollRun(
  actor: AuthenticatedUser,
  runId: string,
  rawInput: unknown,
  meta: RequestMetadata = {}
) {
  assertPermission(actor.role, PERMISSIONS.PAYROLL_FINALIZE);
  const input = payrollActionSchema.parse(rawInput);

  const run = await prisma.payrollRun.findUnique({
    where: { id: runId },
    include: {
      company: true,
      employeePayrolls: {
        include: {
          employee: {
            select: {
              id: true,
              userId: true,
              employeeCode: true,
              firstName: true,
              lastName: true,
              joiningDate: true,
              department: { select: { name: true } },
              designation: { select: { title: true } },
              payrollProfile: true,
            },
          },
          earnings: true,
          deductions: true,
        },
      },
    },
  });
  if (!run) throw new NotFoundError("Payroll run not found");
  if (run.status === "FINALIZED" || run.status === "PAID") {
    throw new ConflictError("Payroll run is already finalized.");
  }
  if (run.status !== "APPROVED") {
    throw new ConflictError("Payroll run must be approved before finalization.");
  }
  if (run.errorCount > 0) {
    throw new BadRequestError("Cannot finalize payroll containing employee calculation errors.");
  }

  const finalized = await prisma.$transaction(async (tx) => {
    const u = await tx.payrollRun.update({
      where: { id: run.id },
      data: {
        status: "FINALIZED",
        finalizedByUserId: actor.id,
        finalizedAt: new Date(),
      },
    });
    await tx.employeePayroll.updateMany({
      where: { payrollRunId: run.id },
      data: { status: "FINALIZED" },
    });
    await tx.payrollPeriod.update({
      where: { id: run.payrollPeriodId },
      data: { status: "FINALIZED" },
    });

    // Mark included non-recurring bonuses/incentives as PAID
    await tx.bonus.updateMany({
      where: {
        companyId: run.companyId,
        payMonth: run.monthKey,
        status: "APPROVED",
        isRecurring: false,
      },
      data: { status: "PAID", payrollRunId: run.id },
    });
    await tx.incentive.updateMany({
      where: {
        companyId: run.companyId,
        payMonth: run.monthKey,
        status: "APPROVED",
      },
      data: { status: "PAID", payrollRunId: run.id },
    });

    for (const ep of run.employeePayrolls) {
      // Idempotent loan & advance repayments
      if (Number(ep.advanceRecovery) > 0) {
        const activeAdv = await tx.salaryAdvance.findFirst({
          where: {
            employeeId: ep.employeeId,
            status: { in: ["APPROVED", "DISBURSED", "ACTIVE"] },
            startMonth: { lte: run.monthKey },
            outstandingBalance: { gt: 0 },
          },
          orderBy: { createdAt: "asc" },
        });
        if (activeAdv) {
          const refKey = `repay_adv:${ep.id}:${activeAdv.id}`;
          const dup = await tx.loanRepayment.findUnique({ where: { referenceKey: refKey } });
          if (!dup) {
            const balBefore = toDec(activeAdv.outstandingBalance.toString());
            const recAmt = Decimal.min(balBefore, toDec(ep.advanceRecovery.toString()));
            const balAfter = roundMoney(balBefore.minus(recAmt));
            await tx.loanRepayment.create({
              data: {
                companyId: run.companyId,
                employeeId: ep.employeeId,
                advanceId: activeAdv.id,
                employeePayrollId: ep.id,
                repaymentMonth: run.monthKey,
                amount: moneyNumber(recAmt),
                balanceBefore: moneyNumber(balBefore),
                balanceAfter: moneyNumber(balAfter),
                referenceKey: refKey,
                remarks: `Payroll deduction for ${run.monthKey}`,
              },
            });
            await tx.salaryAdvance.update({
              where: { id: activeAdv.id },
              data: {
                recoveredAmount: moneyNumber(
                  toDec(activeAdv.recoveredAmount.toString()).plus(recAmt)
                ),
                outstandingBalance: moneyNumber(balAfter),
                status: balAfter.lte(0) ? "CLOSED" : "ACTIVE",
              },
            });
          }
        }
      }

      if (Number(ep.loanRecovery) > 0) {
        const activeLoan = await tx.employeeLoan.findFirst({
          where: {
            employeeId: ep.employeeId,
            status: { in: ["APPROVED", "DISBURSED", "ACTIVE"] },
            startMonth: { lte: run.monthKey },
            outstandingBalance: { gt: 0 },
          },
          orderBy: { createdAt: "asc" },
        });
        if (activeLoan) {
          const refKey = `repay_loan:${ep.id}:${activeLoan.id}`;
          const dup = await tx.loanRepayment.findUnique({ where: { referenceKey: refKey } });
          if (!dup) {
            const balBefore = toDec(activeLoan.outstandingBalance.toString());
            const recAmt = Decimal.min(balBefore, toDec(ep.loanRecovery.toString()));
            const balAfter = roundMoney(balBefore.minus(recAmt));
            await tx.loanRepayment.create({
              data: {
                companyId: run.companyId,
                employeeId: ep.employeeId,
                loanId: activeLoan.id,
                employeePayrollId: ep.id,
                repaymentMonth: run.monthKey,
                amount: moneyNumber(recAmt),
                balanceBefore: moneyNumber(balBefore),
                balanceAfter: moneyNumber(balAfter),
                referenceKey: refKey,
                remarks: `Payroll EMI deduction for ${run.monthKey}`,
              },
            });
            await tx.employeeLoan.update({
              where: { id: activeLoan.id },
              data: {
                repaidAmount: moneyNumber(
                  toDec(activeLoan.repaidAmount.toString()).plus(recAmt)
                ),
                outstandingBalance: moneyNumber(balAfter),
                status: balAfter.lte(0) ? "CLOSED" : "ACTIVE",
              },
            });
          }
        }
      }

      // Freeze Immutable Payslip Snapshot
      const payslipNumber = `PS-${run.monthKey.replace("-", "")}-${ep.employee.employeeCode}`;
      const prof = ep.employee.payrollProfile;
      const snapshot = {
        payslipNumber,
        monthKey: run.monthKey,
        financialYear: run.financialYear,
        company: {
          name: run.company.name,
          legalName: run.company.legalName,
          address: [
            run.company.addressLine1,
            run.company.city,
            run.company.state,
            run.company.country,
          ]
            .filter(Boolean)
            .join(", "),
        },
        employee: {
          id: ep.employee.id,
          employeeCode: ep.employee.employeeCode,
          name: `${ep.employee.firstName} ${ep.employee.lastName}`,
          department: ep.employee.department?.name ?? "Unassigned",
          designation: ep.employee.designation?.title ?? "Unassigned",
          joiningDate: ep.employee.joiningDate.toISOString().slice(0, 10),
          bankName: prof?.bankName ?? null,
          bankAccountMasked: maskAccountNumber(prof?.bankAccountNumber),
          panNumber: prof?.panNumber ?? null,
          uanNumber: prof?.uanNumber ?? null,
        },
        attendance: {
          calendarDays: ep.calendarDays,
          payableDays: Number(ep.payableDays),
          presentDays: Number(ep.presentDays),
          paidLeaveDays: Number(ep.paidLeaveDays),
          unpaidLeaveDays: Number(ep.unpaidLeaveDays),
          approvedOvertimeMinutes: ep.approvedOvertimeMinutes,
        },
        earnings: ep.earnings.map((e) => ({
          code: e.componentCode,
          name: e.componentName,
          amount: Number(e.amount),
        })),
        deductions: ep.deductions.map((d) => ({
          code: d.componentCode,
          name: d.componentName,
          amount: Number(d.amount),
          isStatutory: d.isStatutory,
        })),
        totals: {
          basicSalary: Number(ep.basicSalary),
          hraAmount: Number(ep.hraAmount),
          allowancesTotal: Number(ep.allowancesTotal),
          bonusTotal: Number(ep.bonusTotal),
          overtimeAmount: Number(ep.overtimeAmount),
          grossSalary: Number(ep.grossSalary),
          pfEmployee: Number(ep.pfEmployee),
          esiEmployee: Number(ep.esiEmployee),
          professionalTax: Number(ep.professionalTax),
          tdsAmount: Number(ep.tdsAmount),
          totalDeductions: Number(ep.totalDeductions),
          netSalary: Number(ep.netSalary),
          netSalaryInWords: inrAmountInWords(ep.netSalary.toString()),
        },
      };

      await tx.payslip.upsert({
        where: { employeePayrollId: ep.id },
        update: {},
        create: {
          companyId: run.companyId,
          payrollRunId: run.id,
          employeePayrollId: ep.id,
          employeeId: ep.employeeId,
          payslipNumber,
          monthKey: run.monthKey,
          financialYear: run.financialYear,
          snapshotJson: snapshot as Prisma.InputJsonValue,
        },
      });

      await tx.payrollPayment.upsert({
        where: { employeePayrollId: ep.id },
        update: {},
        create: {
          companyId: run.companyId,
          payrollRunId: run.id,
          employeePayrollId: ep.id,
          employeeId: ep.employeeId,
          amount: ep.netSalary,
          status: "PENDING",
          paymentMode: "BANK_TRANSFER",
        },
      });
    }

    await tx.payrollApproval.create({
      data: {
        payrollRunId: run.id,
        actorUserId: actor.id,
        actorRole: actor.role,
        action: "FINALIZED",
        statusAfter: "FINALIZED",
        comment: input.comment ?? "Payroll finalized and payslips generated",
      },
    });

    return u;
  });

  await Promise.all([
    recordAuditLog({
      actorUserId: actor.id,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: "PAYROLL_FINALIZE",
      entityType: "PayrollRun",
      entityId: finalized.id,
      summary: `Finalized payroll ${finalized.monthKey} (${run.employeePayrolls.length} payslips locked)`,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    }),
    ...run.employeePayrolls.map((ep) =>
      sendNotification({
        userId: ep.employee.userId,
        type: "PAYSLIP_AVAILABLE",
        title: `Payslip Ready (${run.monthKey})`,
        message: `Your payslip for ${run.monthKey} is now available for download.`,
        linkUrl: "/payroll/payslips",
      })
    ),
  ]);

  return finalized;
}

// =============================================================================
// PAYSLIPS RETRIEVAL & PDF GENERATION (STRICT ISOLATION)
// =============================================================================

export async function listPayslipsForActor(
  actor: AuthenticatedUser,
  employeeIdParam?: string
) {
  let targetEmpId = actor.employeeId ?? undefined;
  if (employeeIdParam && employeeIdParam !== actor.employeeId) {
    if (!isFullAccessRole(actor.role)) {
      throw new ForbiddenError("Employees and managers can only access their own payslips.");
    }
    assertPermission(actor.role, PERMISSIONS.PAYROLL_SALARY_READ);
    targetEmpId = employeeIdParam;
  } else {
    assertPermission(actor.role, PERMISSIONS.PAYROLL_SELF);
  }

  return prisma.payslip.findMany({
    where: targetEmpId ? { employeeId: targetEmpId } : {},
    orderBy: [{ monthKey: "desc" }],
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

export async function getPayslipDetailForActor(
  actor: AuthenticatedUser,
  payslipId: string
) {
  const payslip = await prisma.payslip.findUnique({
    where: { id: payslipId },
  });
  if (!payslip) throw new NotFoundError("Payslip not found");

  if (payslip.employeeId !== actor.employeeId) {
    if (!isFullAccessRole(actor.role)) {
      throw new ForbiddenError("You are not authorized to access another employee's payslip.");
    }
    assertPermission(actor.role, PERMISSIONS.PAYROLL_SALARY_READ);
  } else {
    assertPermission(actor.role, PERMISSIONS.PAYROLL_SELF);
  }

  return payslip;
}

export async function renderPayslipPdf(
  actor: AuthenticatedUser,
  payslipId: string
): Promise<{ buffer: Buffer; filename: string }> {
  const payslip = await getPayslipDetailForActor(actor, payslipId);
  const snap = payslip.snapshotJson as {
    payslipNumber: string;
    monthKey: string;
    financialYear: string;
    company: { name: string; address: string };
    employee: {
      employeeCode: string;
      name: string;
      department: string;
      designation: string;
      joiningDate: string;
      bankName: string | null;
      bankAccountMasked: string | null;
      panNumber: string | null;
      uanNumber: string | null;
    };
    attendance: {
      calendarDays: number;
      payableDays: number;
      presentDays: number;
      paidLeaveDays: number;
      unpaidLeaveDays: number;
      approvedOvertimeMinutes: number;
    };
    earnings: Array<{ name: string; amount: number }>;
    deductions: Array<{ name: string; amount: number }>;
    totals: {
      grossSalary: number;
      totalDeductions: number;
      netSalary: number;
      netSalaryInWords: string;
    };
  };

  const buffer = await new Promise<Buffer>((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", margin: 40 });
    const chunks: Buffer[] = [];
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    doc.fontSize(16).fillColor("#1e293b").text(snap.company.name, { align: "center" });
    if (snap.company.address) {
      doc.fontSize(9).fillColor("#475569").text(snap.company.address, { align: "center" });
    }
    doc.moveDown(0.4);
    doc
      .fontSize(12)
      .fillColor("#3730a3")
      .text(`SALARY PAYSLIP — ${snap.monthKey} (FY ${snap.financialYear})`, {
        align: "center",
      });
    doc
      .fontSize(8.5)
      .fillColor("#64748b")
      .text(`Payslip No: ${snap.payslipNumber}`, { align: "center" });
    doc.moveDown(0.8);

    // Employee Summary Box
    doc.fontSize(9).fillColor("#0f172a");
    doc.text(`Employee Name: ${snap.employee.name}   |   Employee ID: ${snap.employee.employeeCode}`);
    doc.text(`Department: ${snap.employee.department}   |   Designation: ${snap.employee.designation}`);
    doc.text(
      `Joining Date: ${snap.employee.joiningDate}   |   PAN: ${snap.employee.panNumber ?? "N/A"}   |   UAN: ${snap.employee.uanNumber ?? "N/A"}`
    );
    if (snap.employee.bankAccountMasked) {
      doc.text(
        `Bank: ${snap.employee.bankName ?? "Bank"}   |   A/C: ${snap.employee.bankAccountMasked}`
      );
    }
    doc.moveDown(0.5);
    doc
      .fontSize(8.5)
      .fillColor("#334155")
      .text(
        `Working Days: ${snap.attendance.calendarDays}  |  Paid Days: ${snap.attendance.payableDays}  |  Unpaid Leave: ${snap.attendance.unpaidLeaveDays}  |  Approved OT: ${snap.attendance.approvedOvertimeMinutes} min`
      );
    doc.moveDown(0.8);

    // Earnings
    doc.fontSize(10.5).fillColor("#0f172a").text("EARNINGS", { underline: true });
    doc.moveDown(0.25);
    doc.fontSize(9);
    for (const e of snap.earnings) {
      doc.text(`${e.name.padEnd(42, " ")} INR ${e.amount.toFixed(2)}`);
    }
    doc.moveDown(0.6);

    // Deductions
    doc.fontSize(10.5).fillColor("#0f172a").text("DEDUCTIONS", { underline: true });
    doc.moveDown(0.25);
    doc.fontSize(9);
    if (snap.deductions.length === 0) {
      doc.text("None");
    } else {
      for (const d of snap.deductions) {
        doc.text(`${d.name.padEnd(42, " ")} INR ${d.amount.toFixed(2)}`);
      }
    }
    doc.moveDown(0.8);

    // Totals
    doc.fontSize(10).fillColor("#1e293b");
    doc.text(`Gross Earnings: INR ${snap.totals.grossSalary.toFixed(2)}`);
    doc.text(`Total Deductions: INR ${snap.totals.totalDeductions.toFixed(2)}`);
    doc
      .fontSize(12)
      .fillColor("#3730a3")
      .text(`Net Payable Salary: INR ${snap.totals.netSalary.toFixed(2)}`);
    doc
      .fontSize(9)
      .fillColor("#475569")
      .text(`Amount in Words: ${snap.totals.netSalaryInWords}`);
    doc.moveDown(1);
    doc
      .fontSize(8)
      .fillColor("#94a3b8")
      .text("System-generated confidential payslip. Do not share externally.");

    doc.end();
  });

  return { buffer, filename: `${snap.payslipNumber}.pdf` };
}
