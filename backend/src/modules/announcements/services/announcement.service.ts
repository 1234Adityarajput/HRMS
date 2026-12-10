import { isFullAccessRole } from "@/types/auth";
import { prisma } from "@/lib/db/prisma";
import { recordAuditLog } from "@/modules/audit/services/audit.service";
import { sendNotification } from "@/modules/notifications/services/notification.service";
import { getPrimaryCompany } from "@/repositories/company.repository";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from "@/utils/errors";
import type { AuthenticatedUser } from "@/types/auth";
import type {
  AnnouncementPriority,
  AnnouncementStatus,
} from "@/generated/prisma/client";

export async function getAnnouncementDashboard() {
  const company = await getPrimaryCompany();
  if (!company) throw new NotFoundError("Company not found.");

  const [announcements, totalReads, totalAcks] = await Promise.all([
    prisma.announcement.findMany({
      where: { companyId: company.id },
      select: { status: true },
    }),
    prisma.announcementRead.count({
      where: { announcement: { companyId: company.id } },
    }),
    prisma.announcementAcknowledgement.count({
      where: { announcement: { companyId: company.id } },
    }),
  ]);

  return {
    total: announcements.length,
    published: announcements.filter((a) => a.status === "PUBLISHED").length,
    draft: announcements.filter((a) => a.status === "DRAFT").length,
    scheduled: announcements.filter((a) => a.status === "SCHEDULED").length,
    expired: announcements.filter((a) => a.status === "EXPIRED").length,
    totalReads,
    totalAcks,
  };
}

export async function listAnnouncementCategories() {
  const company = await getPrimaryCompany();
  if (!company) throw new NotFoundError("Company not found.");
  return prisma.announcementCategory.findMany({
    where: { companyId: company.id, isActive: true },
    orderBy: { name: "asc" },
  });
}

export async function createAnnouncementCategory(input: {
  name: string;
  description?: string | null;
}) {
  const company = await getPrimaryCompany();
  if (!company) throw new NotFoundError("Company not found.");

  const existing = await prisma.announcementCategory.findUnique({
    where: {
      companyId_name: { companyId: company.id, name: input.name.trim() },
    },
  });
  if (existing) {
    throw new ConflictError(`Category '${input.name}' already exists.`);
  }

  return prisma.announcementCategory.create({
    data: {
      companyId: company.id,
      name: input.name.trim(),
      description: input.description ?? null,
    },
  });
}

export async function listAnnouncements(actor: AuthenticatedUser) {
  const company = await getPrimaryCompany();
  if (!company) throw new NotFoundError("Company not found.");

  const now = new Date();
  const where: Record<string, unknown> = { companyId: company.id };

  if (!isFullAccessRole(actor.role)) {
    where.status = "PUBLISHED";
    where.OR = [{ expiresAt: null }, { expiresAt: { gt: now } }];
  }

  return prisma.announcement.findMany({
    where,
    include: {
      category: { select: { id: true, name: true } },
      _count: { select: { reads: true, acknowledgements: true } },
      ...(actor.employeeId
        ? {
            reads: {
              where: { employeeId: actor.employeeId },
              select: { id: true },
            },
            acknowledgements: {
              where: { employeeId: actor.employeeId },
              select: { id: true },
            },
          }
        : {}),
    },
    orderBy: [{ priority: "desc" }, { createdAt: "desc" }],
  });
}

export async function createAnnouncement(
  actor: AuthenticatedUser,
  input: {
    categoryId?: string | null;
    title: string;
    content: string;
    priority: AnnouncementPriority;
    status: "DRAFT" | "SCHEDULED" | "PUBLISHED";
    targetRole?: string | null;
    targetDeptId?: string | null;
    requiresAck: boolean;
    publishAt?: string | null;
    expiresAt?: string | null;
  }
) {
  const company = await getPrimaryCompany();
  if (!company) throw new NotFoundError("Company not found.");

  const announcement = await prisma.announcement.create({
    data: {
      companyId: company.id,
      categoryId: input.categoryId ?? null,
      title: input.title.trim(),
      content: input.content.trim(),
      priority: input.priority,
      status: input.status as AnnouncementStatus,
      targetRole: input.targetRole ?? null,
      targetDeptId: input.targetDeptId ?? null,
      requiresAck: input.requiresAck,
      publishAt: input.publishAt ? new Date(input.publishAt) : null,
      expiresAt: input.expiresAt ? new Date(input.expiresAt) : null,
      publishedAt: input.status === "PUBLISHED" ? new Date() : null,
      createdByUserId: actor.id,
    },
  });

  if (input.status === "PUBLISHED") {
    const employees = await prisma.employee.findMany({
      where: {
        companyId: company.id,
        isActive: true,
        userId: { not: null },
        ...(input.targetDeptId ? { departmentId: input.targetDeptId } : {}),
      },
      select: { userId: true },
    });
    for (const emp of employees) {
      if (emp.userId && emp.userId !== actor.id) {
        await sendNotification({
          userId: emp.userId,
          type: "ANNOUNCEMENT_PUBLISHED",
          title: announcement.title,
          message: announcement.content.slice(0, 140),
          linkUrl: `/announcements`,
        });
      }
    }
  }

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action:
      input.status === "PUBLISHED"
        ? "ANNOUNCEMENT_PUBLISH"
        : "ANNOUNCEMENT_CREATE",
    entityType: "Announcement",
    entityId: announcement.id,
    summary: `${input.status} announcement: ${announcement.title}`,
  });

  return announcement;
}

export async function markAnnouncementRead(
  actor: AuthenticatedUser,
  announcementId: string
) {
  if (!actor.employeeId) {
    throw new ForbiddenError("Only employees can mark announcements read.");
  }
  return prisma.announcementRead.upsert({
    where: {
      announcementId_employeeId: {
        announcementId,
        employeeId: actor.employeeId,
      },
    },
    create: { announcementId, employeeId: actor.employeeId },
    update: {},
  });
}

export async function acknowledgeAnnouncement(
  actor: AuthenticatedUser,
  announcementId: string
) {
  if (!actor.employeeId) {
    throw new ForbiddenError("Only employees can acknowledge announcements.");
  }
  await markAnnouncementRead(actor, announcementId);
  return prisma.announcementAcknowledgement.upsert({
    where: {
      announcementId_employeeId: {
        announcementId,
        employeeId: actor.employeeId,
      },
    },
    create: { announcementId, employeeId: actor.employeeId },
    update: {},
  });
}

export async function getOrCreateNotificationPreferences(userId: string) {
  let pref = await prisma.notificationPreference.findUnique({
    where: { userId },
  });
  if (!pref) {
    pref = await prisma.notificationPreference.create({
      data: { userId },
    });
  }
  return pref;
}

export async function updateNotificationPreferences(
  userId: string,
  input: {
    announcementsEnabled: boolean;
    leaveEnabled: boolean;
    attendanceEnabled: boolean;
    payrollEnabled: boolean;
    expenseEnabled: boolean;
    documentEnabled: boolean;
    projectTaskEnabled: boolean;
    performanceEnabled: boolean;
  }
) {
  return prisma.notificationPreference.upsert({
    where: { userId },
    create: { userId, ...input },
    update: input,
  });
}
