import { z } from "zod";
import { uuidSchema } from "@/validators/common";

export const updateCompanyProfileSchema = z.object({
  name: z.string().trim().min(2).max(150),
  legalName: z.string().trim().max(200).optional().nullable(),
  email: z.string().trim().email().max(150).optional().nullable().or(z.literal("")),
  phone: z.string().trim().max(32).optional().nullable(),
  website: z.string().trim().max(255).optional().nullable(),
  taxId: z.string().trim().max(64).optional().nullable(),
  registrationNo: z.string().trim().max(64).optional().nullable(),
  timezone: z.string().trim().min(2).max(64).default("UTC"),
  currency: z.string().trim().min(2).max(8).default("INR"),
  addressLine1: z.string().trim().max(255).optional().nullable(),
  addressLine2: z.string().trim().max(255).optional().nullable(),
  city: z.string().trim().max(100).optional().nullable(),
  state: z.string().trim().max(100).optional().nullable(),
  country: z.string().trim().max(100).optional().nullable(),
  postalCode: z.string().trim().max(24).optional().nullable(),
  requireTransferApproval: z.boolean().default(false),
  allowMultiTeamMembership: z.boolean().default(false),
});

export const branchListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(50),
  search: z.string().trim().max(120).optional(),
  isActive: z
    .enum(["true", "false"])
    .optional()
    .transform((v) => (v === undefined ? undefined : v === "true")),
  sortBy: z.enum(["createdAt", "name", "code", "city"]).default("name"),
  sortOrder: z.enum(["asc", "desc"]).default("asc"),
});

export const upsertBranchSchema = z.object({
  name: z.string().trim().min(2, "Branch name is required").max(150),
  code: z
    .string()
    .trim()
    .toUpperCase()
    .min(2, "Branch code is required")
    .max(32)
    .regex(/^[A-Z0-9_-]+$/, "Use uppercase letters, numbers, - or _"),
  email: z.string().trim().email().max(150).optional().nullable().or(z.literal("")),
  phone: z.string().trim().max(32).optional().nullable(),
  addressLine1: z.string().trim().max(255).optional().nullable(),
  addressLine2: z.string().trim().max(255).optional().nullable(),
  city: z.string().trim().max(100).optional().nullable(),
  state: z.string().trim().max(100).optional().nullable(),
  country: z.string().trim().max(100).optional().nullable(),
  postalCode: z.string().trim().max(24).optional().nullable(),
  timezone: z.string().trim().max(64).optional().nullable(),
  managerEmployeeId: uuidSchema.optional().nullable(),
  isHeadquarters: z.boolean().default(false),
});

export const updateBranchStatusSchema = z.object({
  isActive: z.boolean(),
});

export const upsertCostCenterSchema = z.object({
  name: z.string().trim().min(2, "Cost center name is required").max(120),
  code: z
    .string()
    .trim()
    .toUpperCase()
    .min(2, "Cost center code is required")
    .max(32)
    .regex(/^[A-Z0-9_-]+$/, "Use uppercase letters, numbers, - or _"),
  description: z.string().trim().max(500).optional().nullable(),
  annualBudget: z.coerce.number().min(0).max(1_000_000_000).optional().nullable(),
  isActive: z.boolean().default(true),
});

export const teamListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(50),
  search: z.string().trim().max(120).optional(),
  departmentId: uuidSchema.optional(),
  branchId: uuidSchema.optional(),
  isActive: z
    .enum(["true", "false"])
    .optional()
    .transform((v) => (v === undefined ? undefined : v === "true")),
  sortBy: z.enum(["createdAt", "name", "code"]).default("name"),
  sortOrder: z.enum(["asc", "desc"]).default("asc"),
});

export const upsertTeamSchema = z.object({
  name: z.string().trim().min(2, "Team name is required").max(120),
  code: z
    .string()
    .trim()
    .toUpperCase()
    .min(2, "Team code is required")
    .max(32)
    .regex(/^[A-Z0-9_-]+$/, "Use uppercase letters, numbers, - or _"),
  departmentId: uuidSchema,
  branchId: uuidSchema.optional().nullable(),
  leaderEmployeeId: uuidSchema.optional().nullable(),
  description: z.string().trim().max(1000).optional().nullable(),
});

export const updateTeamStatusSchema = z.object({
  isActive: z.boolean(),
});

export const teamMemberActionSchema = z.object({
  employeeId: uuidSchema,
  roleInTeam: z.string().trim().min(2).max(48).default("MEMBER"),
});

export const createTransferSchema = z.object({
  employeeId: uuidSchema,
  toBranchId: uuidSchema.optional().nullable(),
  toDepartmentId: uuidSchema.optional().nullable(),
  toTeamId: uuidSchema.optional().nullable(),
  toDesignationId: uuidSchema.optional().nullable(),
  toManagerId: uuidSchema.optional().nullable(),
  effectiveDate: z
    .string()
    .trim()
    .refine((v) => !Number.isNaN(Date.parse(v)), "Valid effective date is required"),
  reason: z.string().trim().min(3, "Transfer reason is required").max(1000),
});

export const reviewTransferSchema = z.object({
  decision: z.enum(["approve", "reject"]),
  comment: z.string().trim().max(1000).optional(),
});

export const transferListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
  employeeId: uuidSchema.optional(),
  departmentId: uuidSchema.optional(),
  branchId: uuidSchema.optional(),
  status: z.enum(["PENDING", "APPROVED", "REJECTED", "APPLIED", "CANCELLED"]).optional(),
});

export const orgChartQuerySchema = z.object({
  branchId: uuidSchema.optional(),
  departmentId: uuidSchema.optional(),
  search: z.string().trim().max(120).optional(),
});

export const orgReportQuerySchema = z.object({
  reportType: z
    .enum([
      "branch_distribution",
      "department_distribution",
      "team_distribution",
      "transfer_history",
      "reporting_hierarchy",
    ])
    .default("department_distribution"),
  branchId: uuidSchema.optional(),
  departmentId: uuidSchema.optional(),
  format: z.enum(["json", "xlsx", "pdf", "csv"]).default("json"),
});
