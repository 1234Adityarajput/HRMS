import { z } from "zod";

export const createDocumentCategorySchema = z.object({
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().max(2000).optional().nullable(),
  hasExpiry: z.boolean().default(false),
});

export const uploadEmployeeDocumentSchema = z.object({
  categoryId: z.string().uuid().optional(),
  categoryName: z.string().trim().min(2).max(120).optional(),
  title: z.string().trim().min(2).max(200),
  referenceNumber: z.string().trim().max(100).optional().nullable(),
  fileName: z.string().trim().min(1).max(255),
  fileUrl: z.string().trim().min(1).max(15_000_000),
  issueDate: z.string().optional().nullable(),
  expiryDate: z.string().optional().nullable(),
});

export const verifyDocumentSchema = z.object({
  status: z.enum(["VERIFIED", "REJECTED"]),
  rejectionReason: z.string().trim().max(2000).optional().nullable(),
});

export const createCompanyDocumentSchema = z.object({
  title: z.string().trim().min(2).max(200),
  category: z.string().trim().min(2).max(100),
  description: z.string().trim().max(3000).optional().nullable(),
  fileName: z.string().trim().min(1).max(255),
  fileUrl: z.string().trim().min(1).max(15_000_000),
  requiresAck: z.boolean().default(false),
});

export const issueCertificateSchema = z.object({
  employeeId: z.string().uuid(),
  certificateType: z.string().trim().min(2).max(100),
  issueDate: z.string().min(10),
  remarks: z.string().trim().max(2000).optional().nullable(),
});
