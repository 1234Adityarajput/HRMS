import { z } from "zod";

export const createAssetCategorySchema = z.object({
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().max(2000).optional().nullable(),
});

export const createAssetSchema = z.object({
  categoryId: z.string().uuid(),
  name: z.string().trim().min(2).max(180),
  serialNumber: z.string().trim().max(120).optional().nullable(),
  manufacturer: z.string().trim().max(120).optional().nullable(),
  model: z.string().trim().max(120).optional().nullable(),
  purchaseDate: z.string().optional().nullable(),
  purchasePrice: z.number().nonnegative().optional().nullable(),
  warrantyEnd: z.string().optional().nullable(),
});

export const allocateAssetSchema = z.object({
  assetId: z.string().uuid(),
  employeeId: z.string().uuid(),
  conditionOut: z.string().trim().max(40).default("GOOD"),
  notes: z.string().trim().max(2000).optional().nullable(),
});

export const createAssetRequestSchema = z.object({
  assetType: z.string().trim().min(2).max(120),
  justification: z.string().trim().min(3).max(3000),
});

export const reviewAssetRequestSchema = z.object({
  status: z.enum(["APPROVED", "REJECTED", "FULFILLED"]),
  reviewComment: z.string().trim().max(2000).optional().nullable(),
});

export const createMaintenanceSchema = z.object({
  assetId: z.string().uuid(),
  issue: z.string().trim().min(3).max(3000),
  cost: z.number().nonnegative().optional().nullable(),
  vendor: z.string().trim().max(150).optional().nullable(),
});

export const createLicenseSchema = z.object({
  softwareName: z.string().trim().min(2).max(180),
  vendor: z.string().trim().max(150).optional().nullable(),
  totalSeats: z.number().int().min(1).max(100000).default(1),
  expiryDate: z.string().optional().nullable(),
});
