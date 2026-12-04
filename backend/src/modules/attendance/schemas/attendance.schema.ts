import { z } from "zod";
import { uuidSchema } from "@/validators/common";

export const attendanceStatusValues = [
  "PRESENT",
  "ABSENT",
  "HALF_DAY",
  "LATE",
  "ON_LEAVE",
  "WEEKLY_OFF",
  "HOLIDAY",
] as const;

export const regularizationStatusValues = [
  "PENDING",
  "APPROVED",
  "REJECTED",
  "CANCELLED",
] as const;

export const overtimeStatusValues = [
  "PENDING",
  "APPROVED",
  "REJECTED",
  "CANCELLED",
] as const;

export const attendanceActionNoteSchema = z.object({
  notes: z.string().trim().max(500).optional(),
});

export const attendanceHistoryQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  employeeId: uuidSchema.optional(),
  departmentId: uuidSchema.optional(),
  status: z.enum(attendanceStatusValues).optional(),
  startDate: z.string().trim().optional(),
  endDate: z.string().trim().optional(),
  month: z.string().trim().regex(/^\d{4}-\d{2}$/).optional(),
  search: z.string().trim().max(120).optional(),
  sortBy: z
    .enum(["attendanceDate", "totalWorkingMinutes", "status", "lateByMinutes"])
    .default("attendanceDate"),
  sortOrder: z.enum(["asc", "desc"]).default("desc"),
});

export const attendanceSummaryQuerySchema = z.object({
  employeeId: uuidSchema.optional(),
  month: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}$/)
    .optional(),
});

export const manualAttendanceSchema = z.object({
  employeeId: uuidSchema,
  attendanceDate: z
    .string()
    .trim()
    .refine((v) => !Number.isNaN(Date.parse(v)), "Valid date is required"),
  shiftId: uuidSchema.optional().nullable(),
  checkInTime: z.string().trim().optional().nullable(),
  checkOutTime: z.string().trim().optional().nullable(),
  status: z.enum(attendanceStatusValues),
  totalBreakMinutes: z.coerce.number().int().min(0).max(480).default(0),
  reason: z.string().trim().min(5, "Reason is mandatory for manual/admin changes").max(1000),
});

export const createRegularizationSchema = z
  .object({
    attendanceDate: z
      .string()
      .trim()
      .refine((v) => !Number.isNaN(Date.parse(v)), "Valid attendance date is required"),
    requestedCheckIn: z.string().trim().optional().nullable(),
    requestedCheckOut: z.string().trim().optional().nullable(),
    reason: z.string().trim().min(5, "Please explain the correction reason").max(1000),
  })
  .refine(
    (d) => Boolean(d.requestedCheckIn || d.requestedCheckOut),
    {
      message: "Provide at least requested check-in or check-out time",
      path: ["requestedCheckIn"],
    }
  );

export const reviewRequestSchema = z.object({
  comment: z.string().trim().max(500).optional(),
});

export const createOvertimeRequestSchema = z.object({
  attendanceId: uuidSchema,
  requestedMinutes: z.coerce.number().int().min(15).max(720),
  reason: z.string().trim().min(5, "Provide justification for overtime").max(1000),
});

export const approveOvertimeSchema = z.object({
  approvedMinutes: z.coerce.number().int().min(1).max(720).optional(),
  comment: z.string().trim().max(500).optional(),
});

export const updateAttendancePolicySchema = z.object({
  timezone: z.string().trim().min(2).max(64),
  defaultGracePeriodMinutes: z.coerce.number().int().min(0).max(120),
  halfDayThresholdMinutes: z.coerce.number().int().min(60).max(480),
  fullDayThresholdMinutes: z.coerce.number().int().min(240).max(720),
  overtimeMinMinutes: z.coerce.number().int().min(0).max(240),
  maxDailyBreakMinutes: z.coerce.number().int().min(0).max(240),
  weeklyOffDays: z.array(z.coerce.number().int().min(0).max(6)).max(7),
});

export const createHolidaySchema = z.object({
  name: z.string().trim().min(2).max(150),
  date: z
    .string()
    .trim()
    .refine((v) => !Number.isNaN(Date.parse(v)), "Valid holiday date is required"),
  isOptional: z.boolean().default(false),
  description: z.string().trim().max(500).optional(),
});

export const attendanceReportQuerySchema = z.object({
  reportType: z
    .enum([
      "daily",
      "monthly",
      "employee",
      "department",
      "late",
      "early_departure",
      "overtime",
      "regularization",
    ])
    .default("daily"),
  startDate: z.string().trim().optional(),
  endDate: z.string().trim().optional(),
  month: z.string().trim().regex(/^\d{4}-\d{2}$/).optional(),
  departmentId: uuidSchema.optional(),
  employeeId: uuidSchema.optional(),
  format: z.enum(["json", "xlsx", "pdf", "csv"]).default("json"),
});
