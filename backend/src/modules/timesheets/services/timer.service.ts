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

export async function getActiveTimer(actor: AuthenticatedUser) {
  if (!actor.employeeId) return null;
  return prisma.timeSession.findFirst({
    where: {
      employeeId: actor.employeeId,
      status: { in: ["RUNNING", "PAUSED"] },
    },
    include: {
      project: { select: { id: true, code: true, name: true } },
      task: { select: { id: true, taskKey: true, title: true } },
    },
  });
}

export async function startTimer(
  actor: AuthenticatedUser,
  input: { projectId: string; taskId?: string | null; description?: string | null }
) {
  if (!actor.employeeId) {
    throw new ForbiddenError("Only employees can start a timer.");
  }
  const company = await getPrimaryCompany();
  if (!company) throw new NotFoundError("Company not found.");

  const existing = await prisma.timeSession.findFirst({
    where: {
      employeeId: actor.employeeId,
      status: { in: ["RUNNING", "PAUSED"] },
    },
  });
  if (existing) {
    throw new ConflictError("You already have an active timer running or paused.");
  }

  const now = new Date();
  const session = await prisma.timeSession.create({
    data: {
      companyId: company.id,
      employeeId: actor.employeeId,
      projectId: input.projectId,
      taskId: input.taskId ?? null,
      description: input.description ?? null,
      status: "RUNNING",
      startedAt: now,
      lastResumedAt: now,
      elapsedSeconds: 0,
    },
    include: {
      project: { select: { id: true, code: true, name: true } },
      task: { select: { id: true, taskKey: true, title: true } },
    },
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "TIME_SESSION_START",
    entityType: "TimeSession",
    entityId: session.id,
    summary: `Started timer on project ${session.project.code}`,
  });

  return session;
}

export async function pauseTimer(actor: AuthenticatedUser, sessionId: string) {
  const session = await prisma.timeSession.findUnique({
    where: { id: sessionId },
  });
  if (!session || session.employeeId !== actor.employeeId) {
    throw new NotFoundError("Active timer session not found.");
  }
  if (session.status !== "RUNNING") {
    throw new BadRequestError("Timer is not currently running.");
  }

  const now = new Date();
  const deltaSec = session.lastResumedAt
    ? Math.max(0, Math.floor((now.getTime() - session.lastResumedAt.getTime()) / 1000))
    : 0;

  return prisma.timeSession.update({
    where: { id: sessionId },
    data: {
      status: "PAUSED",
      pausedAt: now,
      elapsedSeconds: session.elapsedSeconds + deltaSec,
    },
    include: {
      project: { select: { id: true, code: true, name: true } },
      task: { select: { id: true, taskKey: true, title: true } },
    },
  });
}

export async function resumeTimer(actor: AuthenticatedUser, sessionId: string) {
  const session = await prisma.timeSession.findUnique({
    where: { id: sessionId },
  });
  if (!session || session.employeeId !== actor.employeeId) {
    throw new NotFoundError("Paused timer session not found.");
  }
  if (session.status !== "PAUSED") {
    throw new BadRequestError("Timer is not paused.");
  }

  return prisma.timeSession.update({
    where: { id: sessionId },
    data: {
      status: "RUNNING",
      lastResumedAt: new Date(),
    },
    include: {
      project: { select: { id: true, code: true, name: true } },
      task: { select: { id: true, taskKey: true, title: true } },
    },
  });
}

export async function stopTimer(actor: AuthenticatedUser, sessionId: string) {
  const session = await prisma.timeSession.findUnique({
    where: { id: sessionId },
    include: { project: { select: { code: true } } },
  });
  if (!session || session.employeeId !== actor.employeeId) {
    throw new NotFoundError("Timer session not found.");
  }
  if (session.status !== "RUNNING" && session.status !== "PAUSED") {
    throw new BadRequestError("Timer is already stopped.");
  }

  const now = new Date();
  const extraSec =
    session.status === "RUNNING" && session.lastResumedAt
      ? Math.max(0, Math.floor((now.getTime() - session.lastResumedAt.getTime()) / 1000))
      : 0;
  const totalSeconds = Math.max(60, session.elapsedSeconds + extraSec);
  const totalHours = Number((totalSeconds / 3600).toFixed(2));

  const workDate = new Date(session.startedAt);
  workDate.setUTCHours(0, 0, 0, 0);

  const result = await prisma.$transaction(async (tx) => {
    const entry = await tx.timesheetEntry.create({
      data: {
        companyId: session.companyId,
        employeeId: session.employeeId,
        projectId: session.projectId,
        taskId: session.taskId,
        workDate,
        startTime: session.startedAt,
        endTime: now,
        breakMinutes: 0,
        totalHours,
        isOvertime: false,
        isBillable: true,
        source: "TIMER",
        description: session.description,
        status: "DRAFT",
      },
    });

    const updatedSession = await tx.timeSession.update({
      where: { id: sessionId },
      data: {
        status: "COMPLETED",
        stoppedAt: now,
        elapsedSeconds: totalSeconds,
        entryId: entry.id,
      },
    });

    return { session: updatedSession, entry };
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "TIME_SESSION_STOP",
    entityType: "TimeSession",
    entityId: sessionId,
    summary: `Stopped timer on ${session.project.code} (${totalHours}h logged)`,
  });

  return result;
}
