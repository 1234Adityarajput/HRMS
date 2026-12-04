import { z } from "zod";
import { uuidSchema } from "@/validators/common";

export const reportingTypeValues = ["PRIMARY", "DOTTED_LINE", "PROJECT"] as const;

export const assignManagerSchema = z.object({
  employeeId: uuidSchema,
  managerId: uuidSchema,
  reportingType: z.enum(reportingTypeValues).default("PRIMARY"),
  effectiveFrom: z
    .string()
    .trim()
    .optional()
    .refine(
      (val) => !val || !Number.isNaN(Date.parse(val)),
      "Invalid effective date"
    ),
});

export const updateManagerAssignmentSchema = z.object({
  managerId: uuidSchema,
  reportingType: z.enum(reportingTypeValues).default("PRIMARY"),
  isActive: z.boolean().default(true),
  effectiveTo: z
    .string()
    .trim()
    .optional()
    .nullable()
    .refine(
      (val) => !val || !Number.isNaN(Date.parse(val)),
      "Invalid end date"
    ),
});

export type AssignManagerInput = z.infer<typeof assignManagerSchema>;
export type UpdateManagerAssignmentInput = z.infer<
  typeof updateManagerAssignmentSchema
>;
