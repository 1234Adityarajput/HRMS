import { z } from "zod";
import { uuidSchema } from "@/validators/common";

export const designationListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().max(120).optional(),
  departmentId: uuidSchema.optional(),
  isActive: z
    .enum(["true", "false"])
    .optional()
    .transform((v) => (v === undefined ? undefined : v === "true")),
  sortBy: z.enum(["createdAt", "title", "code", "level"]).default("level"),
  sortOrder: z.enum(["asc", "desc"]).default("asc"),
});

export const createDesignationSchema = z.object({
  title: z.string().trim().min(2, "Designation title is required").max(120),
  code: z
    .string()
    .trim()
    .toUpperCase()
    .min(2, "Designation code is required")
    .max(32)
    .regex(/^[A-Z0-9_-]+$/, "Use uppercase letters, numbers, - or _"),
  departmentId: uuidSchema.optional().nullable(),
  reportingDesignationId: uuidSchema.optional().nullable(),
  employmentCategory: z
    .enum(["FULL_TIME", "PART_TIME", "CONTRACT", "INTERN", "CONSULTANT"])
    .optional()
    .nullable(),
  level: z.coerce.number().int().min(1).max(20).default(1),
  description: z.string().trim().max(1000).optional(),
});

export const updateDesignationSchema = createDesignationSchema;

export const updateDesignationStatusSchema = z.object({
  isActive: z.boolean(),
});

export type CreateDesignationInput = z.infer<typeof createDesignationSchema>;
export type UpdateDesignationInput = z.infer<typeof updateDesignationSchema>;
export type DesignationListQuery = z.infer<typeof designationListQuerySchema>;
