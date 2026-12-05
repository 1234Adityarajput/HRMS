import { z } from "zod";

export const createRequisitionSchema = z.object({
  title: z.string().trim().min(2).max(180),
  departmentId: z.string().uuid().optional().nullable(),
  designationId: z.string().uuid().optional().nullable(),
  vacancies: z.number().int().min(1).max(100).default(1),
  justification: z.string().trim().min(5).max(4000),
  requiredSkills: z.string().trim().max(2000).optional().nullable(),
  proposedBudget: z.number().nonnegative().optional().nullable(),
});

export const reviewRequisitionSchema = z.object({
  action: z.enum(["APPROVED", "REJECTED"]),
  rejectionReason: z.string().trim().max(2000).optional().nullable(),
});

export const createJobOpeningSchema = z.object({
  requisitionId: z.string().uuid().optional().nullable(),
  departmentId: z.string().uuid().optional().nullable(),
  branchId: z.string().uuid().optional().nullable(),
  designationId: z.string().uuid().optional().nullable(),
  hiringManagerId: z.string().uuid().optional().nullable(),
  title: z.string().trim().min(2).max(180),
  description: z.string().trim().max(8000).optional().nullable(),
  responsibilities: z.string().trim().max(5000).optional().nullable(),
  qualifications: z.string().trim().max(5000).optional().nullable(),
  requiredSkills: z.string().trim().max(3000).optional().nullable(),
  employmentType: z
    .enum(["FULL_TIME", "PART_TIME", "CONTRACT", "INTERN", "CONSULTANT"])
    .default("FULL_TIME"),
  vacancies: z.number().int().min(1).max(100).default(1),
  minExperience: z.number().int().min(0).max(50).default(0),
  salaryMin: z.number().nonnegative().optional().nullable(),
  salaryMax: z.number().nonnegative().optional().nullable(),
  location: z.string().trim().max(120).optional().nullable(),
  status: z
    .enum(["DRAFT", "PENDING_APPROVAL", "OPEN", "ON_HOLD", "CLOSED", "ARCHIVED"])
    .default("DRAFT"),
  deadline: z.string().optional().nullable(),
});

export const createCandidateSchema = z.object({
  firstName: z.string().trim().min(1).max(100),
  lastName: z.string().trim().min(1).max(100),
  email: z.string().trim().email().max(255),
  phone: z.string().trim().max(32).optional().nullable(),
  location: z.string().trim().max(150).optional().nullable(),
  totalExperience: z.number().min(0).max(60).default(0),
  currentEmployer: z.string().trim().max(150).optional().nullable(),
  currentDesignation: z.string().trim().max(150).optional().nullable(),
  expectedSalary: z.number().nonnegative().optional().nullable(),
  noticePeriodDays: z.number().int().min(0).max(365).optional().nullable(),
  skills: z.string().trim().max(3000).optional().nullable(),
  linkedinUrl: z.string().trim().max(500).optional().nullable(),
  resumeUrl: z.string().trim().max(2000).optional().nullable(),
  source: z
    .enum([
      "COMPANY_WEBSITE",
      "EMPLOYEE_REFERRAL",
      "JOB_PORTAL",
      "LINKEDIN",
      "RECRUITMENT_AGENCY",
      "DIRECT_APPLICATION",
      "OTHER",
    ])
    .default("DIRECT_APPLICATION"),
  notes: z.string().trim().max(3000).optional().nullable(),
});

export const createApplicationSchema = z.object({
  jobOpeningId: z.string().uuid(),
  candidateId: z.string().uuid(),
  source: z
    .enum([
      "COMPANY_WEBSITE",
      "EMPLOYEE_REFERRAL",
      "JOB_PORTAL",
      "LINKEDIN",
      "RECRUITMENT_AGENCY",
      "DIRECT_APPLICATION",
      "OTHER",
    ])
    .default("DIRECT_APPLICATION"),
  notes: z.string().trim().max(3000).optional().nullable(),
});

export const updateApplicationStageSchema = z.object({
  stage: z.enum([
    "APPLIED",
    "SCREENING",
    "SHORTLISTED",
    "INTERVIEW",
    "ASSESSMENT",
    "SELECTED",
    "OFFER_RELEASED",
    "OFFER_ACCEPTED",
    "HIRED",
    "REJECTED",
    "WITHDRAWN",
  ]),
  notes: z.string().trim().max(2000).optional().nullable(),
});

export const scheduleInterviewSchema = z.object({
  applicationId: z.string().uuid(),
  roundName: z.string().trim().min(2).max(100),
  type: z
    .enum(["PHONE", "VIDEO", "IN_PERSON", "TECHNICAL", "HR", "MANAGERIAL"])
    .default("VIDEO"),
  scheduledAt: z.string().min(1),
  durationMins: z.number().int().min(15).max(480).default(45),
  meetingLink: z.string().trim().max(500).optional().nullable(),
  location: z.string().trim().max(200).optional().nullable(),
  instructions: z.string().trim().max(3000).optional().nullable(),
});

export const interviewFeedbackSchema = z.object({
  technicalScore: z.number().int().min(1).max(5).default(3),
  commScore: z.number().int().min(1).max(5).default(3),
  problemScore: z.number().int().min(1).max(5).default(3),
  recommendation: z.enum(["STRONG_HIRE", "HIRE", "HOLD", "REJECT"]),
  strengths: z.string().trim().max(3000).optional().nullable(),
  improvements: z.string().trim().max(3000).optional().nullable(),
  comments: z.string().trim().max(3000).optional().nullable(),
});

export const createOfferSchema = z.object({
  applicationId: z.string().uuid(),
  designation: z.string().trim().min(2).max(150),
  offeredSalary: z.number().positive(),
  joiningDate: z.string().min(10),
  expiryDate: z.string().optional().nullable(),
  employmentType: z
    .enum(["FULL_TIME", "PART_TIME", "CONTRACT", "INTERN", "CONSULTANT"])
    .default("FULL_TIME"),
  terms: z.string().trim().max(5000).optional().nullable(),
});

export const updateOfferStatusSchema = z.object({
  status: z.enum([
    "DRAFT",
    "PENDING_APPROVAL",
    "APPROVED",
    "SENT",
    "ACCEPTED",
    "REJECTED",
    "EXPIRED",
    "WITHDRAWN",
  ]),
});
