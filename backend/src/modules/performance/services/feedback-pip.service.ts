import { isFullAccessRole } from "@/types/auth";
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
import type { PIPStatus } from "@/generated/prisma/client";

export async function listFeedbackRequests(actor: AuthenticatedUser) {
  const requests = await prisma.feedbackRequest.findMany({
    include: {
      subject: {
        select: { id: true, firstName: true, lastName: true, employeeCode: true },
      },
      responses: {
        include: {
          reviewer: {
            select: { id: true, firstName: true, lastName: true },
          },
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  // Strip reviewer identity for anonymous feedback when viewed by non-ADMIN
  return requests.map((req) => ({
    ...req,
    responses: req.responses.map((res) => ({
      id: res.id,
      rating: res.rating,
      strengths: res.strengths,
      improvements: res.improvements,
      submittedAt: res.submittedAt,
      reviewer:
        req.isAnonymous && !isFullAccessRole(actor.role) ? null : res.reviewer,
    })),
  }));
}

export async function createFeedbackRequest(input: {
  subjectId: string;
  title: string;
  isAnonymous: boolean;
  deadline?: string | null;
}) {
  return prisma.feedbackRequest.create({
    data: {
      subjectId: input.subjectId,
      title: input.title.trim(),
      isAnonymous: input.isAnonymous,
      deadline: input.deadline ? new Date(input.deadline) : null,
    },
  });
}

export async function submitFeedbackResponse(
  actor: AuthenticatedUser,
  requestId: string,
  input: { rating: number; strengths: string; improvements: string }
) {
  if (!actor.employeeId) {
    throw new ForbiddenError("Only employees can submit feedback.");
  }
  const existing = await prisma.feedbackResponse.findUnique({
    where: {
      requestId_reviewerId: { requestId, reviewerId: actor.employeeId },
    },
  });
  if (existing) {
    throw new ConflictError("You have already submitted feedback for this request.");
  }

  const response = await prisma.feedbackResponse.create({
    data: {
      requestId,
      reviewerId: actor.employeeId,
      rating: input.rating,
      strengths: input.strengths,
      improvements: input.improvements,
    },
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "PERFORMANCE_FEEDBACK_SUBMIT",
    entityType: "FeedbackResponse",
    entityId: response.id,
    summary: "Submitted 360 feedback response",
  });

  return response;
}

export async function listPips(actor: AuthenticatedUser) {
  const company = await getPrimaryCompany();
  if (!company) throw new NotFoundError("Company not found.");

  const where: Record<string, unknown> = { companyId: company.id };
  if (actor.role === "EMPLOYEE") {
    where.employeeId = actor.employeeId ?? "";
  } else if (actor.role === "MANAGER" && actor.employeeId) {
    where.OR = [
      { supervisorId: actor.employeeId },
      { employeeId: actor.employeeId },
    ];
  }

  return prisma.performanceImprovementPlan.findMany({
    where,
    include: {
      employee: {
        select: { id: true, firstName: true, lastName: true, employeeCode: true },
      },
      supervisor: {
        select: { id: true, firstName: true, lastName: true },
      },
      milestones: true,
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function createPip(
  actor: AuthenticatedUser,
  input: {
    employeeId: string;
    supervisorId?: string | null;
    title: string;
    concerns: string;
    objectives: string;
    startDate: string;
    endDate: string;
  }
) {
  const company = await getPrimaryCompany();
  if (!company) throw new NotFoundError("Company not found.");

  const startDate = new Date(input.startDate);
  const endDate = new Date(input.endDate);
  if (endDate < startDate) {
    throw new BadRequestError("PIP end date cannot be earlier than start date.");
  }

  const pip = await prisma.performanceImprovementPlan.create({
    data: {
      companyId: company.id,
      employeeId: input.employeeId,
      supervisorId: input.supervisorId ?? actor.employeeId ?? null,
      title: input.title.trim(),
      concerns: input.concerns,
      objectives: input.objectives,
      startDate,
      endDate,
    },
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "PERFORMANCE_PIP_MANAGE",
    entityType: "PerformanceImprovementPlan",
    entityId: pip.id,
    summary: `Created PIP: ${pip.title}`,
  });

  return pip;
}

export async function updatePipStatus(
  actor: AuthenticatedUser,
  pipId: string,
  status: PIPStatus
) {
  const pip = await prisma.performanceImprovementPlan.update({
    where: { id: pipId },
    data: { status },
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "PERFORMANCE_PIP_MANAGE",
    entityType: "PerformanceImprovementPlan",
    entityId: pip.id,
    summary: `Updated PIP status to ${status}`,
  });

  return pip;
}

export async function listDevelopmentRecs(actor: AuthenticatedUser) {
  const where: Record<string, unknown> = {};
  if (actor.role === "EMPLOYEE") {
    where.employeeId = actor.employeeId ?? "";
  }
  return prisma.developmentRecommendation.findMany({
    where,
    include: {
      employee: {
        select: { id: true, firstName: true, lastName: true, employeeCode: true },
      },
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function createDevelopmentRec(input: {
  employeeId: string;
  skillGap: string;
  training: string;
  notes?: string | null;
}) {
  return prisma.developmentRecommendation.create({
    data: {
      employeeId: input.employeeId,
      skillGap: input.skillGap.trim(),
      training: input.training.trim(),
      notes: input.notes ?? null,
    },
  });
}
