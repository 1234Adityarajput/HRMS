import { prisma } from "@/lib/db/prisma";
import { recordAuditLog } from "@/modules/audit/services/audit.service";
import { getPrimaryCompany } from "@/repositories/company.repository";
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from "@/utils/errors";
import type { AuthenticatedUser } from "@/types/auth";
import type {
  EmploymentType,
  InterviewType,
  OfferStatus,
} from "@/generated/prisma/client";

export async function listInterviews() {
  const company = await getPrimaryCompany();
  if (!company) throw new NotFoundError("Company not found.");
  return prisma.interview.findMany({
    where: { application: { jobOpening: { companyId: company.id } } },
    include: {
      application: {
        include: {
          candidate: {
            select: { id: true, firstName: true, lastName: true, email: true },
          },
          jobOpening: { select: { id: true, code: true, title: true } },
        },
      },
      feedbacks: true,
    },
    orderBy: { scheduledAt: "asc" },
  });
}

export async function scheduleInterview(
  actor: AuthenticatedUser,
  input: {
    applicationId: string;
    roundName: string;
    type: InterviewType;
    scheduledAt: string;
    durationMins: number;
    meetingLink?: string | null;
    location?: string | null;
    instructions?: string | null;
  }
) {
  const interview = await prisma.interview.create({
    data: {
      applicationId: input.applicationId,
      roundName: input.roundName.trim(),
      type: input.type,
      scheduledAt: new Date(input.scheduledAt),
      durationMins: input.durationMins,
      meetingLink: input.meetingLink ?? null,
      location: input.location ?? null,
      instructions: input.instructions ?? null,
    },
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "INTERVIEW_SCHEDULE",
    entityType: "Interview",
    entityId: interview.id,
    summary: `Scheduled ${interview.roundName} (${interview.type})`,
  });

  return interview;
}

export async function submitInterviewFeedback(
  actor: AuthenticatedUser,
  interviewId: string,
  input: {
    technicalScore: number;
    commScore: number;
    problemScore: number;
    recommendation: string;
    strengths?: string | null;
    improvements?: string | null;
    comments?: string | null;
  }
) {
  if (!actor.employeeId) {
    throw new ForbiddenError("Only employees can submit interview feedback.");
  }
  const feedback = await prisma.interviewFeedback.upsert({
    where: {
      interviewId_interviewerId: {
        interviewId,
        interviewerId: actor.employeeId,
      },
    },
    create: {
      interviewId,
      interviewerId: actor.employeeId,
      ...input,
    },
    update: input,
  });

  await prisma.interview.update({
    where: { id: interviewId },
    data: { status: "COMPLETED" },
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "INTERVIEW_FEEDBACK_SUBMIT",
    entityType: "InterviewFeedback",
    entityId: feedback.id,
    summary: `Submitted interview feedback (${input.recommendation})`,
  });

  return feedback;
}

export async function listOffers() {
  const company = await getPrimaryCompany();
  if (!company) throw new NotFoundError("Company not found.");
  return prisma.jobOffer.findMany({
    where: { companyId: company.id },
    include: {
      candidate: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
          hiredEmployeeId: true,
        },
      },
      jobOpening: { select: { id: true, code: true, title: true } },
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function createOffer(
  actor: AuthenticatedUser,
  input: {
    applicationId: string;
    designation: string;
    offeredSalary: number;
    joiningDate: string;
    expiryDate?: string | null;
    employmentType: EmploymentType;
    terms?: string | null;
  }
) {
  const company = await getPrimaryCompany();
  if (!company) throw new NotFoundError("Company not found.");

  const app = await prisma.candidateApplication.findUnique({
    where: { id: input.applicationId },
    select: { id: true, candidateId: true, jobOpeningId: true },
  });
  if (!app) throw new NotFoundError("Application not found.");

  const existingVersions = await prisma.jobOffer.count({
    where: { applicationId: app.id },
  });

  const offer = await prisma.jobOffer.create({
    data: {
      companyId: company.id,
      applicationId: app.id,
      candidateId: app.candidateId,
      jobOpeningId: app.jobOpeningId,
      version: existingVersions + 1,
      designation: input.designation.trim(),
      offeredSalary: input.offeredSalary,
      joiningDate: new Date(input.joiningDate),
      expiryDate: input.expiryDate ? new Date(input.expiryDate) : null,
      employmentType: input.employmentType,
      terms: input.terms ?? null,
      status: "DRAFT",
    },
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "OFFER_MANAGE",
    entityType: "JobOffer",
    entityId: offer.id,
    summary: `Created offer v${offer.version} for ${offer.designation}`,
  });

  return offer;
}

export async function updateOfferStatus(
  actor: AuthenticatedUser,
  offerId: string,
  status: OfferStatus
) {
  const updated = await prisma.jobOffer.update({
    where: { id: offerId },
    data: { status },
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "OFFER_MANAGE",
    entityType: "JobOffer",
    entityId: offerId,
    summary: `Updated offer status to ${status}`,
  });

  return updated;
}

export async function convertCandidateToEmployee(
  actor: AuthenticatedUser,
  offerId: string
) {
  const company = await getPrimaryCompany();
  if (!company) throw new NotFoundError("Company not found.");

  const offer = await prisma.jobOffer.findUnique({
    where: { id: offerId },
    include: {
      candidate: true,
      jobOpening: true,
    },
  });
  if (!offer) throw new NotFoundError("Offer not found.");
  if (offer.status !== "ACCEPTED") {
    throw new BadRequestError("Only accepted offers can be converted to an employee.");
  }
  if (offer.candidate.hiredEmployeeId) {
    throw new ConflictError("Candidate has already been converted to an employee.");
  }

  const empCount = await prisma.employee.count({
    where: { companyId: company.id },
  });
  const employeeCode = `BGS-${String(empCount + 1).padStart(4, "0")}`;

  const employee = await prisma.$transaction(async (tx) => {
    const emp = await tx.employee.create({
      data: {
        companyId: company.id,
        employeeCode,
        firstName: offer.candidate.firstName,
        lastName: offer.candidate.lastName,
        workEmail: offer.candidate.email,
        phone: offer.candidate.phone,
        departmentId: offer.jobOpening.departmentId,
        branchId: offer.jobOpening.branchId,
        designationId: offer.jobOpening.designationId,
        employmentType: offer.employmentType,
        joiningDate: offer.joiningDate,
        employmentStatus: "PROBATION",
        isActive: true,
      },
    });

    await tx.candidate.update({
      where: { id: offer.candidateId },
      data: { hiredEmployeeId: emp.id },
    });

    await tx.candidateApplication.update({
      where: { id: offer.applicationId },
      data: { stage: "HIRED" },
    });

    return emp;
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "CANDIDATE_HIRED",
    entityType: "Employee",
    entityId: employee.id,
    summary: `Converted candidate ${offer.candidate.firstName} ${offer.candidate.lastName} to employee ${employee.employeeCode}`,
  });

  return employee;
}
