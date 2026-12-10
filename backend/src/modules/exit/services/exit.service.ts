import { isFullAccessRole } from "@/types/auth";
import { prisma } from "@/lib/db/prisma";
import { recordAuditLog } from "@/modules/audit/services/audit.service";
import { sendNotification } from "@/modules/notifications/services/notification.service";
import { getPrimaryCompany } from "@/repositories/company.repository";
import { listActiveSubordinateIds } from "@/repositories/employee.repository";
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from "@/utils/errors";
import type { AuthenticatedUser } from "@/types/auth";
import type { ClearanceStatus, ResignationStatus } from "@/generated/prisma/client";

export async function getExitDashboard(actor: AuthenticatedUser) {
  const company = await getPrimaryCompany();
  if (!company) throw new NotFoundError("Company not found.");

  const where: Record<string, unknown> = { companyId: company.id };
  if (actor.role === "EMPLOYEE") {
    where.employeeId = actor.employeeId ?? "";
  } else if (actor.role === "MANAGER" && actor.employeeId) {
    const subs = await listActiveSubordinateIds(actor.employeeId);
    where.employeeId = { in: [actor.employeeId, ...subs] };
  }

  const resignations = await prisma.resignationRequest.findMany({
    where,
    select: { status: true },
  });

  return {
    totalResignations: resignations.length,
    pendingApproval: resignations.filter(
      (r) => r.status === "SUBMITTED" || r.status === "MANAGER_APPROVED"
    ).length,
    servingNotice: resignations.filter((r) => r.status === "HR_APPROVED").length,
    completedExits: resignations.filter((r) => r.status === "COMPLETED").length,
    withdrawn: resignations.filter((r) => r.status === "WITHDRAWN").length,
  };
}

export async function listResignations(actor: AuthenticatedUser) {
  const company = await getPrimaryCompany();
  if (!company) throw new NotFoundError("Company not found.");

  const where: Record<string, unknown> = { companyId: company.id };
  if (actor.role === "EMPLOYEE") {
    where.employeeId = actor.employeeId ?? "";
  } else if (actor.role === "MANAGER" && actor.employeeId) {
    const subs = await listActiveSubordinateIds(actor.employeeId);
    where.employeeId = { in: [actor.employeeId, ...subs] };
  }

  return prisma.resignationRequest.findMany({
    where,
    include: {
      employee: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          employeeCode: true,
          department: { select: { name: true } },
        },
      },
      clearanceTasks: true,
      settlement: true,
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function submitResignation(
  actor: AuthenticatedUser,
  input: {
    resignationDate: string;
    proposedLastDay: string;
    noticePeriodDays: number;
    reason: string;
    comments?: string | null;
  }
) {
  if (!actor.employeeId) {
    throw new ForbiddenError("Only employees can submit resignations.");
  }
  const company = await getPrimaryCompany();
  if (!company) throw new NotFoundError("Company not found.");

  const active = await prisma.resignationRequest.findFirst({
    where: {
      employeeId: actor.employeeId,
      status: { in: ["SUBMITTED", "MANAGER_APPROVED", "HR_APPROVED"] },
    },
  });
  if (active) {
    throw new ConflictError("You already have an active resignation request.");
  }

  const req = await prisma.resignationRequest.create({
    data: {
      companyId: company.id,
      employeeId: actor.employeeId,
      resignationDate: new Date(input.resignationDate),
      proposedLastDay: new Date(input.proposedLastDay),
      noticePeriodDays: input.noticePeriodDays,
      reason: input.reason.trim(),
      comments: input.comments ?? null,
      status: "SUBMITTED",
      clearanceTasks: {
        create: [
          { department: "IT", title: "Return laptop & revoke system access" },
          { department: "HR", title: "Exit interview & ID card return" },
          { department: "FINANCE", title: "Clearance of advances & expenses" },
          { department: "MANAGER", title: "Project & task knowledge handover" },
        ],
      },
    },
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "RESIGNATION_SUBMIT",
    entityType: "ResignationRequest",
    entityId: req.id,
    summary: `Submitted resignation (${input.reason})`,
  });

  return req;
}

export async function reviewResignation(
  actor: AuthenticatedUser,
  id: string,
  action: "MANAGER_APPROVED" | "HR_APPROVED" | "REJECTED",
  rejectionReason?: string | null,
  approvedLastDay?: string | null
) {
  if (action === "REJECTED" && !rejectionReason?.trim()) {
    throw new BadRequestError("Rejection reason is mandatory.");
  }
  const req = await prisma.resignationRequest.findUnique({
    where: { id },
    include: { employee: { select: { id: true, userId: true } } },
  });
  if (!req) throw new NotFoundError("Resignation request not found.");
  if (req.employeeId === actor.employeeId && !isFullAccessRole(actor.role)) {
    throw new ForbiddenError("You cannot approve or reject your own resignation.");
  }

  const updated = await prisma.resignationRequest.update({
    where: { id },
    data: {
      status: action as ResignationStatus,
      rejectionReason: action === "REJECTED" ? rejectionReason ?? null : null,
      approvedLastDay: approvedLastDay
        ? new Date(approvedLastDay)
        : action === "HR_APPROVED"
          ? req.proposedLastDay
          : null,
    },
  });

  if (req.employee.userId) {
    await sendNotification({
      userId: req.employee.userId,
      type: "RESIGNATION_DECISION",
      title: `Resignation ${action.replace("_", " ")}`,
      message: `Your resignation status is now ${action.replace("_", " ")}.`,
      linkUrl: `/exit`,
    });
  }

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "RESIGNATION_REVIEW",
    entityType: "ResignationRequest",
    entityId: id,
    summary: `Marked resignation as ${action}`,
  });

  return updated;
}

export async function withdrawResignation(
  actor: AuthenticatedUser,
  id: string,
  withdrawalReason: string
) {
  const req = await prisma.resignationRequest.findUnique({ where: { id } });
  if (!req) throw new NotFoundError("Resignation request not found.");
  if (req.employeeId !== actor.employeeId && !isFullAccessRole(actor.role)) {
    throw new ForbiddenError("You can only withdraw your own resignation.");
  }
  if (req.status === "COMPLETED" || req.status === "WITHDRAWN") {
    throw new BadRequestError("Cannot withdraw a completed or already withdrawn resignation.");
  }

  const updated = await prisma.resignationRequest.update({
    where: { id },
    data: { status: "WITHDRAWN", withdrawalReason },
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "RESIGNATION_WITHDRAW",
    entityType: "ResignationRequest",
    entityId: id,
    summary: `Withdrew resignation: ${withdrawalReason}`,
  });

  return updated;
}

export async function updateClearanceTask(
  actor: AuthenticatedUser,
  taskId: string,
  status: ClearanceStatus,
  remarks?: string | null
) {
  if (status === "WAIVED" && !remarks?.trim()) {
    throw new BadRequestError("A reason is mandatory when waiving a clearance task.");
  }

  const task = await prisma.exitClearanceTask.update({
    where: { id: taskId },
    data: {
      status,
      remarks: remarks ?? null,
      completedAt:
        status === "COMPLETED" || status === "WAIVED" ? new Date() : null,
    },
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "EXIT_CLEARANCE_UPDATE",
    entityType: "ExitClearanceTask",
    entityId: taskId,
    summary: `Updated clearance task '${task.title}' to ${status}`,
  });

  return task;
}

export async function upsertFinalSettlement(
  actor: AuthenticatedUser,
  resignationId: string,
  input: {
    totalEarnings: number;
    totalDeduct: number;
    paymentRef?: string | null;
    markPaid: boolean;
  }
) {
  const netPayable = Number((input.totalEarnings - input.totalDeduct).toFixed(2));
  const settlement = await prisma.finalSettlement.upsert({
    where: { resignationId },
    create: {
      resignationId,
      totalEarnings: input.totalEarnings,
      totalDeduct: input.totalDeduct,
      netPayable,
      status: input.markPaid ? "PAID" : "APPROVED",
      paymentRef: input.paymentRef ?? null,
      paidAt: input.markPaid ? new Date() : null,
    },
    update: {
      totalEarnings: input.totalEarnings,
      totalDeduct: input.totalDeduct,
      netPayable,
      status: input.markPaid ? "PAID" : "APPROVED",
      paymentRef: input.paymentRef ?? null,
      paidAt: input.markPaid ? new Date() : null,
    },
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "SETTLEMENT_APPROVE",
    entityType: "FinalSettlement",
    entityId: settlement.id,
    summary: `Processed final settlement (Net: ${netPayable}, Status: ${settlement.status})`,
  });

  return settlement;
}

export async function completeEmployeeExit(
  actor: AuthenticatedUser,
  resignationId: string
) {
  const req = await prisma.resignationRequest.findUnique({
    where: { id: resignationId },
    include: {
      clearanceTasks: true,
      employee: { select: { id: true, firstName: true, lastName: true } },
    },
  });
  if (!req) throw new NotFoundError("Resignation request not found.");

  const pendingTasks = req.clearanceTasks.filter(
    (t) => t.status !== "COMPLETED" && t.status !== "WAIVED"
  );
  if (pendingTasks.length > 0) {
    throw new BadRequestError(
      `Cannot complete exit: ${pendingTasks.length} clearance tasks are still pending.`
    );
  }

  const updated = await prisma.$transaction(async (tx) => {
    const next = await tx.resignationRequest.update({
      where: { id: resignationId },
      data: { status: "COMPLETED", exitedAt: new Date() },
    });

    await tx.employee.update({
      where: { id: req.employeeId },
      data: { employmentStatus: "RESIGNED", isActive: false },
    });

    return next;
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "EMPLOYEE_EXITED",
    entityType: "ResignationRequest",
    entityId: resignationId,
    summary: `Completed exit for ${req.employee.firstName} ${req.employee.lastName}`,
  });

  return updated;
}
