import { prisma } from "@/lib/db/prisma";

export async function findUserForAuthentication(email: string) {
  return prisma.user.findUnique({
    where: { email },
    select: {
      id: true,
      email: true,
      name: true,
      passwordHash: true,
      status: true,
      mustChangePassword: true,
      role: {
        select: {
          code: true,
        },
      },
      employee: {
        select: {
          id: true,
        },
      },
    },
  });
}

export async function findActiveUserByEmail(email: string) {
  return prisma.user.findUnique({
    where: { email },
    select: {
      id: true,
      email: true,
      status: true,
      role: { select: { code: true } },
    },
  });
}

export async function updateUserLastLogin(userId: string) {
  return prisma.user.update({
    where: { id: userId },
    data: { lastLoginAt: new Date() },
  });
}

export async function countAdminUsers(): Promise<number> {
  return prisma.user.count({
    where: { role: { code: { in: ["SUPER_ADMIN", "ADMIN"] } } },
  });
}
