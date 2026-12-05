import { z } from "zod";

export const createAnnouncementCategorySchema = z.object({
  name: z.string().trim().min(2).max(100),
  description: z.string().trim().max(2000).optional().nullable(),
});

export const createAnnouncementSchema = z.object({
  categoryId: z.string().uuid().optional().nullable(),
  title: z.string().trim().min(2).max(200),
  content: z.string().trim().min(2).max(10000),
  priority: z.enum(["LOW", "NORMAL", "HIGH", "URGENT"]).default("NORMAL"),
  status: z.enum(["DRAFT", "SCHEDULED", "PUBLISHED"]).default("PUBLISHED"),
  targetRole: z.string().trim().max(30).optional().nullable(),
  targetDeptId: z.string().uuid().optional().nullable(),
  requiresAck: z.boolean().default(false),
  publishAt: z.string().optional().nullable(),
  expiresAt: z.string().optional().nullable(),
});

export const notificationPreferenceSchema = z.object({
  announcementsEnabled: z.boolean(),
  leaveEnabled: z.boolean(),
  attendanceEnabled: z.boolean(),
  payrollEnabled: z.boolean(),
  expenseEnabled: z.boolean(),
  documentEnabled: z.boolean(),
  projectTaskEnabled: z.boolean(),
  performanceEnabled: z.boolean(),
});
