import type { AuditAction, Prisma } from "@/generated/prisma/client";
import {
  insertAuditLog,
  insertLoginActivity,
  queryAuditLogs,
  type CreateAuditLogRecord,
  type CreateLoginActivityRecord,
} from "@/repositories/audit.repository";
import { buildPaginationMeta, normalizePagination } from "@/utils/pagination";
import {
  buildCaseInsensitiveSearchFilter,
  normalizeSearchTerm,
  resolveAllowedSortField,
  resolveSortOrder,
} from "@/utils/search-filter";

export async function recordAuditLog(
  input: CreateAuditLogRecord
): Promise<void> {
  try {
    await insertAuditLog(input);
  } catch (error) {
    console.error(
      "[AUDIT_LOG_WRITE_FAILED]",
      error instanceof Error ? error.message : "Unknown error"
    );
  }
}

export async function recordLoginActivity(
  input: CreateLoginActivityRecord
): Promise<void> {
  try {
    await insertLoginActivity(input);
  } catch (error) {
    console.error(
      "[LOGIN_ACTIVITY_WRITE_FAILED]",
      error instanceof Error ? error.message : "Unknown error"
    );
  }
}

export async function listAuditLogs(params: {
  page?: number;
  pageSize?: number;
  search?: string;
  action?: AuditAction;
  entityType?: string;
  sortBy?: string;
  sortOrder?: string;
}) {
  const pagination = normalizePagination(params.page, params.pageSize);
  const search = normalizeSearchTerm(params.search);
  const sortField = resolveAllowedSortField(
    params.sortBy,
    ["createdAt", "action", "entityType"] as const,
    "createdAt"
  );
  const sortOrder = resolveSortOrder(params.sortOrder, "desc");

  const searchFilter = buildCaseInsensitiveSearchFilter(search, [
    "actorEmail",
    "entityType",
    "summary",
  ]);

  const where: Prisma.AuditLogWhereInput = {
    ...(params.action ? { action: params.action } : {}),
    ...(params.entityType ? { entityType: params.entityType } : {}),
    ...(searchFilter ?? {}),
  };

  const [items, totalItems] = await queryAuditLogs({
    where,
    orderBy: { [sortField]: sortOrder },
    skip: pagination.skip,
    take: pagination.take,
  });

  return {
    items,
    pagination: buildPaginationMeta(
      pagination.page,
      pagination.pageSize,
      totalItems
    ),
  };
}
