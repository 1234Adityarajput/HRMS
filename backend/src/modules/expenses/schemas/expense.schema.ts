import { z } from "zod";

export const createExpenseCategorySchema = z.object({
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().max(2000).optional().nullable(),
  maxLimit: z.number().nonnegative().optional().nullable(),
  receiptRequired: z.boolean().default(true),
  isReimbursable: z.boolean().default(true),
});

export const createExpenseClaimSchema = z.object({
  title: z.string().trim().min(2).max(200),
  submit: z.boolean().default(false),
  items: z
    .array(
      z.object({
        categoryId: z.string().uuid(),
        expenseDate: z.string().min(10),
        amount: z.number().positive().max(10000000),
        vendor: z.string().trim().max(150).optional().nullable(),
        receiptNo: z.string().trim().max(80).optional().nullable(),
        receiptUrl: z.string().trim().max(2000).optional().nullable(),
        description: z.string().trim().max(2000).optional().nullable(),
      })
    )
    .min(1),
});

export const reviewExpenseClaimSchema = z.object({
  action: z.enum(["APPROVED", "REJECTED", "RETURNED_FOR_CORRECTION"]),
  comment: z.string().trim().max(2000).optional().nullable(),
});

export const reimburseClaimSchema = z.object({
  amount: z.number().positive(),
  paymentDate: z.string().min(10),
  method: z
    .enum(["BANK_TRANSFER", "UPI", "CASH", "OTHER"])
    .default("BANK_TRANSFER"),
  referenceNo: z.string().trim().max(120).optional().nullable(),
  remarks: z.string().trim().max(2000).optional().nullable(),
});

export const createAdvanceSchema = z.object({
  amount: z.number().positive().max(10000000),
  purpose: z.string().trim().min(3).max(3000),
});
