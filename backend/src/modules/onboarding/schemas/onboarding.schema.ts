import { z } from "zod";

export const createWorkflowSchema = z.object({
  name: z.string().trim().min(2).max(180),
  description: z.string().trim().max(3000).optional().nullable(),
});

export const initiateOnboardingSchema = z.object({
  employeeId: z.string().uuid(),
  workflowId: z.string().uuid().optional().nullable(),
  startDate: z.string().min(10),
  targetCompletionDate: z.string().optional().nullable(),
});

export const submitPersonalInfoSchema = z.object({
  legalName: z.string().trim().min(2).max(180),
  personalEmail: z.string().trim().email().optional().nullable(),
  contactNumber: z.string().trim().min(5).max(32),
  currentAddress: z.string().trim().min(5).max(500),
  emergencyContact: z.string().trim().min(5).max(200),
});

export const uploadDocSchema = z.object({
  fileName: z.string().trim().min(1).max(255),
  fileUrl: z.string().trim().min(1).max(2000),
});

export const verifyDocSchema = z.object({
  status: z.enum(["VERIFIED", "REJECTED", "RESUBMISSION_REQUIRED"]),
  rejectionReason: z.string().trim().max(2000).optional().nullable(),
});

export const createInductionSchema = z.object({
  title: z.string().trim().min(2).max(200),
  category: z.string().trim().min(2).max(80),
  scheduledAt: z.string().min(1),
  meetingLink: z.string().trim().max(500).optional().nullable(),
  description: z.string().trim().max(3000).optional().nullable(),
});

export const createAssetRequestSchema = z.object({
  onboardingId: z.string().uuid(),
  assetType: z.string().trim().min(2).max(100),
  notes: z.string().trim().max(2000).optional().nullable(),
});
