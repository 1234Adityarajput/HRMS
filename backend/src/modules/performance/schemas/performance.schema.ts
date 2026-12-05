import { z } from "zod";

export const createCycleSchema = z.object({
  name: z.string().trim().min(2).max(180),
  description: z.string().trim().max(3000).optional().nullable(),
  frequency: z
    .enum(["MONTHLY", "QUARTERLY", "HALF_YEARLY", "ANNUALLY", "CUSTOM"])
    .default("QUARTERLY"),
  startDate: z.string().min(10),
  endDate: z.string().min(10),
  selfReviewDeadline: z.string().optional().nullable(),
  managerDeadline: z.string().optional().nullable(),
  goalWeight: z.number().int().min(0).max(100).default(40),
  kpiWeight: z.number().int().min(0).max(100).default(40),
  competencyWeight: z.number().int().min(0).max(100).default(20),
  requireHrApproval: z.boolean().default(false),
});

export const updateCycleStatusSchema = z.object({
  status: z.enum(["DRAFT", "ACTIVE", "PAUSED", "COMPLETED", "ARCHIVED"]),
});

export const createGoalSchema = z.object({
  cycleId: z.string().uuid().optional().nullable(),
  employeeId: z.string().uuid().optional(),
  title: z.string().trim().min(2).max(200),
  description: z.string().trim().max(3000).optional().nullable(),
  successCriteria: z.string().trim().max(2000).optional().nullable(),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "CRITICAL"]).default("MEDIUM"),
  targetValue: z.number().nonnegative().optional().nullable(),
  startDate: z.string().optional().nullable(),
  deadline: z.string().optional().nullable(),
});

export const updateGoalSchema = z.object({
  progressPercent: z.number().int().min(0).max(100).optional(),
  currentValue: z.number().nonnegative().optional(),
  status: z
    .enum(["NOT_STARTED", "IN_PROGRESS", "COMPLETED", "DELAYED", "CANCELLED"])
    .optional(),
});

export const createKpiSchema = z.object({
  name: z.string().trim().min(2).max(180),
  category: z.string().trim().min(2).max(80),
  description: z.string().trim().max(2000).optional().nullable(),
  unit: z.string().trim().min(1).max(30).default("%"),
  targetValue: z.number().positive(),
  weightage: z.number().int().min(1).max(100).default(20),
});

export const assignKpiSchema = z.object({
  kpiId: z.string().uuid(),
  employeeId: z.string().uuid(),
  targetValue: z.number().positive().optional(),
});

export const updateEmployeeKpiSchema = z.object({
  actualValue: z.number().nonnegative(),
  notes: z.string().trim().max(2000).optional().nullable(),
});

export const selfAssessmentSchema = z.object({
  selfRating: z.number().min(1).max(5),
  selfAchievements: z.string().trim().min(1).max(5000),
  selfChallenges: z.string().trim().max(5000).optional().nullable(),
  selfImprovementAreas: z.string().trim().max(5000).optional().nullable(),
  submit: z.boolean().default(true),
});

export const managerReviewSchema = z.object({
  managerRating: z.number().min(1).max(5),
  managerStrengths: z.string().trim().min(1).max(5000),
  managerImprovements: z.string().trim().max(5000).optional().nullable(),
  managerFeedback: z.string().trim().min(1).max(5000),
  action: z.enum(["SUBMIT", "RETURN"]).default("SUBMIT"),
  returnReason: z.string().trim().max(2000).optional().nullable(),
});

export const feedbackRequestSchema = z.object({
  subjectId: z.string().uuid(),
  title: z.string().trim().min(2).max(200),
  isAnonymous: z.boolean().default(true),
  deadline: z.string().optional().nullable(),
});

export const feedbackResponseSchema = z.object({
  rating: z.number().int().min(1).max(5),
  strengths: z.string().trim().min(1).max(4000),
  improvements: z.string().trim().min(1).max(4000),
});

export const createPipSchema = z.object({
  employeeId: z.string().uuid(),
  supervisorId: z.string().uuid().optional().nullable(),
  title: z.string().trim().min(2).max(200),
  concerns: z.string().trim().min(2).max(5000),
  objectives: z.string().trim().min(2).max(5000),
  startDate: z.string().min(10),
  endDate: z.string().min(10),
});

export const updatePipSchema = z.object({
  status: z.enum(["ACTIVE", "EXTENDED", "SUCCESSFUL", "CLOSED"]),
});

export const developmentRecSchema = z.object({
  employeeId: z.string().uuid(),
  skillGap: z.string().trim().min(2).max(200),
  training: z.string().trim().min(2).max(200),
  notes: z.string().trim().max(2000).optional().nullable(),
});
