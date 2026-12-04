import { z } from "zod";
import { emailSchema, passwordPolicySchema } from "@/validators/common";

export const loginCredentialsSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Password is required").max(128),
  rememberMe: z
    .union([z.boolean(), z.literal("true"), z.literal("false")])
    .optional()
    .transform((v) => v === true || v === "true"),
});

export const forgotPasswordSchema = z.object({
  email: emailSchema,
});

export const resetPasswordSchema = z.object({
  token: z.string().min(32, "Invalid reset token").max(256),
  newPassword: passwordPolicySchema,
});

export const bootstrapAdminSchema = z.object({
  setupToken: z.string().min(8, "Setup token is required"),
  companyName: z.string().trim().min(2).max(150),
  companyCode: z
    .string()
    .trim()
    .toUpperCase()
    .min(2)
    .max(24)
    .regex(/^[A-Z0-9_-]+$/, "Use uppercase letters, numbers, - or _"),
  adminName: z.string().trim().min(2).max(150),
  adminEmail: emailSchema,
  adminPassword: passwordPolicySchema,
});

export type BootstrapAdminInput = z.infer<typeof bootstrapAdminSchema>;
