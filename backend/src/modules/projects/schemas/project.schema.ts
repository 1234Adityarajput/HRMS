import { z } from "zod";

export const projectStatusEnum = z.enum([
  "PLANNING",
  "NOT_STARTED",
  "IN_PROGRESS",
  "ON_HOLD",
  "COMPLETED",
  "CANCELLED",
]);

export const projectPriorityEnum = z.enum([
  "LOW",
  "MEDIUM",
  "HIGH",
  "CRITICAL",
]);

export const taskStatusEnum = z.enum([
  "BACKLOG",
  "TO_DO",
  "IN_PROGRESS",
  "IN_REVIEW",
  "BLOCKED",
  "COMPLETED",
  "CANCELLED",
]);

export const taskPriorityEnum = z.enum([
  "LOW",
  "MEDIUM",
  "HIGH",
  "CRITICAL",
]);

export const createProjectSchema = z.object({
  code: z.string().trim().min(2).max(32),
  name: z.string().trim().min(2).max(180),
  description: z.string().trim().max(5000).optional().nullable(),
  objectives: z.string().trim().max(5000).optional().nullable(),
  deliverables: z.string().trim().max(5000).optional().nullable(),
  departmentId: z.string().uuid().optional().nullable(),
  managerId: z.string().uuid().optional().nullable(),
  status: projectStatusEnum.optional().default("PLANNING"),
  priority: projectPriorityEnum.optional().default("MEDIUM"),
  startDate: z.string().optional().nullable(),
  endDate: z.string().optional().nullable(),
  budget: z.number().nonnegative().optional().nullable(),
});

export const updateProjectSchema = createProjectSchema.partial().extend({
  isActive: z.boolean().optional(),
  isArchived: z.boolean().optional(),
});

export const assignProjectMemberSchema = z.object({
  employeeId: z.string().uuid(),
  role: z.string().trim().min(2).max(100),
  allocationPercentage: z.number().int().min(1).max(100).default(100),
  startDate: z.string().min(1),
  endDate: z.string().optional().nullable(),
});

export const createTaskSchema = z.object({
  projectId: z.string().uuid(),
  parentTaskId: z.string().uuid().optional().nullable(),
  title: z.string().trim().min(2).max(255),
  description: z.string().trim().max(8000).optional().nullable(),
  category: z.string().trim().max(80).optional().nullable(),
  status: taskStatusEnum.optional().default("TO_DO"),
  priority: taskPriorityEnum.optional().default("MEDIUM"),
  startDate: z.string().optional().nullable(),
  dueDate: z.string().optional().nullable(),
  estimatedHours: z.number().nonnegative().max(10000).optional().nullable(),
  actualHours: z.number().nonnegative().max(10000).optional(),
  assigneeIds: z.array(z.string().uuid()).optional().default([]),
  labelNames: z.array(z.string().trim().min(1).max(50)).optional().default([]),
});

export const updateTaskSchema = z.object({
  title: z.string().trim().min(2).max(255).optional(),
  description: z.string().trim().max(8000).optional().nullable(),
  category: z.string().trim().max(80).optional().nullable(),
  status: taskStatusEnum.optional(),
  priority: taskPriorityEnum.optional(),
  startDate: z.string().optional().nullable(),
  dueDate: z.string().optional().nullable(),
  estimatedHours: z.number().nonnegative().max(10000).optional().nullable(),
  actualHours: z.number().nonnegative().max(10000).optional(),
  assigneeIds: z.array(z.string().uuid()).optional(),
  labelNames: z.array(z.string().trim().min(1).max(50)).optional(),
});

export const addTaskDependencySchema = z.object({
  dependsOnTaskId: z.string().uuid(),
  type: z.enum(["BLOCKS", "BLOCKED_BY"]).optional().default("BLOCKED_BY"),
});

export const createTaskCommentSchema = z.object({
  content: z.string().trim().min(1).max(4000),
  parentCommentId: z.string().uuid().optional().nullable(),
});

export const updateTaskCommentSchema = z.object({
  content: z.string().trim().min(1).max(4000),
});

export const createTaskAttachmentSchema = z.object({
  fileName: z.string().trim().min(1).max(255),
  fileUrl: z.string().trim().min(1).max(2000),
  mimeType: z.string().trim().max(120).optional().nullable(),
  fileSize: z.number().int().nonnegative().optional().nullable(),
});
