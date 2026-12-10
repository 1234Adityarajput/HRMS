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

export const changePasswordSchema = z
  .object({
    email: emailSchema,
    oldPassword: z.string().min(1, "Current password is required").max(128),
    newPassword: passwordPolicySchema,
    confirmPassword: z
      .string()
      .min(1, "Please confirm your new password")
      .max(128),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "New password and confirm password do not match",
    path: ["confirmPassword"],
  })
  .refine((data) => data.oldPassword !== data.newPassword, {
    message: "New password must be different from your current password",
    path: ["newPassword"],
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
