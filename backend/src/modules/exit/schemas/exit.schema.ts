import { z } from "zod";

export const submitResignationSchema = z.object({
  resignationDate: z.string().min(10),
  proposedLastDay: z.string().min(10),
  noticePeriodDays: z.number().int().min(0).max(180).default(30),
  reason: z.string().trim().min(2).max(200),
  comments: z.string().trim().max(3000).optional().nullable(),
});

export const reviewResignationSchema = z.object({
  action: z.enum(["MANAGER_APPROVED", "HR_APPROVED", "REJECTED"]),
  rejectionReason: z.string().trim().max(2000).optional().nullable(),
  approvedLastDay: z.string().optional().nullable(),
});

export const withdrawResignationSchema = z.object({
  withdrawalReason: z.string().trim().min(3).max(2000),
});

export const updateClearanceTaskSchema = z.object({
  status: z.enum(["PENDING", "IN_PROGRESS", "COMPLETED", "WAIVED"]),
  remarks: z.string().trim().max(2000).optional().nullable(),
});

export const createSettlementSchema = z.object({
  totalEarnings: z.number().nonnegative(),
  totalDeduct: z.number().nonnegative(),
  paymentRef: z.string().trim().max(120).optional().nullable(),
  markPaid: z.boolean().default(false),
});
