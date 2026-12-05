import { prisma } from "@/lib/db/prisma";
import { recordAuditLog } from "@/modules/audit/services/audit.service";
import { sendNotification } from "@/modules/notifications/services/notification.service";
import { getPrimaryCompany } from "@/repositories/company.repository";
import { listActiveSubordinateIds } from "@/repositories/employee.repository";
import {
  BadRequestError,
  ForbiddenError,
  NotFoundError,
} from "@/utils/errors";
import type { AuthenticatedUser } from "@/types/auth";
import type {
  GoalStatus,
  PerformanceCycleStatus,
  ReviewFrequency,
} from "@/generated/prisma/client";

function parseDateOrNull(val?: string | null): Date | null {
  if (!val) return null;
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) {
    throw new BadRequestError(`Invalid date: ${val}`);
  }
  return d;
}

export async function getPerformanceDashboard(actor: AuthenticatedUser) {
  const company = await getPrimaryCompany();
  if (!company) throw new NotFoundError("Company not found.");

  const reviewWhere: Record<string, unknown> = {
    cycle: { companyId: company.id },
  };
  const goalWhere: Record<string, unknown> = { companyId: company.id };

  if (actor.role === "EMPLOYEE" && actor.employeeId) {
    reviewWhere.employeeId = actor.employeeId;
    goalWhere.employeeId = actor.employeeId;
  } else if (actor.role === "MANAGER" && actor.employeeId) {
    const subs = await listActiveSubordinateIds(actor.employeeId);
    const scope = [actor.employeeId, ...subs];
    reviewWhere.employeeId = { in: scope };
    goalWhere.employeeId = { in: scope };
  }

  const [activeCycles, reviews, goals] = await Promise.all([
    prisma.performanceCycle.count({
      where: { companyId: company.id, status: "ACTIVE" },
    }),
    prisma.performanceReview.findMany({
      where: reviewWhere,
      select: { status: true, overallScore: true },
    }),
    prisma.performanceGoal.findMany({
      where: goalWhere,
      select: { status: true, progressPercent: true },
    }),
  ]);

  const completedReviews = reviews.filter((r) => r.status === "COMPLETED");
  const avgScore =
    completedReviews.length > 0
      ? Number(
          (
            completedReviews.reduce(
              (sum, r) => sum + Number(r.overallScore ?? 0),
              0
            ) / completedReviews.length
          ).toFixed(2)
        )
      : 0;

  return {
    activeCycles,
    totalReviews: reviews.length,
    pendingSelfAssessments: reviews.filter(
      (r) => r.status === "NOT_STARTED" || r.status === "SELF_ASSESSMENT_DRAFT"
    ).length,
    pendingManagerReviews: reviews.filter(
      (r) =>
        r.status === "SELF_ASSESSMENT_SUBMITTED" ||
        r.status === "MANAGER_REVIEW_PENDING"
    ).length,
    completedReviews: completedReviews.length,
    averageScore: avgScore,
    totalGoals: goals.length,
    completedGoals: goals.filter((g) => g.status === "COMPLETED").length,
  };
}

export async function listCycles() {
  const company = await getPrimaryCompany();
  if (!company) throw new NotFoundError("Company not found.");

  return prisma.performanceCycle.findMany({
    where: { companyId: company.id },
    include: {
      _count: { select: { reviews: true, goals: true } },
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function createCycle(
  actor: AuthenticatedUser,
  input: {
    name: string;
    description?: string | null;
    frequency: ReviewFrequency;
    startDate: string;
    endDate: string;
    selfReviewDeadline?: string | null;
    managerDeadline?: string | null;
    goalWeight: number;
    kpiWeight: number;
    competencyWeight: number;
    requireHrApproval: boolean;
  }
) {
  const company = await getPrimaryCompany();
  if (!company) throw new NotFoundError("Company not found.");

  if (input.goalWeight + input.kpiWeight + input.competencyWeight !== 100) {
    throw new BadRequestError("Goal, KPI, and Competency weights must sum to 100%.");
  }

  const startDate = parseDateOrNull(input.startDate)!;
  const endDate = parseDateOrNull(input.endDate)!;
  if (endDate < startDate) {
    throw new BadRequestError("End date cannot be earlier than start date.");
  }

  const cycle = await prisma.performanceCycle.create({
    data: {
      companyId: company.id,
      name: input.name.trim(),
      description: input.description ?? null,
      frequency: input.frequency,
      status: "DRAFT",
      startDate,
      endDate,
      selfReviewDeadline: parseDateOrNull(input.selfReviewDeadline),
      managerDeadline: parseDateOrNull(input.managerDeadline),
      goalWeight: input.goalWeight,
      kpiWeight: input.kpiWeight,
      competencyWeight: input.competencyWeight,
      requireHrApproval: input.requireHrApproval,
      createdByUserId: actor.id,
    },
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "PERFORMANCE_CYCLE_CREATE",
    entityType: "PerformanceCycle",
    entityId: cycle.id,
    summary: `Created performance cycle ${cycle.name}`,
  });

  return cycle;
}

export async function updateCycleStatus(
  actor: AuthenticatedUser,
  cycleId: string,
  status: PerformanceCycleStatus
) {
  const company = await getPrimaryCompany();
  if (!company) throw new NotFoundError("Company not found.");

  const cycle = await prisma.performanceCycle.findFirst({
    where: { id: cycleId, companyId: company.id },
  });
  if (!cycle) throw new NotFoundError("Performance cycle not found.");

  const updated = await prisma.$transaction(async (tx) => {
    const next = await tx.performanceCycle.update({
      where: { id: cycleId },
      data: { status },
    });

    // When activating a cycle, initialize reviews for active employees
    if (status === "ACTIVE") {
      const employees = await tx.employee.findMany({
        where: { companyId: company.id, isActive: true },
        select: { id: true },
      });

      for (const emp of employees) {
        const rm = await tx.reportingManager.findFirst({
          where: { employeeId: emp.id, isActive: true, reportingType: "PRIMARY" },
          select: { managerId: true },
        });
        await tx.performanceReview.upsert({
          where: { cycleId_employeeId: { cycleId, employeeId: emp.id } },
          create: {
            cycleId,
            employeeId: emp.id,
            managerId: rm?.managerId ?? null,
            status: "NOT_STARTED",
          },
          update: {},
        });
      }
    }
    return next;
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "PERFORMANCE_CYCLE_UPDATE",
    entityType: "PerformanceCycle",
    entityId: cycleId,
    summary: `Updated cycle ${cycle.name} status to ${status}`,
  });

  return updated;
}

export async function listGoals(
  actor: AuthenticatedUser,
  filters: { employeeId?: string; cycleId?: string }
) {
  const company = await getPrimaryCompany();
  if (!company) throw new NotFoundError("Company not found.");

  const where: Record<string, unknown> = { companyId: company.id };
  if (actor.role === "EMPLOYEE") {
    where.employeeId = actor.employeeId ?? "";
  } else if (actor.role === "MANAGER" && actor.employeeId) {
    const subs = await listActiveSubordinateIds(actor.employeeId);
    const allowed = [actor.employeeId, ...subs];
    where.employeeId = filters.employeeId
      ? allowed.includes(filters.employeeId)
        ? filters.employeeId
        : "__none__"
      : { in: allowed };
  } else if (filters.employeeId) {
    where.employeeId = filters.employeeId;
  }
  if (filters.cycleId) where.cycleId = filters.cycleId;

  return prisma.performanceGoal.findMany({
    where,
    include: {
      employee: {
        select: { id: true, firstName: true, lastName: true, employeeCode: true },
      },
      cycle: { select: { id: true, name: true } },
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function createGoal(
  actor: AuthenticatedUser,
  input: {
    cycleId?: string | null;
    employeeId?: string;
    title: string;
    description?: string | null;
    successCriteria?: string | null;
    priority: string;
    targetValue?: number | null;
    startDate?: string | null;
    deadline?: string | null;
  }
) {
  const company = await getPrimaryCompany();
  if (!company) throw new NotFoundError("Company not found.");

  const targetEmployeeId = input.employeeId ?? actor.employeeId;
  if (!targetEmployeeId) {
    throw new BadRequestError("Employee ID is required.");
  }

  const goal = await prisma.performanceGoal.create({
    data: {
      companyId: company.id,
      cycleId: input.cycleId ?? null,
      employeeId: targetEmployeeId,
      title: input.title.trim(),
      description: input.description ?? null,
      successCriteria: input.successCriteria ?? null,
      priority: input.priority,
      targetValue: input.targetValue ?? null,
      startDate: parseDateOrNull(input.startDate),
      deadline: parseDateOrNull(input.deadline),
    },
    include: {
      employee: {
        select: { id: true, firstName: true, lastName: true, employeeCode: true },
      },
    },
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "PERFORMANCE_GOAL_MANAGE",
    entityType: "PerformanceGoal",
    entityId: goal.id,
    summary: `Created goal: ${goal.title}`,
  });

  return goal;
}

export async function updateGoal(
  actor: AuthenticatedUser,
  goalId: string,
  input: {
    progressPercent?: number;
    currentValue?: number;
    status?: GoalStatus;
  }
) {
  const goal = await prisma.performanceGoal.findUnique({
    where: { id: goalId },
  });
  if (!goal) throw new NotFoundError("Goal not found.");
  if (actor.role === "EMPLOYEE" && goal.employeeId !== actor.employeeId) {
    throw new ForbiddenError("You can only update your own goals.");
  }

  return prisma.performanceGoal.update({
    where: { id: goalId },
    data: {
      progressPercent: input.progressPercent,
      currentValue: input.currentValue,
      status: input.status,
    },
  });
}

export async function listKpis() {
  const company = await getPrimaryCompany();
  if (!company) throw new NotFoundError("Company not found.");
  return prisma.kPI.findMany({
    where: { companyId: company.id, isActive: true },
    include: {
      _count: { select: { employeeKpis: true } },
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function createKpi(
  actor: AuthenticatedUser,
  input: {
    name: string;
    category: string;
    description?: string | null;
    unit: string;
    targetValue: number;
    weightage: number;
  }
) {
  const company = await getPrimaryCompany();
  if (!company) throw new NotFoundError("Company not found.");

  const kpi = await prisma.kPI.create({
    data: {
      companyId: company.id,
      name: input.name.trim(),
      category: input.category.trim(),
      description: input.description ?? null,
      unit: input.unit,
      targetValue: input.targetValue,
      weightage: input.weightage,
    },
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "PERFORMANCE_KPI_MANAGE",
    entityType: "KPI",
    entityId: kpi.id,
    summary: `Created KPI ${kpi.name}`,
  });

  return kpi;
}

export async function listReviews(actor: AuthenticatedUser, cycleId?: string) {
  const company = await getPrimaryCompany();
  if (!company) throw new NotFoundError("Company not found.");

  const where: Record<string, unknown> = { cycle: { companyId: company.id } };
  if (cycleId) where.cycleId = cycleId;

  if (actor.role === "EMPLOYEE") {
    where.employeeId = actor.employeeId ?? "";
  } else if (actor.role === "MANAGER" && actor.employeeId) {
    const subs = await listActiveSubordinateIds(actor.employeeId);
    where.OR = [
      { employeeId: actor.employeeId },
      { managerId: actor.employeeId },
      { employeeId: { in: subs } },
    ];
  }

  return prisma.performanceReview.findMany({
    where,
    include: {
      cycle: { select: { id: true, name: true, status: true } },
      employee: {
        select: { id: true, firstName: true, lastName: true, employeeCode: true },
      },
      manager: {
        select: { id: true, firstName: true, lastName: true },
      },
    },
    orderBy: { updatedAt: "desc" },
  });
}

export async function submitSelfAssessment(
  actor: AuthenticatedUser,
  reviewId: string,
  input: {
    selfRating: number;
    selfAchievements: string;
    selfChallenges?: string | null;
    selfImprovementAreas?: string | null;
    submit: boolean;
  }
) {
  const review = await prisma.performanceReview.findUnique({
    where: { id: reviewId },
    include: {
      manager: { select: { userId: true } },
      employee: { select: { firstName: true, lastName: true } },
    },
  });
  if (!review) throw new NotFoundError("Performance review not found.");
  if (review.employeeId !== actor.employeeId) {
    throw new ForbiddenError("You can only submit your own self-assessment.");
  }
  if (
    review.status !== "NOT_STARTED" &&
    review.status !== "SELF_ASSESSMENT_DRAFT" &&
    review.status !== "RETURNED_FOR_CORRECTION"
  ) {
    throw new BadRequestError("Self-assessment has already been submitted.");
  }

  const updated = await prisma.performanceReview.update({
    where: { id: reviewId },
    data: {
      selfRating: input.selfRating,
      selfAchievements: input.selfAchievements,
      selfChallenges: input.selfChallenges ?? null,
      selfImprovementAreas: input.selfImprovementAreas ?? null,
      selfSubmittedAt: input.submit ? new Date() : null,
      status: input.submit
        ? "SELF_ASSESSMENT_SUBMITTED"
        : "SELF_ASSESSMENT_DRAFT",
    },
  });

  if (input.submit && review.manager?.userId) {
    await sendNotification({
      userId: review.manager.userId,
      type: "PERFORMANCE_MANAGER_REVIEW_DUE",
      title: "Self-Assessment Submitted",
      message: `${review.employee.firstName} ${review.employee.lastName} submitted their self-assessment.`,
      linkUrl: `/performance/reviews`,
    });
  }

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "PERFORMANCE_SELF_SUBMIT",
    entityType: "PerformanceReview",
    entityId: reviewId,
    summary: input.submit
      ? "Submitted self-assessment"
      : "Saved self-assessment draft",
  });

  return updated;
}

export async function submitManagerReview(
  actor: AuthenticatedUser,
  reviewId: string,
  input: {
    managerRating: number;
    managerStrengths: string;
    managerImprovements?: string | null;
    managerFeedback: string;
    action: "SUBMIT" | "RETURN";
    returnReason?: string | null;
  }
) {
  const review = await prisma.performanceReview.findUnique({
    where: { id: reviewId },
    include: {
      cycle: true,
      employee: { select: { id: true, userId: true } },
    },
  });
  if (!review) throw new NotFoundError("Performance review not found.");

  if (
    actor.role === "MANAGER" &&
    review.managerId !== actor.employeeId
  ) {
    throw new ForbiddenError("You are not the assigned reviewer for this employee.");
  }

  if (input.action === "RETURN") {
    if (!input.returnReason?.trim()) {
      throw new BadRequestError("Return reason is mandatory.");
    }
    const returned = await prisma.performanceReview.update({
      where: { id: reviewId },
      data: {
        status: "RETURNED_FOR_CORRECTION",
        returnReason: input.returnReason.trim(),
      },
    });
    if (review.employee.userId) {
      await sendNotification({
        userId: review.employee.userId,
        type: "PERFORMANCE_REVIEW_RETURNED",
        title: "Performance Review Returned",
        message: `Your self-assessment was returned for correction: ${input.returnReason}`,
        linkUrl: `/performance/my`,
      });
    }
    return returned;
  }

  // Calculate weighted overall score from goals + KPIs + manager rating
  const goals = await prisma.performanceGoal.findMany({
    where: { employeeId: review.employeeId, cycleId: review.cycleId },
    select: { progressPercent: true },
  });
  const goalAvg =
    goals.length > 0
      ? (goals.reduce((s, g) => s + g.progressPercent, 0) / goals.length / 20)
      : input.managerRating;

  const overallScore = Number(
    (
      (goalAvg * review.cycle.goalWeight +
        input.managerRating * (review.cycle.kpiWeight + review.cycle.competencyWeight)) /
      100
    ).toFixed(2)
  );

  const ratingLabel =
    overallScore >= 4.5
      ? "Outstanding"
      : overallScore >= 3.5
        ? "Exceeds Expectations"
        : overallScore >= 2.5
          ? "Meets Expectations"
          : overallScore >= 1.5
            ? "Partially Meets Expectations"
            : "Needs Improvement";

  const nextStatus = review.cycle.requireHrApproval
    ? "HR_REVIEW_PENDING"
    : "COMPLETED";

  const updated = await prisma.performanceReview.update({
    where: { id: reviewId },
    data: {
      managerRating: input.managerRating,
      managerStrengths: input.managerStrengths,
      managerImprovements: input.managerImprovements ?? null,
      managerFeedback: input.managerFeedback,
      managerSubmittedAt: new Date(),
      goalScore: Number(goalAvg.toFixed(2)),
      overallScore,
      ratingLabel,
      status: nextStatus,
      finalizedAt: nextStatus === "COMPLETED" ? new Date() : null,
    },
  });

  if (review.employee.userId) {
    await sendNotification({
      userId: review.employee.userId,
      type: "PERFORMANCE_REVIEW_COMPLETED",
      title: "Performance Review Completed",
      message: `Your performance review for ${review.cycle.name} has been evaluated (${ratingLabel}).`,
      linkUrl: `/performance/my`,
    });
  }

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "PERFORMANCE_REVIEW_SUBMIT",
    entityType: "PerformanceReview",
    entityId: reviewId,
    summary: `Submitted manager review (${overallScore} - ${ratingLabel})`,
  });

  return updated;
}
