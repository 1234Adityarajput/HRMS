import { z } from "zod";

export const timesheetEntrySchema = z.object({
  projectId: z.string().uuid(),
  taskId: z.string().uuid().optional().nullable(),
  workDate: z.string().min(10),
  startTime: z.string().min(1),
  endTime: z.string().min(1),
  breakMinutes: z.number().int().min(0).max(720).default(0),
  isBillable: z.boolean().optional().default(true),
  description: z.string().trim().max(2000).optional().nullable(),
});

export const updateTimesheetEntrySchema = timesheetEntrySchema.partial();

export const submitTimesheetSchema = z.object({
  periodType: z.enum(["DAILY", "WEEKLY"]).default("WEEKLY"),
  periodStart: z.string().min(10),
  periodEnd: z.string().min(10),
  entryIds: z.array(z.string().uuid()).optional(),
});

export const reviewTimesheetSchema = z.object({
  action: z.enum(["APPROVED", "REJECTED", "CORRECTION_REQUESTED"]),
  comment: z.string().trim().max(2000).optional().nullable(),
});

export const startTimerSchema = z.object({
  projectId: z.string().uuid(),
  taskId: z.string().uuid().optional().nullable(),
  description: z.string().trim().max(2000).optional().nullable(),
});

export const timesheetPolicySchema = z.object({
  dailyMaxHours: z.number().positive().max(24),
  weeklyTargetHours: z.number().positive().max(168),
  weeklyMaxHours: z.number().positive().max(168),
  overtimeThresholdDaily: z.number().positive().max(24),
  allowFutureEntries: z.boolean(),
  requireTaskSelection: z.boolean(),
  allowHolidayLogging: z.boolean(),
});
