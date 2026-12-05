import { prisma } from "@/lib/db/prisma";
import { recordAuditLog } from "@/modules/audit/services/audit.service";
import { sendNotification } from "@/modules/notifications/services/notification.service";
import { getPrimaryCompany } from "@/repositories/company.repository";
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from "@/utils/errors";
import type { AuthenticatedUser } from "@/types/auth";
import type { OnboardingDocStatus } from "@/generated/prisma/client";

async function recalculateProgress(onboardingId: string) {
  const [tasks, docs, policies] = await Promise.all([
    prisma.onboardingTask.findMany({
      where: { onboardingId, isMandatory: true },
      select: { isCompleted: true },
    }),
    prisma.onboardingDocument.findMany({
      where: { onboardingId, isMandatory: true },
      select: { status: true },
    }),
    prisma.policyAcknowledgment.findMany({
      where: { onboardingId },
      select: { acknowledged: true },
    }),
  ]);

  const total = tasks.length + docs.length + policies.length;
  const done =
    tasks.filter((t) => t.isCompleted).length +
    docs.filter((d) => d.status === "VERIFIED").length +
    policies.filter((p) => p.acknowledged).length;

  const progressPercent = total > 0 ? Math.round((done / total) * 100) : 0;
  await prisma.employeeOnboarding.update({
    where: { id: onboardingId },
    data: { progressPercent },
  });
  return progressPercent;
}

export async function getOnboardingDashboard() {
  const company = await getPrimaryCompany();
  if (!company) throw new NotFoundError("Company not found.");

  const [onboardings, pendingTasks, pendingDocs] = await Promise.all([
    prisma.employeeOnboarding.findMany({
      where: { companyId: company.id },
      select: { status: true, activatedAt: true },
    }),
    prisma.onboardingTask.count({
      where: { onboarding: { companyId: company.id }, isCompleted: false },
    }),
    prisma.onboardingDocument.count({
      where: {
        onboarding: { companyId: company.id },
        status: { in: ["PENDING", "SUBMITTED", "UNDER_REVIEW"] },
      },
    }),
  ]);

  return {
    totalOnboarding: onboardings.length,
    inProgress: onboardings.filter((o) => o.status === "IN_PROGRESS").length,
    completed: onboardings.filter((o) => o.status === "COMPLETED").length,
    awaitingActivation: onboardings.filter(
      (o) => o.status !== "COMPLETED" && !o.activatedAt
    ).length,
    pendingTasks,
    pendingDocs,
  };
}

export async function listWorkflows() {
  const company = await getPrimaryCompany();
  if (!company) throw new NotFoundError("Company not found.");
  return prisma.onboardingWorkflow.findMany({
    where: { companyId: company.id },
    orderBy: { createdAt: "desc" },
  });
}

export async function createWorkflow(
  actor: AuthenticatedUser,
  input: { name: string; description?: string | null }
) {
  const company = await getPrimaryCompany();
  if (!company) throw new NotFoundError("Company not found.");

  const wf = await prisma.onboardingWorkflow.create({
    data: {
      companyId: company.id,
      name: input.name.trim(),
      description: input.description ?? null,
    },
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "ONBOARDING_WORKFLOW_CREATE",
    entityType: "OnboardingWorkflow",
    entityId: wf.id,
    summary: `Created onboarding workflow ${wf.name}`,
  });

  return wf;
}

export async function listOnboardings(actor: AuthenticatedUser) {
  const company = await getPrimaryCompany();
  if (!company) throw new NotFoundError("Company not found.");

  const where: Record<string, unknown> = { companyId: company.id };
  if (actor.role === "EMPLOYEE") {
    where.employeeId = actor.employeeId ?? "";
  }

  return prisma.employeeOnboarding.findMany({
    where,
    include: {
      employee: {
        select: {
          id: true,
          employeeCode: true,
          firstName: true,
          lastName: true,
          workEmail: true,
          department: { select: { name: true } },
          designation: { select: { title: true } },
        },
      },
      workflow: { select: { id: true, name: true } },
      _count: { select: { tasks: true, documents: true, policies: true } },
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function getOnboardingById(
  actor: AuthenticatedUser,
  id: string
) {
  const ob = await prisma.employeeOnboarding.findUnique({
    where: { id },
    include: {
      employee: {
        select: {
          id: true,
          employeeCode: true,
          firstName: true,
          lastName: true,
          workEmail: true,
          department: { select: { name: true } },
          designation: { select: { title: true } },
        },
      },
      tasks: { orderBy: { createdAt: "asc" } },
      documents: { orderBy: { createdAt: "asc" } },
      policies: { orderBy: { createdAt: "asc" } },
      assetRequests: { orderBy: { createdAt: "desc" } },
    },
  });
  if (!ob) throw new NotFoundError("Onboarding record not found.");
  if (actor.role === "EMPLOYEE" && ob.employeeId !== actor.employeeId) {
    throw new ForbiddenError("You can only view your own onboarding.");
  }
  return ob;
}

export async function initiateOnboarding(
  actor: AuthenticatedUser,
  input: {
    employeeId: string;
    workflowId?: string | null;
    startDate: string;
    targetCompletionDate?: string | null;
  }
) {
  const company = await getPrimaryCompany();
  if (!company) throw new NotFoundError("Company not found.");

  const existing = await prisma.employeeOnboarding.findUnique({
    where: { employeeId: input.employeeId },
  });
  if (existing) {
    throw new ConflictError("Onboarding has already been initiated for this employee.");
  }

  const emp = await prisma.employee.findUnique({
    where: { id: input.employeeId },
    select: { id: true, userId: true, firstName: true, lastName: true },
  });
  if (!emp) throw new NotFoundError("Employee not found.");

  const ob = await prisma.employeeOnboarding.create({
    data: {
      companyId: company.id,
      employeeId: input.employeeId,
      workflowId: input.workflowId ?? null,
      status: "IN_PROGRESS",
      startDate: new Date(input.startDate),
      targetCompletionDate: input.targetCompletionDate
        ? new Date(input.targetCompletionDate)
        : null,
      tasks: {
        create: [
          { title: "Submit personal information form", ownerRole: "EMPLOYEE" },
          { title: "Verify identity & educational documents", ownerRole: "HR" },
          { title: "Provision company email & laptop", ownerRole: "IT" },
          { title: "Team introduction & role orientation", ownerRole: "MANAGER" },
        ],
      },
      documents: {
        create: [
          { category: "Identity Proof", isMandatory: true },
          { category: "Educational Certificates", isMandatory: true },
          { category: "Signed Offer Letter", isMandatory: true },
        ],
      },
      policies: {
        create: [
          { policyName: "Employee Handbook", version: "1.0" },
          { policyName: "Code of Conduct", version: "1.0" },
        ],
      },
    },
  });

  if (emp.userId) {
    await sendNotification({
      userId: emp.userId,
      type: "ONBOARDING_INITIATED",
      title: "Welcome! Onboarding Initiated",
      message: "Your employee onboarding checklist is ready.",
      linkUrl: `/onboarding/${ob.id}`,
    });
  }

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "ONBOARDING_INITIATE",
    entityType: "EmployeeOnboarding",
    entityId: ob.id,
    summary: `Initiated onboarding for ${emp.firstName} ${emp.lastName}`,
  });

  return ob;
}

export async function toggleOnboardingTask(
  actor: AuthenticatedUser,
  taskId: string,
  isCompleted: boolean
) {
  const task = await prisma.onboardingTask.update({
    where: { id: taskId },
    data: {
      isCompleted,
      completedAt: isCompleted ? new Date() : null,
    },
  });
  await recalculateProgress(task.onboardingId);

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "ONBOARDING_TASK_UPDATE",
    entityType: "OnboardingTask",
    entityId: taskId,
    summary: `${isCompleted ? "Completed" : "Reopened"} onboarding task: ${task.title}`,
  });

  return task;
}

export async function submitOnboardingDocument(
  docId: string,
  fileName: string,
  fileUrl: string
) {
  const doc = await prisma.onboardingDocument.update({
    where: { id: docId },
    data: {
      fileName,
      fileUrl,
      status: "SUBMITTED",
      uploadedAt: new Date(),
      rejectionReason: null,
    },
  });
  await recalculateProgress(doc.onboardingId);
  return doc;
}

export async function verifyOnboardingDocument(
  actor: AuthenticatedUser,
  docId: string,
  status: OnboardingDocStatus,
  rejectionReason?: string | null
) {
  if (
    (status === "REJECTED" || status === "RESUBMISSION_REQUIRED") &&
    !rejectionReason?.trim()
  ) {
    throw new BadRequestError("Rejection reason is mandatory.");
  }

  const doc = await prisma.onboardingDocument.update({
    where: { id: docId },
    data: {
      status,
      rejectionReason: status === "VERIFIED" ? null : rejectionReason ?? null,
      verifiedAt: status === "VERIFIED" ? new Date() : null,
    },
  });
  await recalculateProgress(doc.onboardingId);

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "ONBOARDING_DOC_VERIFY",
    entityType: "OnboardingDocument",
    entityId: docId,
    summary: `Marked document ${doc.category} as ${status}`,
  });

  return doc;
}

export async function acknowledgePolicy(policyId: string) {
  const policy = await prisma.policyAcknowledgment.update({
    where: { id: policyId },
    data: { acknowledged: true, acknowledgedAt: new Date() },
  });
  await recalculateProgress(policy.onboardingId);
  return policy;
}

export async function activateOnboardedEmployee(
  actor: AuthenticatedUser,
  onboardingId: string
) {
  const ob = await prisma.employeeOnboarding.findUnique({
    where: { id: onboardingId },
    include: {
      tasks: { where: { isMandatory: true } },
      documents: { where: { isMandatory: true } },
      policies: true,
      employee: { select: { id: true, userId: true, firstName: true, lastName: true } },
    },
  });
  if (!ob) throw new NotFoundError("Onboarding record not found.");

  const incompleteTasks = ob.tasks.filter((t) => !t.isCompleted);
  const unverifiedDocs = ob.documents.filter((d) => d.status !== "VERIFIED");
  const unackPolicies = ob.policies.filter((p) => !p.acknowledged);

  if (incompleteTasks.length > 0 || unverifiedDocs.length > 0 || unackPolicies.length > 0) {
    throw new BadRequestError(
      `Cannot activate: ${incompleteTasks.length} mandatory tasks, ${unverifiedDocs.length} mandatory documents, and ${unackPolicies.length} policies remaining.`
    );
  }

  const updated = await prisma.$transaction(async (tx) => {
    const next = await tx.employeeOnboarding.update({
      where: { id: onboardingId },
      data: {
        status: "COMPLETED",
        progressPercent: 100,
        completedAt: new Date(),
        activatedAt: new Date(),
        activatedByUserId: actor.id,
      },
    });

    await tx.employee.update({
      where: { id: ob.employeeId },
      data: { employmentStatus: "ACTIVE", isActive: true },
    });

    return next;
  });

  if (ob.employee.userId) {
    await sendNotification({
      userId: ob.employee.userId,
      type: "EMPLOYEE_ACTIVATED",
      title: "Onboarding Completed & Account Activated",
      message: "Your onboarding is complete and your employee account is active.",
      linkUrl: `/dashboard`,
    });
  }

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "ONBOARDING_ACTIVATE",
    entityType: "EmployeeOnboarding",
    entityId: onboardingId,
    summary: `Activated employee ${ob.employee.firstName} ${ob.employee.lastName}`,
  });

  return updated;
}
