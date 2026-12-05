import { z } from "zod";
import { uuidSchema } from "@/validators/common";

export const departmentListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().max(120).optional(),
  isActive: z
    .enum(["true", "false"])
    .optional()
    .transform((v) => (v === undefined ? undefined : v === "true")),
  branchId: uuidSchema.optional(),
  sortBy: z.enum(["createdAt", "name", "code"]).default("name"),
  sortOrder: z.enum(["asc", "desc"]).default("asc"),
});

export const createDepartmentSchema = z.object({
  name: z.string().trim().min(2, "Department name is required").max(120),
  code: z
    .string()
    .trim()
    .toUpperCase()
    .min(2, "Department code is required")
    .max(32)
    .regex(/^[A-Z0-9_-]+$/, "Use uppercase letters, numbers, - or _"),
  description: z.string().trim().max(1000).optional(),
  branchId: uuidSchema.optional().nullable(),
  parentDepartmentId: uuidSchema.optional().nullable(),
  headEmployeeId: uuidSchema.optional().nullable(),
  costCenterId: uuidSchema.optional().nullable(),
  annualBudget: z.coerce.number().min(0).max(1_000_000_000).optional().nullable(),
});

export const updateDepartmentSchema = createDepartmentSchema;

export const updateDepartmentStatusSchema = z.object({
  isActive: z.boolean(),
});

export type CreateDepartmentInput = z.infer<typeof createDepartmentSchema>;
export type UpdateDepartmentInput = z.infer<typeof updateDepartmentSchema>;
export type DepartmentListQuery = z.infer<typeof departmentListQuerySchema>;
