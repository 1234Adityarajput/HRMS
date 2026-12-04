import { z } from "zod";
import { uuidSchema } from "@/validators/common";

export const shiftTypeValues = [
  "GENERAL",
  "MORNING",
  "EVENING",
  "NIGHT",
  "ROTATIONAL",
  "FLEXIBLE",
] as const;

const timeHHmmSchema = z
  .string()
  .trim()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use 24-hour HH:mm format (e.g. 09:00)");

export const shiftListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().max(120).optional(),
  shiftType: z.enum(shiftTypeValues).optional(),
  isActive: z
    .enum(["true", "false"])
    .optional()
    .transform((v) => (v === undefined ? undefined : v === "true")),
  sortBy: z.enum(["createdAt", "name", "code", "startTime"]).default("name"),
  sortOrder: z.enum(["asc", "desc"]).default("asc"),
});

export const createShiftSchema = z.object({
  name: z.string().trim().min(2, "Shift name is required").max(120),
  code: z
    .string()
    .trim()
    .toUpperCase()
    .min(2, "Shift code is required")
    .max(32)
    .regex(/^[A-Z0-9_-]+$/, "Use uppercase letters, numbers, - or _"),
  shiftType: z.enum(shiftTypeValues).default("GENERAL"),
  startTime: timeHHmmSchema,
  endTime: timeHHmmSchema,
  crossesMidnight: z.boolean().default(false),
  breakDurationMinutes: z.coerce.number().int().min(0).max(240).default(60),
  expectedWorkingMinutes: z.coerce.number().int().min(60).max(960).default(480),
  gracePeriodMinutes: z.coerce.number().int().min(0).max(120).default(15),
  lateArrivalThresholdMinutes: z.coerce.number().int().min(0).max(120).default(15),
  earlyDepartureThresholdMinutes: z.coerce.number().int().min(0).max(120).default(15),
  overtimeEligible: z.boolean().default(true),
  weeklyOffDays: z.array(z.coerce.number().int().min(0).max(6)).max(7).default([0, 6]),
  description: z.string().trim().max(1000).optional(),
});

export const updateShiftSchema = createShiftSchema;

export const updateShiftStatusSchema = z.object({
  isActive: z.boolean(),
});

export const assignShiftSchema = z
  .object({
    shiftId: uuidSchema,
    employeeIds: z.array(uuidSchema).optional(),
    departmentId: uuidSchema.optional(),
    effectiveFrom: z
      .string()
      .trim()
      .refine((v) => !Number.isNaN(Date.parse(v)), "Valid effective date is required"),
    notes: z.string().trim().max(500).optional(),
  })
  .refine(
    (d) => (d.employeeIds && d.employeeIds.length > 0) || Boolean(d.departmentId),
    {
      message: "Provide at least one employeeId or a departmentId",
      path: ["employeeIds"],
    }
  );

export const updateShiftAssignmentSchema = z.object({
  shiftId: uuidSchema,
  effectiveFrom: z
    .string()
    .trim()
    .refine((v) => !Number.isNaN(Date.parse(v)), "Valid effective date is required"),
  notes: z.string().trim().max(500).optional(),
});

export type CreateShiftInput = z.infer<typeof createShiftSchema>;
export type UpdateShiftInput = z.infer<typeof updateShiftSchema>;
export type ShiftListQuery = z.infer<typeof shiftListQuerySchema>;
export type AssignShiftInput = z.infer<typeof assignShiftSchema>;
export type UpdateShiftAssignmentInput = z.infer<typeof updateShiftAssignmentSchema>;
