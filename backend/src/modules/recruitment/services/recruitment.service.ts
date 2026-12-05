import { prisma } from "@/lib/db/prisma";
import { recordAuditLog } from "@/modules/audit/services/audit.service";
import { getPrimaryCompany } from "@/repositories/company.repository";
import {
  BadRequestError,
  ConflictError,
  NotFoundError,
} from "@/utils/errors";
import type { AuthenticatedUser } from "@/types/auth";
import type {
  ApplicationStage,
  CandidateSource,
  EmploymentType,
  JobOpeningStatus,
} from "@/generated/prisma/client";

export async function getRecruitmentDashboard() {
  const company = await getPrimaryCompany();
  if (!company) throw new NotFoundError("Company not found.");

  const [openings, candidates, applications, interviews, offers] =
    await Promise.all([
      prisma.jobOpening.findMany({
        where: { companyId: company.id },
        select: { status: true },
      }),
      prisma.candidate.count({ where: { companyId: company.id } }),
      prisma.candidateApplication.findMany({
        where: { jobOpening: { companyId: company.id } },
        select: { stage: true },
      }),
      prisma.interview.count({
        where: {
          application: { jobOpening: { companyId: company.id } },
          status: { in: ["SCHEDULED", "CONFIRMED"] },
        },
      }),
      prisma.jobOffer.findMany({
        where: { companyId: company.id },
        select: { status: true },
      }),
    ]);

  return {
    totalOpenings: openings.length,
    activeOpenings: openings.filter((o) => o.status === "OPEN").length,
    draftOpenings: openings.filter((o) => o.status === "DRAFT").length,
    totalCandidates: candidates,
    totalApplications: applications.length,
    shortlisted: applications.filter((a) => a.stage === "SHORTLISTED").length,
    interviewsScheduled: interviews,
    offersReleased: offers.filter((o) => o.status === "SENT").length,
    offersAccepted: offers.filter((o) => o.status === "ACCEPTED").length,
    hired: applications.filter((a) => a.stage === "HIRED").length,
  };
}

export async function listRequisitions() {
  const company = await getPrimaryCompany();
  if (!company) throw new NotFoundError("Company not found.");
  return prisma.jobRequisition.findMany({
    where: { companyId: company.id },
    include: {
      requestedBy: { select: { id: true, firstName: true, lastName: true } },
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function createRequisition(
  actor: AuthenticatedUser,
  input: {
    title: string;
    departmentId?: string | null;
    designationId?: string | null;
    vacancies: number;
    justification: string;
    requiredSkills?: string | null;
    proposedBudget?: number | null;
  }
) {
  const company = await getPrimaryCompany();
  if (!company) throw new NotFoundError("Company not found.");

  const req = await prisma.jobRequisition.create({
    data: {
      companyId: company.id,
      requestedById: actor.employeeId ?? null,
      departmentId: input.departmentId ?? null,
      designationId: input.designationId ?? null,
      title: input.title.trim(),
      vacancies: input.vacancies,
      justification: input.justification,
      requiredSkills: input.requiredSkills ?? null,
      proposedBudget: input.proposedBudget ?? null,
      status: "SUBMITTED",
    },
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "REQUISITION_CREATE",
    entityType: "JobRequisition",
    entityId: req.id,
    summary: `Created job requisition: ${req.title}`,
  });

  return req;
}

export async function reviewRequisition(
  actor: AuthenticatedUser,
  id: string,
  action: "APPROVED" | "REJECTED",
  rejectionReason?: string | null
) {
  if (action === "REJECTED" && !rejectionReason?.trim()) {
    throw new BadRequestError("Rejection reason is mandatory.");
  }
  const updated = await prisma.jobRequisition.update({
    where: { id },
    data: {
      status: action,
      rejectionReason: action === "REJECTED" ? rejectionReason ?? null : null,
      reviewedAt: new Date(),
    },
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "REQUISITION_REVIEW",
    entityType: "JobRequisition",
    entityId: id,
    summary: `${action} job requisition ${updated.title}`,
  });

  return updated;
}

export async function listJobOpenings(publicOnly = false) {
  const company = await getPrimaryCompany();
  if (!company) throw new NotFoundError("Company not found.");

  return prisma.jobOpening.findMany({
    where: {
      companyId: company.id,
      ...(publicOnly ? { status: "OPEN" } : {}),
    },
    select: {
      id: true,
      code: true,
      title: true,
      description: true,
      responsibilities: true,
      qualifications: true,
      requiredSkills: true,
      employmentType: true,
      vacancies: true,
      minExperience: true,
      location: true,
      status: true,
      deadline: true,
      publishedAt: true,
      createdAt: true,
      ...(publicOnly ? {} : { salaryMin: true, salaryMax: true }),
      _count: { select: { applications: true } },
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function createJobOpening(
  actor: AuthenticatedUser,
  input: {
    requisitionId?: string | null;
    departmentId?: string | null;
    branchId?: string | null;
    designationId?: string | null;
    hiringManagerId?: string | null;
    title: string;
    description?: string | null;
    responsibilities?: string | null;
    qualifications?: string | null;
    requiredSkills?: string | null;
    employmentType: EmploymentType;
    vacancies: number;
    minExperience: number;
    salaryMin?: number | null;
    salaryMax?: number | null;
    location?: string | null;
    status: JobOpeningStatus;
    deadline?: string | null;
  }
) {
  const company = await getPrimaryCompany();
  if (!company) throw new NotFoundError("Company not found.");

  const count = await prisma.jobOpening.count({
    where: { companyId: company.id },
  });
  const code = `JOB-${new Date().getFullYear()}-${String(count + 1).padStart(3, "0")}-${Math.floor(10 + Math.random() * 90)}`;

  const opening = await prisma.jobOpening.create({
    data: {
      companyId: company.id,
      requisitionId: input.requisitionId ?? null,
      departmentId: input.departmentId ?? null,
      branchId: input.branchId ?? null,
      designationId: input.designationId ?? null,
      hiringManagerId: input.hiringManagerId ?? null,
      code,
      title: input.title.trim(),
      description: input.description ?? null,
      responsibilities: input.responsibilities ?? null,
      qualifications: input.qualifications ?? null,
      requiredSkills: input.requiredSkills ?? null,
      employmentType: input.employmentType,
      vacancies: input.vacancies,
      minExperience: input.minExperience,
      salaryMin: input.salaryMin ?? null,
      salaryMax: input.salaryMax ?? null,
      location: input.location ?? null,
      status: input.status,
      deadline: input.deadline ? new Date(input.deadline) : null,
      publishedAt: input.status === "OPEN" ? new Date() : null,
    },
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "JOB_OPENING_CREATE",
    entityType: "JobOpening",
    entityId: opening.id,
    summary: `Created job opening ${opening.code} (${opening.title})`,
  });

  return opening;
}

export async function listCandidates(search?: string) {
  const company = await getPrimaryCompany();
  if (!company) throw new NotFoundError("Company not found.");

  return prisma.candidate.findMany({
    where: {
      companyId: company.id,
      ...(search
        ? {
            OR: [
              { firstName: { contains: search, mode: "insensitive" } },
              { lastName: { contains: search, mode: "insensitive" } },
              { email: { contains: search, mode: "insensitive" } },
            ],
          }
        : {}),
    },
    include: {
      _count: { select: { applications: true } },
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function createCandidate(
  actor: AuthenticatedUser | null,
  input: {
    firstName: string;
    lastName: string;
    email: string;
    phone?: string | null;
    location?: string | null;
    totalExperience: number;
    currentEmployer?: string | null;
    currentDesignation?: string | null;
    expectedSalary?: number | null;
    noticePeriodDays?: number | null;
    skills?: string | null;
    linkedinUrl?: string | null;
    resumeUrl?: string | null;
    source: CandidateSource;
    notes?: string | null;
  }
) {
  const company = await getPrimaryCompany();
  if (!company) throw new NotFoundError("Company not found.");

  const email = input.email.trim().toLowerCase();
  const existing = await prisma.candidate.findUnique({
    where: { companyId_email: { companyId: company.id, email } },
  });
  if (existing) {
    throw new ConflictError(`Candidate with email '${email}' already exists.`);
  }

  const candidate = await prisma.candidate.create({
    data: {
      companyId: company.id,
      firstName: input.firstName.trim(),
      lastName: input.lastName.trim(),
      email,
      phone: input.phone ?? null,
      location: input.location ?? null,
      totalExperience: input.totalExperience,
      currentEmployer: input.currentEmployer ?? null,
      currentDesignation: input.currentDesignation ?? null,
      expectedSalary: input.expectedSalary ?? null,
      noticePeriodDays: input.noticePeriodDays ?? null,
      skills: input.skills ?? null,
      linkedinUrl: input.linkedinUrl ?? null,
      resumeUrl: input.resumeUrl ?? null,
      source: input.source,
      notes: input.notes ?? null,
    },
  });

  if (actor) {
    await recordAuditLog({
      actorUserId: actor.id,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: "CANDIDATE_CREATE",
      entityType: "Candidate",
      entityId: candidate.id,
      summary: `Added candidate ${candidate.firstName} ${candidate.lastName}`,
    });
  }

  return candidate;
}

export async function listApplications(jobOpeningId?: string) {
  const company = await getPrimaryCompany();
  if (!company) throw new NotFoundError("Company not found.");

  return prisma.candidateApplication.findMany({
    where: {
      jobOpening: { companyId: company.id },
      ...(jobOpeningId ? { jobOpeningId } : {}),
    },
    include: {
      candidate: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
          phone: true,
          totalExperience: true,
        },
      },
      jobOpening: { select: { id: true, code: true, title: true } },
    },
    orderBy: { appliedAt: "desc" },
  });
}

export async function createApplication(input: {
  jobOpeningId: string;
  candidateId: string;
  source: CandidateSource;
  notes?: string | null;
}) {
  const existing = await prisma.candidateApplication.findUnique({
    where: {
      jobOpeningId_candidateId: {
        jobOpeningId: input.jobOpeningId,
        candidateId: input.candidateId,
      },
    },
  });
  if (existing) {
    throw new ConflictError("Candidate has already applied to this job opening.");
  }

  return prisma.candidateApplication.create({
    data: {
      jobOpeningId: input.jobOpeningId,
      candidateId: input.candidateId,
      source: input.source,
      notes: input.notes ?? null,
      stage: "APPLIED",
      stageHistory: {
        create: {
          toStage: "APPLIED",
          notes: "Application submitted",
        },
      },
    },
  });
}

export async function updateApplicationStage(
  actor: AuthenticatedUser,
  applicationId: string,
  stage: ApplicationStage,
  notes?: string | null
) {
  const app = await prisma.candidateApplication.findUnique({
    where: { id: applicationId },
  });
  if (!app) throw new NotFoundError("Application not found.");

  const updated = await prisma.candidateApplication.update({
    where: { id: applicationId },
    data: {
      stage,
      stageHistory: {
        create: {
          fromStage: app.stage,
          toStage: stage,
          changedById: actor.employeeId ?? null,
          notes: notes ?? null,
        },
      },
    },
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "APPLICATION_STAGE_CHANGE",
    entityType: "CandidateApplication",
    entityId: applicationId,
    summary: `Moved application from ${app.stage} to ${stage}`,
  });

  return updated;
}
