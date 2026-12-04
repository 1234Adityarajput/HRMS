import type { NotificationType, Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db/prisma";
import {
  insertNotification,
  listUserNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "@/repositories/notification.repository";

export async function sendNotification(params: {
  userId?: string | null;
  type: NotificationType;
  title: string;
  message: string;
  linkUrl?: string | null;
  metadata?: Prisma.InputJsonValue;
}): Promise<void> {
  if (!params.userId) return;
  try {
    await insertNotification({
      userId: params.userId,
      type: params.type,
      title: params.title,
      message: params.message,
      linkUrl: params.linkUrl,
      metadata: params.metadata,
    });
  } catch (error) {
    console.error(
      "[NOTIFICATION_WRITE_FAILED]",
      error instanceof Error ? error.message : "Unknown error"
    );
  }
}

export async function notifyAssignedManagersAndAdmins(params: {
  employeeId: string;
  type: NotificationType;
  title: string;
  message: string;
  linkUrl?: string;
}): Promise<void> {
  try {
    const [managers, admins] = await Promise.all([
      prisma.reportingManager.findMany({
        where: { employeeId: params.employeeId, isActive: true },
        select: {
          manager: { select: { userId: true } },
        },
      }),
      prisma.user.findMany({
        where: { role: { code: "ADMIN" }, status: "ACTIVE" },
        select: { id: true },
      }),
    ]);

    const userIds = new Set<string>();
    for (const m of managers) {
      if (m.manager.userId) userIds.add(m.manager.userId);
    }
    for (const a of admins) {
      userIds.add(a.id);
    }

    await Promise.all(
      Array.from(userIds).map((userId) =>
        sendNotification({
          userId,
          type: params.type,
          title: params.title,
          message: params.message,
          linkUrl: params.linkUrl,
        })
      )
    );
  } catch (error) {
    console.error(
      "[NOTIFICATION_BROADCAST_FAILED]",
      error instanceof Error ? error.message : "Unknown error"
    );
  }
}

export async function getNotificationsForUser(userId: string) {
  return listUserNotifications(userId, 25);
}

export async function readNotification(id: string, userId: string) {
  await markNotificationRead(id, userId);
  return listUserNotifications(userId, 25);
}

export async function readAllNotifications(userId: string) {
  await markAllNotificationsRead(userId);
  return listUserNotifications(userId, 25);
}
