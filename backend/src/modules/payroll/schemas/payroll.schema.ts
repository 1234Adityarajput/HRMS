import { z } from "zod";
import { uuidSchema } from "@/validators/common";

export const salaryCategoryValues = [
  "EARNING",
  "DEDUCTION",
  "EMPLOYER_CONTRIBUTION",
] as const;

export const salaryCalcTypeValues = [
  "FIXED",
  "PERCENTAGE_OF_BASIC",
  "PERCENTAGE_OF_GROSS",
  "PERCENTAGE_OF_CTC",
] as const;

export const payrollMethodValues = [
  "CALENDAR_DAYS",
  "FIXED_PAYABLE_DAYS",
  "WORKING_DAYS",
] as const;

export const statutoryTypeValues = [
  "PF",
  "ESI",
  "PROFESSIONAL_TAX",
  "TDS",
] as const;

export const taxRegimeValues = ["NEW_REGIME", "OLD_REGIME"] as const;

export const bonusTypeValues = [
  "MONTHLY",
  "QUARTERLY",
  "ANNUAL",
  "PERFORMANCE",
  "FESTIVAL",
  "ONE_TIME",
  "RECURRING_ALLOWANCE",
] as const;

export const paymentStatusValues = [
  "PENDING",
  "PROCESSING",
  "PAID",
  "FAILED",
] as const;

const monthKeySchema = z
  .string()
  .trim()
  .regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Use YYYY-MM format");

const dateStringSchema = z
  .string()
  .trim()
  .refine((v) => !Number.isNaN(Date.parse(v)), "Valid date is required");

// =============================================================================
// SALARY COMPONENTS & STRUCTURES
// =============================================================================

export const upsertSalaryComponentSchema = z.object({
  name: z.string().trim().min(2).max(120),
  code: z
    .string()
    .trim()
    .toUpperCase()
    .min(2)
    .max(32)
    .regex(/^[A-Z0-9_-]+$/, "Use uppercase letters, numbers, - or _"),
  category: z.enum(salaryCategoryValues),
  calculationType: z.enum(salaryCalcTypeValues).default("FIXED"),
  defaultValue: z.coerce.number().min(0).max(10_000_000).default(0),
  isTaxable: z.boolean().default(true),
  isStatutoryApplicable: z.boolean().default(true),
  effectiveFrom: dateStringSchema.optional(),
  description: z.string().trim().max(500).optional().nullable(),
});

export const structureComponentItemSchema = z.object({
  salaryComponentId: uuidSchema,
  calculationType: z.enum(salaryCalcTypeValues).default("FIXED"),
  value: z.coerce.number().min(0).max(10_000_000),
  sortOrder: z.coerce.number().int().min(0).max(100).default(0),
});

export const upsertSalaryStructureSchema = z.object({
  name: z.string().trim().min(2).max(120),
  code: z
    .string()
    .trim()
    .toUpperCase()
    .min(2)
    .max(32)
    .regex(/^[A-Z0-9_-]+$/, "Use uppercase letters, numbers, - or _"),
  description: z.string().trim().max(500).optional().nullable(),
  calculationMethod: z.enum(payrollMethodValues).default("CALENDAR_DAYS"),
  fixedPayableDays: z.coerce.number().int().min(20).max(31).default(30),
  effectiveFrom: dateStringSchema.optional(),
  components: z
    .array(structureComponentItemSchema)
    .min(1, "Include at least one salary component"),
});

export const assignEmployeeSalarySchema = z.object({
  employeeId: uuidSchema,
  salaryStructureId: uuidSchema,
  annualCtc: z.coerce.number().min(0).max(100_000_000),
  effectiveFrom: dateStringSchema,
  componentOverrides: z.record(z.string(), z.coerce.number().min(0)).optional(),
  notes: z.string().trim().max(500).optional(),
});

export const salaryRevisionSchema = z.object({
  employeeId: uuidSchema,
  salaryStructureId: uuidSchema,
  newAnnualCtc: z.coerce.number().min(0).max(100_000_000),
  effectiveFrom: dateStringSchema,
  reason: z.string().trim().min(5, "Revision reason is mandatory").max(1000),
  componentOverrides: z.record(z.string(), z.coerce.number().min(0)).optional(),
});

export const updateEmployeePayrollProfileSchema = z.object({
  bankAccountName: z.string().trim().max(150).optional().nullable(),
  bankAccountNumber: z.string().trim().max(64).optional().nullable(),
  bankIfscCode: z.string().trim().toUpperCase().max(20).optional().nullable(),
  bankName: z.string().trim().max(120).optional().nullable(),
  panNumber: z.string().trim().toUpperCase().max(20).optional().nullable(),
  uanNumber: z.string().trim().max(24).optional().nullable(),
  pfMemberId: z.string().trim().max(40).optional().nullable(),
  esiNumber: z.string().trim().max(32).optional().nullable(),
  workState: z.string().trim().toUpperCase().max(64).optional().nullable(),
  pfApplicable: z.boolean().default(true),
  esiApplicable: z.boolean().default(true),
  ptApplicable: z.boolean().default(true),
  tdsApplicable: z.boolean().default(true),
  taxRegime: z.enum(taxRegimeValues).default("NEW_REGIME"),
});

// =============================================================================
// STATUTORY COMPLIANCE CONFIGURATIONS & TAX DECLARATIONS
// =============================================================================

export const upsertStatutoryConfigSchema = z.object({
  statutoryType: z.enum(statutoryTypeValues),
  name: z.string().trim().min(2).max(120),
  stateCode: z.string().trim().toUpperCase().max(32).optional().nullable(),
  financialYear: z.string().trim().max(16).optional().nullable(),
  effectiveFrom: dateStringSchema,
  effectiveTo: dateStringSchema.optional().nullable(),
  rulesJson: z.record(z.string(), z.unknown()),
});

export const upsertTaxDeclarationSchema = z.object({
  financialYear: z.string().trim().min(4).max(16),
  regime: z.enum(taxRegimeValues),
  declaredExemptions: z.coerce.number().min(0).max(10_000_000).default(0),
  section80C: z.coerce.number().min(0).max(1_000_000).default(0),
  section80D: z.coerce.number().min(0).max(1_000_000).default(0),
  hraExemption: z.coerce.number().min(0).max(5_000_000).default(0),
  otherExemptions: z.coerce.number().min(0).max(5_000_000).default(0),
  remarks: z.string().trim().max(500).optional().nullable(),
});

// =============================================================================
// BONUSES, INCENTIVES, ADVANCES & LOANS
// =============================================================================

export const createBonusSchema = z.object({
  employeeId: uuidSchema,
  departmentId: uuidSchema.optional().nullable(),
  bonusType: z.enum(bonusTypeValues),
  title: z.string().trim().min(2).max(150),
  amount: z.coerce.number().positive("Amount must be positive").max(50_000_000),
  payMonth: monthKeySchema,
  isRecurring: z.boolean().default(false),
  remarks: z.string().trim().max(500).optional().nullable(),
});

export const createIncentiveSchema = z.object({
  employeeId: uuidSchema,
  departmentId: uuidSchema.optional().nullable(),
  title: z.string().trim().min(2).max(150),
  amount: z.coerce.number().positive("Amount must be positive").max(50_000_000),
  payMonth: monthKeySchema,
  remarks: z.string().trim().max(500).optional().nullable(),
});

export const bonusDecisionSchema = z.object({
  decision: z.enum(["approve", "reject"]),
  remarks: z.string().trim().max(500).optional(),
});

export const createAdvanceSchema = z.object({
  amount: z.coerce.number().positive().max(10_000_000),
  monthlyRecovery: z.coerce.number().positive().max(10_000_000),
  startMonth: monthKeySchema,
  reason: z.string().trim().min(5, "Reason is required").max(1000),
});

export const createLoanSchema = z.object({
  loanType: z.string().trim().min(2).max(80),
  principalAmount: z.coerce.number().positive().max(50_000_000),
  interestRateAnnual: z.coerce.number().min(0).max(50).default(0),
  tenureMonths: z.coerce.number().int().min(1).max(240),
  monthlyEmi: z.coerce.number().positive().max(10_000_000),
  startMonth: monthKeySchema,
  reason: z.string().trim().min(5, "Reason is required").max(1000),
});

export const advanceLoanDecisionSchema = z.object({
  decision: z.enum(["approve", "reject", "disburse", "close"]),
  monthlyRecovery: z.coerce.number().positive().optional(),
  startMonth: monthKeySchema.optional(),
  comment: z.string().trim().max(500).optional(),
});

// =============================================================================
// PAYROLL PERIODS, RUNS, APPROVALS, PAYMENTS & REPORTS
// =============================================================================

export const createPayrollPeriodSchema = z.object({
  month: z.coerce.number().int().min(1).max(12),
  year: z.coerce.number().int().min(2020).max(2100),
  standardWorkingDays: z.coerce.number().int().min(1).max(31).optional(),
});

export const calculatePayrollSchema = z.object({
  payrollPeriodId: uuidSchema,
  calculationMethod: z.enum(payrollMethodValues).default("CALENDAR_DAYS"),
  employeeId: uuidSchema.optional(),
  employeeIds: z.array(uuidSchema).min(1).optional(),
  isSupplementary: z.boolean().default(false),
});

export const payrollActionSchema = z.object({
  comment: z.string().trim().max(1000).optional(),
});

export const updatePaymentStatusSchema = z.object({
  status: z.enum(paymentStatusValues),
  paymentDate: dateStringSchema.optional().nullable(),
  referenceNumber: z.string().trim().max(120).optional().nullable(),
  remarks: z.string().trim().max(500).optional().nullable(),
});

export const payrollReportQuerySchema = z.object({
  reportType: z
    .enum([
      "monthly",
      "annual",
      "employee_salary",
      "department",
      "earnings",
      "deductions",
      "net_salary",
      "pf",
      "esi",
      "professional_tax",
      "tds",
      "overtime",
      "loan_advance",
      "payment",
    ])
    .default("monthly"),
  monthKey: monthKeySchema.optional(),
  financialYear: z.string().trim().max(16).optional(),
  departmentId: uuidSchema.optional(),
  employeeId: uuidSchema.optional(),
  format: z.enum(["json", "xlsx", "pdf", "csv"]).default("json"),
});
