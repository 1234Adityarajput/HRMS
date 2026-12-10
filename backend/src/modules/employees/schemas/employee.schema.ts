import { z } from "zod";
import { emailSchema, passwordPolicySchema, uuidSchema } from "@/validators/common";

export const employmentTypeValues = [
  "FULL_TIME",
  "PART_TIME",
  "CONTRACT",
  "INTERN",
  "CONSULTANT",
] as const;

export const employmentStatusValues = [
  "ACTIVE",
  "PROBATION",
  "ON_LEAVE",
  "NOTICE_PERIOD",
  "TERMINATED",
  "RESIGNED",
] as const;

export const workModeValues = ["ONSITE", "REMOTE", "HYBRID"] as const;

export const genderValues = [
  "MALE",
  "FEMALE",
  "NON_BINARY",
  "PREFER_NOT_TO_SAY",
] as const;

const optionalTrimmed = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .or(z.literal("").transform(() => undefined));

const optionalDateString = z
  .string()
  .trim()
  .optional()
  .or(z.literal("").transform(() => undefined))
  .refine(
    (val) => !val || !Number.isNaN(Date.parse(val)),
    "Invalid date format"
  );

export const employeeListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().max(120).optional(),
  departmentId: uuidSchema.optional(),
  designationId: uuidSchema.optional(),
  managerId: uuidSchema.optional(),
  status: z.enum(employmentStatusValues).optional(),
  isActive: z
    .enum(["true", "false"])
    .optional()
    .transform((v) => (v === undefined ? undefined : v === "true")),
  sortBy: z
    .enum(["createdAt", "firstName", "employeeCode", "joiningDate", "employmentStatus"])
    .default("createdAt"),
  sortOrder: z.enum(["asc", "desc"]).default("desc"),
});

export const createEmployeeSchema = z.object({
  employeeCode: z
    .string()
    .trim()
    .toUpperCase()
    .min(2, "Employee code is required")
    .max(32)
    .regex(/^[A-Z0-9_-]+$/, "Use uppercase letters, numbers, - or _"),
  firstName: z.string().trim().min(1, "First name is required").max(80),
  middleName: optionalTrimmed(80),
  lastName: z.string().trim().min(1, "Last name is required").max(80),
  workEmail: emailSchema,
  personalEmail: emailSchema.optional().or(z.literal("").transform(() => undefined)),
  phone: optionalTrimmed(32),
  workPhone: optionalTrimmed(32),
  dateOfBirth: optionalDateString,
  gender: z.enum(genderValues).optional(),
  addressLine1: optionalTrimmed(255),
  addressLine2: optionalTrimmed(255),
  city: optionalTrimmed(100),
  state: optionalTrimmed(100),
  country: optionalTrimmed(100),
  postalCode: optionalTrimmed(24),
  emergencyContactName: optionalTrimmed(120),
  emergencyContactRelation: optionalTrimmed(60),
  emergencyContactPhone: optionalTrimmed(32),
  branchId: uuidSchema.optional().nullable(),
  departmentId: uuidSchema.optional().nullable(),
  designationId: uuidSchema.optional().nullable(),
  reportingManagerId: uuidSchema.optional().nullable(),
  joiningDate: z
    .string()
    .trim()
    .refine((val) => !Number.isNaN(Date.parse(val)), "Valid joining date is required"),
  confirmationDate: optionalDateString,
  employmentType: z.enum(employmentTypeValues).default("FULL_TIME"),
  employmentStatus: z.enum(employmentStatusValues).default("ACTIVE"),
  workMode: z.enum(workModeValues).default("ONSITE"),
  workLocation: optionalTrimmed(120),
  highestQualification: optionalTrimmed(150),
  experienceYears: z.coerce.number().min(0).max(60).optional().nullable(),
  skills: z.array(z.string().trim().min(1).max(60)).max(30).default([]),
  notes: optionalTrimmed(2000),
  createUserAccount: z.boolean().default(false),
  accountRole: z
    .enum(["SUPER_ADMIN", "ADMIN", "HR", "MANAGER", "EMPLOYEE"])
    .default("EMPLOYEE"),
  accountPassword: passwordPolicySchema.optional(),
});

export const updateEmployeeSchema = createEmployeeSchema
  .omit({ createUserAccount: true, accountPassword: true })
  .partial()
  .extend({
    firstName: z.string().trim().min(1).max(80),
    lastName: z.string().trim().min(1).max(80),
    employeeCode: z
      .string()
      .trim()
      .toUpperCase()
      .min(2)
      .max(32)
      .regex(/^[A-Z0-9_-]+$/),
    workEmail: emailSchema,
    joiningDate: z
      .string()
      .trim()
      .refine((val) => !Number.isNaN(Date.parse(val)), "Valid joining date is required"),
    accountRole: z
      .enum(["SUPER_ADMIN", "ADMIN", "HR", "MANAGER", "EMPLOYEE"])
      .optional(),
  });

export const updateEmployeeStatusSchema = z.object({
  employmentStatus: z.enum(employmentStatusValues),
  isActive: z.boolean(),
  exitDate: optionalDateString,
  reason: optionalTrimmed(500),
});

export const updateSelfProfileSchema = z.object({
  personalEmail: emailSchema.optional().or(z.literal("").transform(() => undefined)),
  phone: optionalTrimmed(32),
  addressLine1: optionalTrimmed(255),
  addressLine2: optionalTrimmed(255),
  city: optionalTrimmed(100),
  state: optionalTrimmed(100),
  country: optionalTrimmed(100),
  postalCode: optionalTrimmed(24),
  emergencyContactName: optionalTrimmed(120),
  emergencyContactRelation: optionalTrimmed(60),
  emergencyContactPhone: optionalTrimmed(32),
  highestQualification: optionalTrimmed(150),
  skills: z.array(z.string().trim().min(1).max(60)).max(30).optional(),
});

export type CreateEmployeeInput = z.infer<typeof createEmployeeSchema>;
export type UpdateEmployeeInput = z.infer<typeof updateEmployeeSchema>;
export type UpdateEmployeeStatusInput = z.infer<typeof updateEmployeeStatusSchema>;
export type UpdateSelfProfileInput = z.infer<typeof updateSelfProfileSchema>;
export type EmployeeListQuery = z.infer<typeof employeeListQuerySchema>;
