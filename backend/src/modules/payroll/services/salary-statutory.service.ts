import { isFullAccessRole } from "@/types/auth";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db/prisma";
import { assertPermission, PERMISSIONS } from "@/lib/permissions/rbac";
import { recordAuditLog } from "@/modules/audit/services/audit.service";
import type { RequestMetadata } from "@/modules/auth/services/auth.service";
import {
  assignEmployeeSalarySchema,
  salaryRevisionSchema,
  updateEmployeePayrollProfileSchema,
  upsertSalaryComponentSchema,
  upsertSalaryStructureSchema,
  upsertStatutoryConfigSchema,
  upsertTaxDeclarationSchema,
} from "@/modules/payroll/schemas/payroll.schema";
import {
  computeSalaryStructureBreakdown,
  moneyNumber,
  roundMoney,
  toDec,
} from "@/modules/payroll/utils/payroll-calculator";
import { getPrimaryCompany } from "@/repositories/company.repository";
import type { AuthenticatedUser } from "@/types/auth";
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from "@/utils/errors";

function normalizeDate(value?: string | null): Date {
  const iso = value
    ? new Date(value).toISOString().slice(0, 10)
    : new Date().toISOString().slice(0, 10);
  return new Date(`${iso}T00:00:00.000Z`);
}

export function maskAccountNumber(raw?: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (trimmed.length <= 4) return "****";
  return `${"*".repeat(Math.max(4, trimmed.length - 4))}${trimmed.slice(-4)}`;
}

// =============================================================================
// SALARY COMPONENTS MANAGEMENT
// =============================================================================

const STANDARD_COMPONENTS = [
  { name: "Basic Salary", code: "BASIC", category: "EARNING" as const, calculationType: "PERCENTAGE_OF_CTC" as const, defaultValue: 40, isTaxable: true, isStatutoryApplicable: true, isSystem: true },
  { name: "House Rent Allowance (HRA)", code: "HRA", category: "EARNING" as const, calculationType: "PERCENTAGE_OF_BASIC" as const, defaultValue: 50, isTaxable: true, isStatutoryApplicable: false, isSystem: true },
  { name: "Dearness Allowance (DA)", code: "DA", category: "EARNING" as const, calculationType: "FIXED" as const, defaultValue: 0, isTaxable: true, isStatutoryApplicable: true, isSystem: false },
  { name: "Conveyance Allowance", code: "CONVEYANCE", category: "EARNING" as const, calculationType: "FIXED" as const, defaultValue: 1600, isTaxable: true, isStatutoryApplicable: false, isSystem: false },
  { name: "Medical Allowance", code: "MEDICAL", category: "EARNING" as const, calculationType: "FIXED" as const, defaultValue: 1250, isTaxable: true, isStatutoryApplicable: false, isSystem: false },
  { name: "Special Allowance", code: "SPECIAL_ALLOWANCE", category: "EARNING" as const, calculationType: "FIXED" as const, defaultValue: 0, isTaxable: true, isStatutoryApplicable: false, isSystem: true },
  { name: "Employer Provident Fund", code: "PF_EMPLOYER", category: "EMPLOYER_CONTRIBUTION" as const, calculationType: "PERCENTAGE_OF_BASIC" as const, defaultValue: 12, isTaxable: false, isStatutoryApplicable: true, isSystem: true },
];

export async function listSalaryComponents(actor: AuthenticatedUser) {
  assertPermission(actor.role, PERMISSIONS.PAYROLL_SALARY_READ);
  return prisma.salaryComponent.findMany({
    orderBy: [{ category: "asc" }, { name: "asc" }],
  });
}

export async function seedStandardSalaryComponents(
  actor: AuthenticatedUser,
  meta: RequestMetadata = {}
) {
  assertPermission(actor.role, PERMISSIONS.PAYROLL_SALARY_MANAGE);
  const company = await getPrimaryCompany();
  if (!company) throw new BadRequestError("Company record not found");

  let createdCount = 0;
  for (const item of STANDARD_COMPONENTS) {
    const existing = await prisma.salaryComponent.findUnique({
      where: { companyId_code: { companyId: company.id, code: item.code } },
      select: { id: true },
    });
    if (!existing) {
      await prisma.salaryComponent.create({
        data: { companyId: company.id, ...item },
      });
      createdCount += 1;
    }
  }

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "CREATE",
    entityType: "SalaryComponent",
    summary: `Initialized ${createdCount} standard salary component(s)`,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });

  return { createdCount };
}

export async function createSalaryComponent(
  actor: AuthenticatedUser,
  rawInput: unknown,
  meta: RequestMetadata = {}
) {
  assertPermission(actor.role, PERMISSIONS.PAYROLL_SALARY_MANAGE);
  const input = upsertSalaryComponentSchema.parse(rawInput);
  const company = await getPrimaryCompany();
  if (!company) throw new BadRequestError("Company record not found");

  const dup = await prisma.salaryComponent.findUnique({
    where: { companyId_code: { companyId: company.id, code: input.code } },
    select: { id: true },
  });
  if (dup) throw new ConflictError(`Salary component code "${input.code}" already exists.`);

  const created = await prisma.salaryComponent.create({
    data: {
      companyId: company.id,
      name: input.name,
      code: input.code,
      category: input.category,
      calculationType: input.calculationType,
      defaultValue: input.defaultValue,
      isTaxable: input.isTaxable,
      isStatutoryApplicable: input.isStatutoryApplicable,
      effectiveFrom: normalizeDate(input.effectiveFrom),
      description: input.description ?? null,
    },
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "CREATE",
    entityType: "SalaryComponent",
    entityId: created.id,
    summary: `Created salary component ${created.name} (${created.code})`,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });

  return created;
}

export async function updateSalaryComponent(
  actor: AuthenticatedUser,
  id: string,
  rawInput: unknown,
  meta: RequestMetadata = {}
) {
  assertPermission(actor.role, PERMISSIONS.PAYROLL_SALARY_MANAGE);
  const input = upsertSalaryComponentSchema.parse(rawInput);

  const existing = await prisma.salaryComponent.findUnique({ where: { id } });
  if (!existing) throw new NotFoundError("Salary component not found");

  const updated = await prisma.salaryComponent.update({
    where: { id },
    data: {
      name: input.name,
      code: input.code,
      category: input.category,
      calculationType: input.calculationType,
      defaultValue: input.defaultValue,
      isTaxable: input.isTaxable,
      isStatutoryApplicable: input.isStatutoryApplicable,
      effectiveFrom: input.effectiveFrom
        ? normalizeDate(input.effectiveFrom)
        : existing.effectiveFrom,
      description: input.description ?? null,
    },
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "UPDATE",
    entityType: "SalaryComponent",
    entityId: updated.id,
    summary: `Updated salary component ${updated.name} (${updated.code})`,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });

  return updated;
}

// =============================================================================
// SALARY STRUCTURES MANAGEMENT
// =============================================================================

const STRUCTURE_INCLUDE = {
  components: {
    orderBy: { sortOrder: "asc" as const },
    include: { salaryComponent: true },
  },
  _count: { select: { assignments: true } },
} satisfies Prisma.SalaryStructureInclude;

export async function listSalaryStructures(actor: AuthenticatedUser) {
  assertPermission(actor.role, PERMISSIONS.PAYROLL_SALARY_READ);
  return prisma.salaryStructure.findMany({
    orderBy: [{ isActive: "desc" }, { name: "asc" }],
    include: STRUCTURE_INCLUDE,
  });
}

export async function getSalaryStructureDetail(
  actor: AuthenticatedUser,
  id: string
) {
  assertPermission(actor.role, PERMISSIONS.PAYROLL_SALARY_READ);
  const item = await prisma.salaryStructure.findUnique({
    where: { id },
    include: {
      ...STRUCTURE_INCLUDE,
      assignments: {
        where: { isActive: true },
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
      },
    },
  });
  if (!item) throw new NotFoundError("Salary structure not found");
  return item;
}

export async function createSalaryStructure(
  actor: AuthenticatedUser,
  rawInput: unknown,
  meta: RequestMetadata = {}
) {
  assertPermission(actor.role, PERMISSIONS.PAYROLL_SALARY_MANAGE);
  const input = upsertSalaryStructureSchema.parse(rawInput);
  const company = await getPrimaryCompany();
  if (!company) throw new BadRequestError("Company record not found");

  const dup = await prisma.salaryStructure.findUnique({
    where: { companyId_code: { companyId: company.id, code: input.code } },
    select: { id: true },
  });
  if (dup) throw new ConflictError(`Salary structure code "${input.code}" already exists.`);

  const created = await prisma.salaryStructure.create({
    data: {
      companyId: company.id,
      name: input.name,
      code: input.code,
      description: input.description ?? null,
      calculationMethod: input.calculationMethod,
      fixedPayableDays: input.fixedPayableDays,
      effectiveFrom: normalizeDate(input.effectiveFrom),
      components: {
        create: input.components.map((c, idx) => ({
          salaryComponentId: c.salaryComponentId,
          calculationType: c.calculationType,
          value: c.value,
          sortOrder: c.sortOrder ?? idx,
        })),
      },
    },
    include: STRUCTURE_INCLUDE,
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "CREATE",
    entityType: "SalaryStructure",
    entityId: created.id,
    summary: `Created salary structure ${created.name} (${created.code})`,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });

  return created;
}

export async function updateSalaryStructure(
  actor: AuthenticatedUser,
  id: string,
  rawInput: unknown,
  meta: RequestMetadata = {}
) {
  assertPermission(actor.role, PERMISSIONS.PAYROLL_SALARY_MANAGE);
  const input = upsertSalaryStructureSchema.parse(rawInput);

  const existing = await prisma.salaryStructure.findUnique({ where: { id } });
  if (!existing) throw new NotFoundError("Salary structure not found");

  const dup = await prisma.salaryStructure.findFirst({
    where: { companyId: existing.companyId, code: input.code, NOT: { id } },
    select: { id: true },
  });
  if (dup) throw new ConflictError(`Salary structure code "${input.code}" already exists.`);

  const updated = await prisma.$transaction(async (tx) => {
    await tx.salaryStructureComponent.deleteMany({
      where: { salaryStructureId: id },
    });

    return tx.salaryStructure.update({
      where: { id },
      data: {
        name: input.name,
        code: input.code,
        description: input.description ?? null,
        calculationMethod: input.calculationMethod,
        fixedPayableDays: input.fixedPayableDays,
        effectiveFrom: input.effectiveFrom
          ? normalizeDate(input.effectiveFrom)
          : existing.effectiveFrom,
        components: {
          create: input.components.map((c, idx) => ({
            salaryComponentId: c.salaryComponentId,
            calculationType: c.calculationType,
            value: c.value,
            sortOrder: c.sortOrder ?? idx,
          })),
        },
      },
      include: STRUCTURE_INCLUDE,
    });
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "UPDATE",
    entityType: "SalaryStructure",
    entityId: updated.id,
    summary: `Updated salary structure ${updated.name} (${updated.code})`,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });

  return updated;
}

// =============================================================================
// EMPLOYEE SALARY ASSIGNMENT, REVISIONS & CONFIDENTIAL PROFILE
// =============================================================================

export async function assignEmployeeSalary(
  actor: AuthenticatedUser,
  rawInput: unknown,
  meta: RequestMetadata = {}
) {
  assertPermission(actor.role, PERMISSIONS.PAYROLL_SALARY_MANAGE);
  const input = assignEmployeeSalarySchema.parse(rawInput);

  const [employee, structure] = await Promise.all([
    prisma.employee.findUnique({
      where: { id: input.employeeId },
      select: { id: true, companyId: true, employeeCode: true },
    }),
    prisma.salaryStructure.findUnique({
      where: { id: input.salaryStructureId },
      include: STRUCTURE_INCLUDE,
    }),
  ]);
  if (!employee) throw new NotFoundError("Employee not found");
  if (!structure || !structure.isActive) {
    throw new BadRequestError("Salary structure not found or inactive");
  }

  const breakdown = computeSalaryStructureBreakdown({
    annualCtc: input.annualCtc,
    components: structure.components.map((sc) => ({
      salaryComponentId: sc.salaryComponentId,
      code: sc.salaryComponent.code,
      name: sc.salaryComponent.name,
      category: sc.salaryComponent.category,
      calculationType: sc.calculationType,
      value: sc.value.toString(),
      isTaxable: sc.salaryComponent.isTaxable,
      isStatutoryApplicable: sc.salaryComponent.isStatutoryApplicable,
    })),
    overrides: input.componentOverrides,
  });

  const effectiveFrom = normalizeDate(input.effectiveFrom);
  const previousEnd = new Date(effectiveFrom.getTime() - 86_400_000);

  const assignment = await prisma.$transaction(async (tx) => {
    await tx.employeeSalaryAssignment.updateMany({
      where: { employeeId: employee.id, isActive: true },
      data: { isActive: false, effectiveTo: previousEnd },
    });

    return tx.employeeSalaryAssignment.create({
      data: {
        companyId: employee.companyId,
        employeeId: employee.id,
        salaryStructureId: structure.id,
        annualCtc: breakdown.annualCtc,
        monthlyCtc: breakdown.monthlyCtc,
        monthlyGross: breakdown.monthlyGross,
        monthlyBasic: breakdown.monthlyBasic,
        monthlyEmployerContrib: breakdown.monthlyEmployerContrib,
        monthlyDeductionsEst: breakdown.monthlyDeductionsEst,
        monthlyNetEst: breakdown.monthlyNetEst,
        componentOverrides: input.componentOverrides ?? undefined,
        effectiveFrom,
        isActive: true,
        assignedByUserId: actor.id,
        notes: input.notes ?? null,
      },
      include: { salaryStructure: { include: STRUCTURE_INCLUDE } },
    });
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "SALARY_STRUCTURE_ASSIGN",
    entityType: "EmployeeSalaryAssignment",
    entityId: assignment.id,
    summary: `Assigned salary structure ${structure.code} to ${employee.employeeCode} (Annual CTC: ${breakdown.annualCtc})`,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });

  return { assignment, breakdown };
}

export async function reviseEmployeeSalary(
  actor: AuthenticatedUser,
  rawInput: unknown,
  meta: RequestMetadata = {}
) {
  assertPermission(actor.role, PERMISSIONS.PAYROLL_SALARY_MANAGE);
  const input = salaryRevisionSchema.parse(rawInput);

  const [employee, structure, currentActive] = await Promise.all([
    prisma.employee.findUnique({
      where: { id: input.employeeId },
      select: { id: true, companyId: true, employeeCode: true },
    }),
    prisma.salaryStructure.findUnique({
      where: { id: input.salaryStructureId },
      include: STRUCTURE_INCLUDE,
    }),
    prisma.employeeSalaryAssignment.findFirst({
      where: { employeeId: input.employeeId, isActive: true },
      orderBy: { effectiveFrom: "desc" },
    }),
  ]);
  if (!employee) throw new NotFoundError("Employee not found");
  if (!structure || !structure.isActive) {
    throw new BadRequestError("Selected salary structure is inactive");
  }

  const breakdown = computeSalaryStructureBreakdown({
    annualCtc: input.newAnnualCtc,
    components: structure.components.map((sc) => ({
      salaryComponentId: sc.salaryComponentId,
      code: sc.salaryComponent.code,
      name: sc.salaryComponent.name,
      category: sc.salaryComponent.category,
      calculationType: sc.calculationType,
      value: sc.value.toString(),
      isTaxable: sc.salaryComponent.isTaxable,
      isStatutoryApplicable: sc.salaryComponent.isStatutoryApplicable,
    })),
    overrides: input.componentOverrides,
  });

  const effectiveFrom = normalizeDate(input.effectiveFrom);
  const previousEnd = new Date(effectiveFrom.getTime() - 86_400_000);
  const prevCtc = toDec(currentActive?.annualCtc?.toString() ?? 0);
  const newCtc = toDec(breakdown.annualCtc);
  const revisionPct = prevCtc.gt(0)
    ? roundMoney(newCtc.minus(prevCtc).div(prevCtc).mul(100))
    : roundMoney(0);

  const result = await prisma.$transaction(async (tx) => {
    if (currentActive) {
      await tx.employeeSalaryAssignment.update({
        where: { id: currentActive.id },
        data: { isActive: false, effectiveTo: previousEnd },
      });
    }

    const newAssignment = await tx.employeeSalaryAssignment.create({
      data: {
        companyId: employee.companyId,
        employeeId: employee.id,
        salaryStructureId: structure.id,
        annualCtc: breakdown.annualCtc,
        monthlyCtc: breakdown.monthlyCtc,
        monthlyGross: breakdown.monthlyGross,
        monthlyBasic: breakdown.monthlyBasic,
        monthlyEmployerContrib: breakdown.monthlyEmployerContrib,
        monthlyDeductionsEst: breakdown.monthlyDeductionsEst,
        monthlyNetEst: breakdown.monthlyNetEst,
        componentOverrides: input.componentOverrides ?? undefined,
        effectiveFrom,
        isActive: true,
        assignedByUserId: actor.id,
        notes: input.reason,
      },
      include: { salaryStructure: { include: STRUCTURE_INCLUDE } },
    });

    const revision = await tx.salaryRevision.create({
      data: {
        companyId: employee.companyId,
        employeeId: employee.id,
        previousAssignmentId: currentActive?.id ?? null,
        newAssignmentId: newAssignment.id,
        previousAnnualCtc: moneyNumber(prevCtc),
        newAnnualCtc: breakdown.annualCtc,
        revisionPercentage: moneyNumber(revisionPct),
        effectiveFrom,
        reason: input.reason,
        approvedByUserId: actor.id,
      },
    });

    return { newAssignment, revision };
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "SALARY_REVISION",
    entityType: "SalaryRevision",
    entityId: result.revision.id,
    summary: `Revised salary for ${employee.employeeCode}: ${moneyNumber(prevCtc)} -> ${breakdown.annualCtc} (${moneyNumber(revisionPct)}%)`,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });

  return { ...result, breakdown };
}

export async function getEmployeeSalaryHistoryForActor(
  actor: AuthenticatedUser,
  requestedEmployeeId?: string
) {
  const targetEmployeeId = requestedEmployeeId ?? actor.employeeId;
  if (!targetEmployeeId) {
    throw new BadRequestError("Linked employee profile required");
  }

  if (targetEmployeeId !== actor.employeeId) {
    if (!isFullAccessRole(actor.role)) {
      throw new ForbiddenError(
        "You are not authorized to access another employee's confidential salary records."
      );
    }
    assertPermission(actor.role, PERMISSIONS.PAYROLL_SALARY_READ);
  } else {
    assertPermission(actor.role, PERMISSIONS.PAYROLL_SELF);
  }

  const [employee, assignments, revisions, profile] = await Promise.all([
    prisma.employee.findUnique({
      where: { id: targetEmployeeId },
      select: {
        id: true,
        employeeCode: true,
        firstName: true,
        lastName: true,
        department: { select: { name: true } },
        designation: { select: { title: true } },
      },
    }),
    prisma.employeeSalaryAssignment.findMany({
      where: { employeeId: targetEmployeeId },
      orderBy: { effectiveFrom: "desc" },
      include: { salaryStructure: { include: STRUCTURE_INCLUDE } },
    }),
    prisma.salaryRevision.findMany({
      where: { employeeId: targetEmployeeId },
      orderBy: { effectiveFrom: "desc" },
    }),
    prisma.employeePayrollProfile.findUnique({
      where: { employeeId: targetEmployeeId },
    }),
  ]);

  if (!employee) throw new NotFoundError("Employee not found");

  const activeAssignment = assignments.find((a) => a.isActive) ?? assignments[0] ?? null;
  const activeBreakdown = activeAssignment
    ? computeSalaryStructureBreakdown({
        annualCtc: activeAssignment.annualCtc.toString(),
        components: activeAssignment.salaryStructure.components.map((sc) => ({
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
          (activeAssignment.componentOverrides as Record<string, number> | null) ??
          undefined,
      })
    : null;

  return {
    employee,
    activeAssignment,
    activeBreakdown,
    assignments,
    revisions,
    payrollProfile: profile
      ? {
          ...profile,
          bankAccountNumberMasked: maskAccountNumber(profile.bankAccountNumber),
          bankAccountNumber: undefined, // Never leak raw account number in general views
        }
      : null,
  };
}

export async function listEmployeeSalariesForAdmin(actor: AuthenticatedUser) {
  assertPermission(actor.role, PERMISSIONS.PAYROLL_SALARY_READ);
  if (!isFullAccessRole(actor.role)) {
    throw new ForbiddenError("Only authorized payroll administrators may view company salaries.");
  }

  return prisma.employeeSalaryAssignment.findMany({
    where: { isActive: true },
    orderBy: { employee: { employeeCode: "asc" } },
    include: {
      employee: {
        select: {
          id: true,
          employeeCode: true,
          firstName: true,
          lastName: true,
          department: { select: { id: true, name: true } },
          designation: { select: { id: true, title: true } },
        },
      },
      salaryStructure: {
        select: { id: true, name: true, code: true, calculationMethod: true },
      },
    },
  });
}

export async function updateEmployeePayrollProfile(
  actor: AuthenticatedUser,
  employeeId: string,
  rawInput: unknown,
  meta: RequestMetadata = {}
) {
  assertPermission(actor.role, PERMISSIONS.PAYROLL_SALARY_MANAGE);
  const input = updateEmployeePayrollProfileSchema.parse(rawInput);

  const emp = await prisma.employee.findUnique({
    where: { id: employeeId },
    select: { id: true, employeeCode: true },
  });
  if (!emp) throw new NotFoundError("Employee not found");

  const existing = await prisma.employeePayrollProfile.findUnique({
    where: { employeeId },
  });

  const saved = await prisma.employeePayrollProfile.upsert({
    where: { employeeId },
    update: {
      bankAccountName: input.bankAccountName ?? existing?.bankAccountName ?? null,
      bankAccountNumber:
        input.bankAccountNumber && !input.bankAccountNumber.includes("*")
          ? input.bankAccountNumber
          : (existing?.bankAccountNumber ?? null),
      bankIfscCode: input.bankIfscCode ?? existing?.bankIfscCode ?? null,
      bankName: input.bankName ?? existing?.bankName ?? null,
      panNumber: input.panNumber ?? existing?.panNumber ?? null,
      uanNumber: input.uanNumber ?? existing?.uanNumber ?? null,
      pfMemberId: input.pfMemberId ?? existing?.pfMemberId ?? null,
      esiNumber: input.esiNumber ?? existing?.esiNumber ?? null,
      workState: input.workState ?? existing?.workState ?? null,
      pfApplicable: input.pfApplicable,
      esiApplicable: input.esiApplicable,
      ptApplicable: input.ptApplicable,
      tdsApplicable: input.tdsApplicable,
      taxRegime: input.taxRegime,
    },
    create: {
      employeeId,
      bankAccountName: input.bankAccountName ?? null,
      bankAccountNumber: input.bankAccountNumber ?? null,
      bankIfscCode: input.bankIfscCode ?? null,
      bankName: input.bankName ?? null,
      panNumber: input.panNumber ?? null,
      uanNumber: input.uanNumber ?? null,
      pfMemberId: input.pfMemberId ?? null,
      esiNumber: input.esiNumber ?? null,
      workState: input.workState ?? null,
      pfApplicable: input.pfApplicable,
      esiApplicable: input.esiApplicable,
      ptApplicable: input.ptApplicable,
      tdsApplicable: input.tdsApplicable,
      taxRegime: input.taxRegime,
    },
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "UPDATE",
    entityType: "EmployeePayrollProfile",
    entityId: saved.id,
    summary: `Updated statutory/banking compliance profile for ${emp.employeeCode}`,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });

  return {
    ...saved,
    bankAccountNumberMasked: maskAccountNumber(saved.bankAccountNumber),
    bankAccountNumber: undefined,
  };
}

// =============================================================================
// INDIAN STATUTORY CONFIGURATIONS & TAX DECLARATIONS
// =============================================================================

export async function listStatutoryConfigurations(actor: AuthenticatedUser) {
  assertPermission(actor.role, PERMISSIONS.PAYROLL_STATUTORY_MANAGE);
  return prisma.statutoryConfiguration.findMany({
    orderBy: [{ statutoryType: "asc" }, { version: "desc" }, { effectiveFrom: "desc" }],
  });
}

export async function createOrVersionStatutoryConfig(
  actor: AuthenticatedUser,
  rawInput: unknown,
  meta: RequestMetadata = {}
) {
  assertPermission(actor.role, PERMISSIONS.PAYROLL_STATUTORY_MANAGE);
  const input = upsertStatutoryConfigSchema.parse(rawInput);
  const company = await getPrimaryCompany();
  if (!company) throw new BadRequestError("Company record not found");

  const effectiveFrom = normalizeDate(input.effectiveFrom);
  const effectiveTo = input.effectiveTo ? normalizeDate(input.effectiveTo) : null;

  const saved = await prisma.$transaction(async (tx) => {
    const latest = await tx.statutoryConfiguration.findFirst({
      where: {
        companyId: company.id,
        statutoryType: input.statutoryType,
        stateCode: input.stateCode ?? null,
        financialYear: input.financialYear ?? null,
      },
      orderBy: { version: "desc" },
    });

    const nextVersion = (latest?.version ?? 0) + 1;
    if (latest && latest.isActive) {
      await tx.statutoryConfiguration.update({
        where: { id: latest.id },
        data: {
          isActive: false,
          effectiveTo: new Date(effectiveFrom.getTime() - 86_400_000),
        },
      });
    }

    return tx.statutoryConfiguration.create({
      data: {
        companyId: company.id,
        statutoryType: input.statutoryType,
        name: input.name,
        stateCode: input.stateCode ?? null,
        financialYear: input.financialYear ?? null,
        effectiveFrom,
        effectiveTo,
        version: nextVersion,
        rulesJson: input.rulesJson as Prisma.InputJsonValue,
        isActive: true,
      },
    });
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "STATUTORY_CONFIG_UPDATE",
    entityType: "StatutoryConfiguration",
    entityId: saved.id,
    summary: `Configured ${saved.statutoryType} v${saved.version} (${saved.name}${saved.stateCode ? ` - ${saved.stateCode}` : ""})`,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });

  return saved;
}

export async function listTaxDeclarationsForActor(
  actor: AuthenticatedUser,
  employeeId?: string,
  financialYear?: string
) {
  const targetId = employeeId ?? actor.employeeId;
  if (!isFullAccessRole(actor.role) && targetId !== actor.employeeId) {
    throw new ForbiddenError("Cannot view another employee's tax declarations.");
  }
  if (isFullAccessRole(actor.role)) {
    assertPermission(actor.role, PERMISSIONS.PAYROLL_SALARY_READ);
  } else {
    assertPermission(actor.role, PERMISSIONS.PAYROLL_SELF);
  }

  return prisma.taxDeclaration.findMany({
    where: {
      ...(targetId ? { employeeId: targetId } : {}),
      ...(financialYear ? { financialYear } : {}),
    },
    orderBy: { financialYear: "desc" },
    include: {
      employee: {
        select: { id: true, employeeCode: true, firstName: true, lastName: true },
      },
    },
  });
}

export async function upsertTaxDeclarationForActor(
  actor: AuthenticatedUser,
  rawInput: unknown,
  meta: RequestMetadata = {}
) {
  assertPermission(actor.role, PERMISSIONS.PAYROLL_SELF);
  if (!actor.employeeId) {
    throw new BadRequestError("Linked employee profile required.");
  }

  const input = upsertTaxDeclarationSchema.parse(rawInput);
  const company = await getPrimaryCompany();
  if (!company) throw new BadRequestError("Company record not found");

  const saved = await prisma.taxDeclaration.upsert({
    where: {
      employeeId_financialYear: {
        employeeId: actor.employeeId,
        financialYear: input.financialYear,
      },
    },
    update: {
      regime: input.regime,
      declaredExemptions: input.declaredExemptions,
      section80C: input.section80C,
      section80D: input.section80D,
      hraExemption: input.hraExemption,
      otherExemptions: input.otherExemptions,
      remarks: input.remarks ?? null,
    },
    create: {
      companyId: company.id,
      employeeId: actor.employeeId,
      financialYear: input.financialYear,
      regime: input.regime,
      declaredExemptions: input.declaredExemptions,
      section80C: input.section80C,
      section80D: input.section80D,
      hraExemption: input.hraExemption,
      otherExemptions: input.otherExemptions,
      remarks: input.remarks ?? null,
    },
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "UPDATE",
    entityType: "TaxDeclaration",
    entityId: saved.id,
    summary: `Submitted ${input.regime} tax declaration for FY ${input.financialYear}`,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });

  return saved;
}
