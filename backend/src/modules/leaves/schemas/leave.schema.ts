import { z } from "zod";
import { uuidSchema } from "@/validators/common";

export const employmentTypeValues = [
  "FULL_TIME",
  "PART_TIME",
  "CONTRACT",
  "INTERN",
  "CONSULTANT",
] as const;

export const genderValues = [
  "MALE",
  "FEMALE",
  "NON_BINARY",
  "PREFER_NOT_TO_SAY",
] as const;

export const leaveApplicationStatusValues = [
  "DRAFT",
  "PENDING",
  "APPROVED",
  "REJECTED",
  "CANCELLED",
  "WITHDRAWN",
] as const;

export const halfDaySessionValues = ["FIRST_HALF", "SECOND_HALF"] as const;

const dateStringSchema = z
  .string()
  .trim()
  .refine((v) => !Number.isNaN(Date.parse(v)), "Valid date is required");

// =============================================================================
// LEAVE TYPES
// =============================================================================

export const leaveTypeListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
  search: z.string().trim().max(120).optional(),
  isActive: z
    .enum(["true", "false"])
    .optional()
    .transform((v) => (v === undefined ? undefined : v === "true")),
  isPaid: z
    .enum(["true", "false"])
    .optional()
    .transform((v) => (v === undefined ? undefined : v === "true")),
});

export const upsertLeaveTypeSchema = z.object({
  name: z.string().trim().min(2, "Leave type name is required").max(120),
  code: z
    .string()
    .trim()
    .toUpperCase()
    .min(2, "Leave code is required")
    .max(32)
    .regex(/^[A-Z0-9_-]+$/, "Use uppercase letters, numbers, - or _"),
  description: z.string().trim().max(1000).optional().nullable(),
  isPaid: z.boolean().default(true),
  maxAnnualAllocation: z.coerce.number().min(0).max(365).default(12),
  monthlyAccrualDays: z.coerce.number().min(0).max(31).default(0),
  carryForwardAllowed: z.boolean().default(false),
  maxCarryForwardDays: z.coerce.number().min(0).max(365).default(0),
  encashmentAllowed: z.boolean().default(false),
  minNoticeDays: z.coerce.number().int().min(0).max(180).default(0),
  maxConsecutiveDays: z.coerce
    .number()
    .int()
    .min(1)
    .max(365)
    .optional()
    .nullable(),
  halfDayAllowed: z.boolean().default(true),
  negativeBalanceAllowed: z.boolean().default(false),
  requiresDocument: z.boolean().default(false),
  applicableEmploymentTypes: z.array(z.enum(employmentTypeValues)).default([]),
  applicableDepartmentIds: z.array(uuidSchema).default([]),
  applicableGenders: z.array(z.enum(genderValues)).default([]),
});

export const toggleLeaveTypeStatusSchema = z.object({
  isActive: z.boolean(),
});

// =============================================================================
// LEAVE POLICIES & ASSIGNMENTS
// =============================================================================

export const leavePolicyRuleInputSchema = z.object({
  leaveTypeId: uuidSchema,
  annualAllocation: z.coerce.number().min(0).max(365),
  monthlyAccrual: z.coerce.number().min(0).max(31).default(0),
  carryForwardAllowed: z.boolean().default(false),
  maxCarryForward: z.coerce.number().min(0).max(365).default(0),
  maxAccumulation: z.coerce.number().min(0).max(365).default(30),
  probationAllowed: z.boolean().default(true),
  requiresApproval: z.boolean().default(true),
});

export const upsertLeavePolicySchema = z.object({
  name: z.string().trim().min(2, "Policy name is required").max(120),
  code: z
    .string()
    .trim()
    .toUpperCase()
    .min(2, "Policy code is required")
    .max(32)
    .regex(/^[A-Z0-9_-]+$/, "Use uppercase letters, numbers, - or _"),
  description: z.string().trim().max(1000).optional().nullable(),
  effectiveFrom: dateStringSchema,
  effectiveTo: dateStringSchema.optional().nullable(),
  excludeWeeklyOffs: z.boolean().default(true),
  excludeHolidays: z.boolean().default(true),
  allowPastDateLeave: z.boolean().default(false),
  maxPastDateDays: z.coerce.number().int().min(0).max(365).default(7),
  probationRestricted: z.boolean().default(false),
  probationMonths: z.coerce.number().int().min(0).max(36).default(3),
  joiningDateEligibilityDays: z.coerce.number().int().min(0).max(365).default(0),
  requiresApproval: z.boolean().default(true),
  reservePendingBalance: z.boolean().default(true),
  allowApprovedCancellation: z.boolean().default(true),
  requireCancellationApproval: z.boolean().default(true),
  allowManagerSelfApproval: z.boolean().default(false),
  requireEmergencyContact: z.boolean().default(false),
  isDefault: z.boolean().default(false),
  rules: z.array(leavePolicyRuleInputSchema).min(1, "Configure at least one leave type rule"),
});

export const assignLeavePolicySchema = z
  .object({
    policyId: uuidSchema,
    employeeIds: z.array(uuidSchema).optional(),
    departmentId: uuidSchema.optional(),
    effectiveFrom: dateStringSchema,
    effectiveTo: dateStringSchema.optional().nullable(),
    notes: z.string().trim().max(500).optional(),
  })
  .refine(
    (d) => (d.employeeIds && d.employeeIds.length > 0) || Boolean(d.departmentId),
    {
      message: "Select at least one employee or department",
      path: ["employeeIds"],
    }
  );

// =============================================================================
// LEAVE APPLICATIONS, PREVIEW, APPROVALS, CANCELLATION & BALANCES
// =============================================================================

export const leavePreviewSchema = z.object({
  leaveTypeId: uuidSchema,
  startDate: dateStringSchema,
  endDate: dateStringSchema,
  isHalfDay: z.boolean().default(false),
});

export const applyLeaveSchema = z
  .object({
    leaveTypeId: uuidSchema,
    startDate: dateStringSchema,
    endDate: dateStringSchema,
    isHalfDay: z.boolean().default(false),
    halfDaySession: z.enum(halfDaySessionValues).optional().nullable(),
    reason: z.string().trim().min(5, "Reason must be at least 5 characters").max(2000),
    emergencyContact: z.string().trim().max(150).optional().nullable(),
    saveAsDraft: z.boolean().default(false),
  })
  .refine(
    (d) => !d.isHalfDay || Boolean(d.halfDaySession),
    {
      message: "Select First Half or Second Half for half-day leave",
      path: ["halfDaySession"],
    }
  );

export const leaveReviewSchema = z.object({
  comment: z.string().trim().max(1000).optional(),
  isOverride: z.boolean().default(false),
});

export const reassignApproverSchema = z.object({
  approverEmployeeId: uuidSchema,
  comment: z.string().trim().max(500).optional(),
});

export const cancelLeaveSchema = z.object({
  reason: z.string().trim().min(5, "Cancellation reason is required").max(1000),
});

export const reviewCancellationSchema = z.object({
  decision: z.enum(["approve", "reject"]),
  comment: z.string().trim().max(1000).optional(),
});

export const manualBalanceAdjustmentSchema = z.object({
  employeeId: uuidSchema,
  leaveTypeId: uuidSchema,
  year: z.coerce.number().int().min(2020).max(2100),
  transactionType: z
    .enum(["MANUAL_ADJUSTMENT", "ANNUAL_ALLOCATION", "MONTHLY_ACCRUAL", "CARRY_FORWARD", "EXPIRED", "ENCASHMENT"])
    .default("MANUAL_ADJUSTMENT"),
  daysDelta: z.coerce
    .number()
    .min(-365)
    .max(365)
    .refine((v) => v !== 0, "Adjustment days must be non-zero"),
  reason: z.string().trim().min(5, "Reason is mandatory for balance adjustments").max(500),
});

export const leaveListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  employeeId: uuidSchema.optional(),
  departmentId: uuidSchema.optional(),
  managerId: uuidSchema.optional(),
  leaveTypeId: uuidSchema.optional(),
  status: z.enum(leaveApplicationStatusValues).optional(),
  startDate: z.string().trim().optional(),
  endDate: z.string().trim().optional(),
  search: z.string().trim().max(120).optional(),
  sortBy: z
    .enum(["startDate", "appliedAt", "totalDays", "status"])
    .default("appliedAt"),
  sortOrder: z.enum(["asc", "desc"]).default("desc"),
});

export const leaveReportQuerySchema = z.object({
  reportType: z
    .enum([
      "employee",
      "department",
      "leave_type",
      "monthly",
      "annual",
      "balance",
      "pending",
      "utilization",
    ])
    .default("employee"),
  year: z.coerce.number().int().min(2020).max(2100).optional(),
  month: z.string().trim().regex(/^\d{4}-\d{2}$/).optional(),
  departmentId: uuidSchema.optional(),
  leaveTypeId: uuidSchema.optional(),
  employeeId: uuidSchema.optional(),
  format: z.enum(["json", "xlsx", "pdf", "csv"]).default("json"),
});
