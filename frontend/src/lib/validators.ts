import { z } from "zod";

export const loginFormSchema = z.object({
  email: z.string().trim().email("Enter a valid corporate email address"),
  password: z.string().min(1, "Password is required"),
  rememberMe: z.boolean().default(false),
});

export const forgotPasswordFormSchema = z.object({
  email: z.string().trim().email("Enter a valid corporate email address"),
});

export const passwordPolicySchema = z
  .string()
  .min(10, "Password must be at least 10 characters long")
  .max(128, "Password cannot exceed 128 characters")
  .regex(/[A-Z]/, "Password must include at least one uppercase letter")
  .regex(/[a-z]/, "Password must include at least one lowercase letter")
  .regex(/[0-9]/, "Password must include at least one number")
  .regex(
    /[^A-Za-z0-9]/,
    "Password must include at least one special character"
  );

export const resetPasswordFormSchema = z
  .object({
    token: z.string().min(32, "Paste the full password reset token"),
    newPassword: passwordPolicySchema,
    confirmPassword: z.string(),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export const changePasswordFormSchema = z
  .object({
    email: z.string().trim().email("Enter a valid work email address"),
    oldPassword: z.string().min(1, "Current password is required"),
    newPassword: passwordPolicySchema,
    confirmPassword: z.string().min(1, "Please confirm your new password"),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "New password and confirm password do not match",
    path: ["confirmPassword"],
  })
  .refine((data) => data.oldPassword !== data.newPassword, {
    message: "New password must be different from current password",
    path: ["newPassword"],
  });

export const initialSetupFormSchema = z.object({
  setupToken: z.string().min(8, "Enter INITIAL_SETUP_TOKEN from backend .env"),
  companyName: z.string().trim().min(2, "Company name is required").max(150),
  companyCode: z
    .string()
    .trim()
    .toUpperCase()
    .min(2)
    .max(24)
    .regex(/^[A-Z0-9_-]+$/, "Use uppercase letters, numbers, - or _"),
  adminName: z.string().trim().min(2, "Administrator name is required").max(150),
  adminEmail: z.string().trim().email("Enter a valid administrator email"),
  adminPassword: passwordPolicySchema,
});

export const employeeFormSchema = z.object({
  employeeCode: z
    .string()
    .trim()
    .toUpperCase()
    .min(2, "Employee code is required")
    .max(32)
    .regex(/^[A-Z0-9_-]+$/, "Use uppercase letters, numbers, - or _"),
  firstName: z.string().trim().min(1, "First name is required").max(80),
  middleName: z.string().trim().max(80).optional(),
  lastName: z.string().trim().min(1, "Last name is required").max(80),
  workEmail: z.string().trim().email("Valid official email is required"),
  personalEmail: z
    .string()
    .trim()
    .email("Enter a valid personal email")
    .optional()
    .or(z.literal("")),
  phone: z.string().trim().max(32).optional(),
  workPhone: z.string().trim().max(32).optional(),
  dateOfBirth: z.string().optional(),
  gender: z
    .enum(["MALE", "FEMALE", "NON_BINARY", "PREFER_NOT_TO_SAY", ""])
    .optional(),
  addressLine1: z.string().trim().max(255).optional(),
  city: z.string().trim().max(100).optional(),
  state: z.string().trim().max(100).optional(),
  country: z.string().trim().max(100).optional(),
  postalCode: z.string().trim().max(24).optional(),
  emergencyContactName: z.string().trim().max(120).optional(),
  emergencyContactRelation: z.string().trim().max(60).optional(),
  emergencyContactPhone: z.string().trim().max(32).optional(),
  branchId: z.string().optional(),
  departmentId: z.string().optional(),
  designationId: z.string().optional(),
  reportingManagerId: z.string().optional(),
  joiningDate: z.string().min(1, "Joining date is required"),
  employmentType: z.enum([
    "FULL_TIME",
    "PART_TIME",
    "CONTRACT",
    "INTERN",
    "CONSULTANT",
  ]),
  employmentStatus: z.enum([
    "ACTIVE",
    "PROBATION",
    "ON_LEAVE",
    "NOTICE_PERIOD",
    "TERMINATED",
    "RESIGNED",
  ]),
  workMode: z.enum(["ONSITE", "REMOTE", "HYBRID"]),
  workLocation: z.string().trim().max(120).optional(),
  highestQualification: z.string().trim().max(150).optional(),
  experienceYears: z.string().optional(),
  skillsText: z.string().optional(),
  notes: z.string().trim().max(2000).optional(),
  createUserAccount: z.boolean().default(false),
  accountRole: z
    .enum(["SUPER_ADMIN", "ADMIN", "HR", "MANAGER", "EMPLOYEE"])
    .default("EMPLOYEE"),
  accountPassword: z.string().optional(),
});

export const departmentFormSchema = z.object({
  name: z.string().trim().min(2, "Department name is required").max(120),
  code: z
    .string()
    .trim()
    .toUpperCase()
    .min(2, "Department code is required")
    .max(32)
    .regex(/^[A-Z0-9_-]+$/, "Use uppercase letters, numbers, - or _"),
  description: z.string().trim().max(1000).optional(),
  branchId: z.string().optional(),
  parentDepartmentId: z.string().optional(),
  headEmployeeId: z.string().optional(),
  costCenterId: z.string().optional(),
  annualBudget: z.string().optional(),
});

export const designationFormSchema = z.object({
  title: z.string().trim().min(2, "Designation title is required").max(120),
  code: z
    .string()
    .trim()
    .toUpperCase()
    .min(2, "Designation code is required")
    .max(32)
    .regex(/^[A-Z0-9_-]+$/, "Use uppercase letters, numbers, - or _"),
  departmentId: z.string().optional(),
  reportingDesignationId: z.string().optional(),
  employmentCategory: z.string().optional(),
  level: z.coerce.number().int().min(1).max(20),
  description: z.string().trim().max(1000).optional(),
});

export const assignManagerFormSchema = z.object({
  employeeId: z.string().uuid("Select an employee"),
  managerId: z.string().uuid("Select a reporting manager"),
  reportingType: z.enum(["PRIMARY", "DOTTED_LINE", "PROJECT"]),
});

export const selfProfileFormSchema = z.object({
  personalEmail: z
    .string()
    .trim()
    .email("Enter a valid personal email")
    .optional()
    .or(z.literal("")),
  phone: z.string().trim().max(32).optional(),
  addressLine1: z.string().trim().max(255).optional(),
  addressLine2: z.string().trim().max(255).optional(),
  city: z.string().trim().max(100).optional(),
  state: z.string().trim().max(100).optional(),
  country: z.string().trim().max(100).optional(),
  postalCode: z.string().trim().max(24).optional(),
  emergencyContactName: z.string().trim().max(120).optional(),
  emergencyContactRelation: z.string().trim().max(60).optional(),
  emergencyContactPhone: z.string().trim().max(32).optional(),
  highestQualification: z.string().trim().max(150).optional(),
  skillsText: z.string().optional(),
});

// =============================================================================
// PHASE 3: SHIFTS, ATTENDANCE, REGULARIZATION & OVERTIME VALIDATORS
// =============================================================================

const timeHHmmSchema = z
  .string()
  .trim()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use 24-hour HH:mm format (e.g. 09:00)");

export const shiftFormSchema = z.object({
  name: z.string().trim().min(2, "Shift name is required").max(120),
  code: z
    .string()
    .trim()
    .toUpperCase()
    .min(2, "Shift code is required")
    .max(32)
    .regex(/^[A-Z0-9_-]+$/, "Use uppercase letters, numbers, - or _"),
  shiftType: z.enum([
    "GENERAL",
    "MORNING",
    "EVENING",
    "NIGHT",
    "ROTATIONAL",
    "FLEXIBLE",
  ]),
  startTime: timeHHmmSchema,
  endTime: timeHHmmSchema,
  crossesMidnight: z.boolean().default(false),
  breakDurationMinutes: z.coerce.number().int().min(0).max(240),
  expectedWorkingMinutes: z.coerce.number().int().min(60).max(960),
  gracePeriodMinutes: z.coerce.number().int().min(0).max(120),
  lateArrivalThresholdMinutes: z.coerce.number().int().min(0).max(120),
  earlyDepartureThresholdMinutes: z.coerce.number().int().min(0).max(120),
  overtimeEligible: z.boolean().default(true),
  weeklyOffDays: z.array(z.number().int().min(0).max(6)).max(7),
  description: z.string().trim().max(1000).optional(),
});

export const manualAttendanceFormSchema = z.object({
  employeeId: z.string().uuid("Select an employee"),
  attendanceDate: z.string().min(1, "Date is required"),
  shiftId: z.string().optional(),
  checkInTime: z.string().optional(),
  checkOutTime: z.string().optional(),
  status: z.enum([
    "PRESENT",
    "ABSENT",
    "HALF_DAY",
    "LATE",
    "ON_LEAVE",
    "WEEKLY_OFF",
    "HOLIDAY",
  ]),
  totalBreakMinutes: z.coerce.number().int().min(0).max(480),
  reason: z.string().trim().min(5, "Reason is mandatory (min 5 characters)").max(1000),
});

export const regularizationFormSchema = z
  .object({
    attendanceDate: z.string().min(1, "Attendance date is required"),
    requestedCheckIn: z.string().optional(),
    requestedCheckOut: z.string().optional(),
    reason: z.string().trim().min(5, "Explain the correction reason").max(1000),
  })
  .refine(
    (d) => Boolean(d.requestedCheckIn?.trim() || d.requestedCheckOut?.trim()),
    {
      message: "Provide at least requested check-in or check-out time",
      path: ["requestedCheckIn"],
    }
  );

export const overtimeFormSchema = z.object({
  attendanceId: z.string().uuid("Select an eligible attendance record"),
  requestedMinutes: z.coerce.number().int().min(15).max(720),
  reason: z.string().trim().min(5, "Justification is required (min 5 chars)").max(1000),
});

export const attendancePolicyFormSchema = z.object({
  timezone: z.string().trim().min(2).max(64),
  defaultGracePeriodMinutes: z.coerce.number().int().min(0).max(120),
  halfDayThresholdMinutes: z.coerce.number().int().min(60).max(480),
  fullDayThresholdMinutes: z.coerce.number().int().min(240).max(720),
  overtimeMinMinutes: z.coerce.number().int().min(0).max(240),
  maxDailyBreakMinutes: z.coerce.number().int().min(0).max(240),
  weeklyOffDays: z.array(z.number().int().min(0).max(6)).max(7),
});

export const holidayFormSchema = z.object({
  name: z.string().trim().min(2, "Holiday name is required").max(150),
  date: z.string().min(1, "Holiday date is required"),
  isOptional: z.boolean().default(false),
  description: z.string().trim().max(500).optional(),
});

// =============================================================================
// PHASE 4: LEAVE MANAGEMENT VALIDATORS
// =============================================================================

export const leaveTypeFormSchema = z.object({
  name: z.string().trim().min(2, "Leave type name is required").max(120),
  code: z
    .string()
    .trim()
    .toUpperCase()
    .min(2, "Leave code is required")
    .max(32)
    .regex(/^[A-Z0-9_-]+$/, "Use uppercase letters, numbers, - or _"),
  description: z.string().trim().max(1000).optional(),
  isPaid: z.boolean(),
  maxAnnualAllocation: z.coerce.number().min(0).max(365),
  monthlyAccrualDays: z.coerce.number().min(0).max(31),
  carryForwardAllowed: z.boolean(),
  maxCarryForwardDays: z.coerce.number().min(0).max(365),
  encashmentAllowed: z.boolean(),
  minNoticeDays: z.coerce.number().int().min(0).max(180),
  maxConsecutiveDays: z.coerce.number().int().min(1).max(365).optional().nullable(),
  halfDayAllowed: z.boolean(),
  negativeBalanceAllowed: z.boolean(),
  requiresDocument: z.boolean(),
});

export const applyLeaveFormSchema = z
  .object({
    leaveTypeId: z.string().uuid("Select a leave type"),
    startDate: z.string().min(1, "Start date is required"),
    endDate: z.string().min(1, "End date is required"),
    isHalfDay: z.boolean(),
    halfDaySession: z.enum(["FIRST_HALF", "SECOND_HALF"]).optional(),
    reason: z.string().trim().min(5, "Reason must be at least 5 characters").max(2000),
    emergencyContact: z.string().trim().max(150).optional(),
  })
  .refine((d) => !d.isHalfDay || Boolean(d.halfDaySession), {
    message: "Select First Half or Second Half for half-day leave",
    path: ["halfDaySession"],
  });

export const manualBalanceAdjustFormSchema = z.object({
  employeeId: z.string().uuid("Select an employee"),
  leaveTypeId: z.string().uuid("Select a leave type"),
  year: z.coerce.number().int().min(2020).max(2100),
  transactionType: z.enum([
    "MANUAL_ADJUSTMENT",
    "ANNUAL_ALLOCATION",
    "MONTHLY_ACCRUAL",
    "CARRY_FORWARD",
    "EXPIRED",
    "ENCASHMENT",
  ]),
  daysDelta: z.coerce.number().refine((v) => v !== 0, "Days adjustment must be non-zero"),
  reason: z.string().trim().min(5, "Reason is mandatory").max(500),
});

// =============================================================================
// PHASE 5: PAYROLL & SALARY VALIDATORS
// =============================================================================

export const salaryComponentFormSchema = z.object({
  name: z.string().trim().min(2, "Component name is required").max(120),
  code: z
    .string()
    .trim()
    .toUpperCase()
    .min(2, "Code is required")
    .max(32)
    .regex(/^[A-Z0-9_-]+$/, "Use uppercase letters, numbers, - or _"),
  category: z.enum(["EARNING", "DEDUCTION", "EMPLOYER_CONTRIBUTION"]),
  calculationType: z.enum([
    "FIXED",
    "PERCENTAGE_OF_BASIC",
    "PERCENTAGE_OF_GROSS",
    "PERCENTAGE_OF_CTC",
  ]),
  defaultValue: z.coerce.number().min(0).max(10_000_000),
  isTaxable: z.boolean(),
  isStatutoryApplicable: z.boolean(),
  description: z.string().trim().max(500).optional(),
});

export const assignSalaryFormSchema = z.object({
  employeeId: z.string().uuid("Select an employee"),
  salaryStructureId: z.string().uuid("Select a salary structure"),
  annualCtc: z.coerce.number().min(0).max(100_000_000),
  effectiveFrom: z.string().min(1, "Effective date is required"),
  remarks: z.string().trim().max(500).optional(),
});

export const reviseSalaryFormSchema = z.object({
  employeeId: z.string().uuid("Select an employee"),
  salaryStructureId: z.string().uuid("Select a salary structure"),
  newAnnualCtc: z.coerce.number().min(0).max(100_000_000),
  effectiveFrom: z.string().min(1, "Effective date is required"),
  reason: z.string().trim().min(3, "Revision reason is required").max(500),
});

export const bonusFormSchema = z.object({
  employeeId: z.string().uuid("Select an employee"),
  title: z.string().trim().min(2, "Bonus title is required").max(150),
  bonusType: z.enum([
    "MONTHLY",
    "QUARTERLY",
    "ANNUAL",
    "PERFORMANCE",
    "FESTIVAL",
    "ONE_TIME",
    "RECURRING_ALLOWANCE",
  ]),
  amount: z.coerce.number().positive("Amount must be greater than 0"),
  payMonth: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Use YYYY-MM format"),
  isRecurring: z.boolean(),
  reason: z.string().trim().max(500).optional(),
});

export const salaryAdvanceFormSchema = z.object({
  amount: z.coerce.number().positive("Amount must be greater than 0"),
  installments: z.coerce.number().int().min(1).max(24),
  startMonth: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Use YYYY-MM format"),
  reason: z.string().trim().min(5, "Reason must be at least 5 characters").max(500),
});

export const employeeLoanFormSchema = z.object({
  loanType: z.string().trim().min(2, "Loan type is required").max(80),
  principalAmount: z.coerce.number().positive("Principal must be positive"),
  interestRateAnnual: z.coerce.number().min(0).max(36),
  tenureMonths: z.coerce.number().int().min(1).max(120),
  startMonth: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Use YYYY-MM format"),
  reason: z.string().trim().min(5, "Reason must be at least 5 characters").max(500),
});

export const taxDeclarationFormSchema = z.object({
  financialYear: z.string().regex(/^\d{4}-(\d{2}|\d{4})$/, "Use YYYY-YY format (e.g. 2026-27)"),
  regime: z.enum(["NEW_REGIME", "OLD_REGIME"]),
  section80C: z.coerce.number().min(0).max(150000),
  section80D: z.coerce.number().min(0).max(100000),
  hraExemption: z.coerce.number().min(0).max(2000000),
  otherExemptions: z.coerce.number().min(0).max(2000000),
  remarks: z.string().trim().max(500).optional(),
});
