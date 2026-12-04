import { prisma } from "@/lib/db/prisma";
import type {
  AuditAction,
  LoginStatus,
  Prisma,
  SystemRole,
} from "@/generated/prisma/client";

export interface CreateAuditLogRecord {
  actorUserId?: string | null;
  actorEmail?: string | null;
  actorRole?: SystemRole | null;
  action: AuditAction;
  entityType: string;
  entityId?: string | null;
  summary: string;
  metadata?: Prisma.InputJsonValue;
  ipAddress?: string | null;
  userAgent?: string | null;
}

export interface CreateLoginActivityRecord {
  userId?: string | null;
  email: string;
  status: LoginStatus;
  ipAddress?: string | null;
  userAgent?: string | null;
  failureReason?: string | null;
}

export async function insertAuditLog(data: CreateAuditLogRecord) {
  return prisma.auditLog.create({
    data: {
      actorUserId: data.actorUserId ?? null,
      actorEmail: data.actorEmail ?? null,
      actorRole: data.actorRole ?? null,
      action: data.action,
      entityType: data.entityType,
      entityId: data.entityId ?? null,
      summary: data.summary,
      metadata: data.metadata,
      ipAddress: data.ipAddress ?? null,
      userAgent: data.userAgent ?? null,
    },
  });
}

export async function insertLoginActivity(data: CreateLoginActivityRecord) {
  return prisma.loginActivity.create({
    data: {
      userId: data.userId ?? null,
      email: data.email,
      status: data.status,
      ipAddress: data.ipAddress ?? null,
      userAgent: data.userAgent ?? null,
      failureReason: data.failureReason ?? null,
    },
  });
}

export async function queryAuditLogs(params: {
  where: Prisma.AuditLogWhereInput;
  orderBy: Prisma.AuditLogOrderByWithRelationInput;
  skip: number;
  take: number;
}) {
  return Promise.all([
    prisma.auditLog.findMany({
      where: params.where,
      orderBy: params.orderBy,
      skip: params.skip,
      take: params.take,
      select: {
        id: true,
        actorUserId: true,
        actorEmail: true,
        actorRole: true,
        action: true,
        entityType: true,
        entityId: true,
        summary: true,
        ipAddress: true,
        createdAt: true,
      },
    }),
    prisma.auditLog.count({ where: params.where }),
  ]);
}
