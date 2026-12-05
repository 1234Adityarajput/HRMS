import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db/prisma";
import { assertPermission, PERMISSIONS } from "@/lib/permissions/rbac";
import { recordAuditLog } from "@/modules/audit/services/audit.service";
import type { RequestMetadata } from "@/modules/auth/services/auth.service";
import {
  createDesignationSchema,
  designationListQuerySchema,
  updateDesignationSchema,
  updateDesignationStatusSchema,
  type CreateDesignationInput,
  type DesignationListQuery,
  type UpdateDesignationInput,
} from "@/modules/designations/schemas/designation.schema";
import { getPrimaryCompany } from "@/repositories/company.repository";
import {
  countActiveEmployeesInDesignation,
  findDesignationById,
  queryDesignations,
} from "@/repositories/designation.repository";
import type { AuthenticatedUser } from "@/types/auth";
import {
  BadRequestError,
  ConflictError,
  NotFoundError,
} from "@/utils/errors";
import { buildPaginationMeta, normalizePagination } from "@/utils/pagination";
import {
  buildCaseInsensitiveSearchFilter,
  normalizeSearchTerm,
  resolveAllowedSortField,
  resolveSortOrder,
} from "@/utils/search-filter";

export async function listDesignations(
  actor: AuthenticatedUser,
  rawQuery: Partial<DesignationListQuery>
) {
  assertPermission(actor.role, PERMISSIONS.DESIGNATION_READ);
  const query = designationListQuerySchema.parse(rawQuery);
  const pagination = normalizePagination(query.page, query.pageSize);
  const search = normalizeSearchTerm(query.search);
  const sortField = resolveAllowedSortField(
    query.sortBy,
    ["createdAt", "title", "code", "level"] as const,
    "level"
  );
  const sortOrder = resolveSortOrder(query.sortOrder, "asc");

  const searchFilter = buildCaseInsensitiveSearchFilter(search, [
    "title",
    "code",
  ]);

  const where: Prisma.DesignationWhereInput = {
    ...(query.departmentId ? { departmentId: query.departmentId } : {}),
    ...(query.isActive !== undefined ? { isActive: query.isActive } : {}),
    ...(searchFilter ?? {}),
  };

  const [items, totalItems] = await queryDesignations({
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

export async function getDesignationDetail(
  actor: AuthenticatedUser,
  designationId: string
) {
  assertPermission(actor.role, PERMISSIONS.DESIGNATION_READ);
  const designation = await findDesignationById(designationId);
  if (!designation) {
    throw new NotFoundError("Designation not found");
  }
  return designation;
}

export async function createDesignation(
  actor: AuthenticatedUser,
  rawInput: CreateDesignationInput,
  meta: RequestMetadata = {}
) {
  assertPermission(actor.role, PERMISSIONS.DESIGNATION_MANAGE);
  const input = createDesignationSchema.parse(rawInput);

  const company = await getPrimaryCompany();
  if (!company) {
    throw new BadRequestError("Company record not found");
  }

  const duplicate = await prisma.designation.findUnique({
    where: {
      companyId_code: { companyId: company.id, code: input.code },
    },
    select: { id: true },
  });
  if (duplicate) {
    throw new ConflictError(`Designation code ${input.code} already exists.`);
  }

  const created = await prisma.designation.create({
    data: {
      companyId: company.id,
      departmentId: input.departmentId ?? null,
      reportingDesignationId: input.reportingDesignationId ?? null,
      employmentCategory: input.employmentCategory ?? null,
      title: input.title,
      code: input.code,
      level: input.level,
      description: input.description ?? null,
    },
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "CREATE",
    entityType: "Designation",
    entityId: created.id,
    summary: `Created designation ${created.title} (${created.code})`,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });

  return findDesignationById(created.id);
}

export async function updateDesignation(
  actor: AuthenticatedUser,
  designationId: string,
  rawInput: UpdateDesignationInput,
  meta: RequestMetadata = {}
) {
  assertPermission(actor.role, PERMISSIONS.DESIGNATION_MANAGE);
  const input = updateDesignationSchema.parse(rawInput);

  const existing = await findDesignationById(designationId);
  if (!existing) {
    throw new NotFoundError("Designation not found");
  }

  if (input.reportingDesignationId === designationId) {
    throw new BadRequestError("A designation cannot report to itself.");
  }

  const duplicate = await prisma.designation.findFirst({
    where: {
      companyId: existing.companyId,
      code: input.code,
      id: { not: designationId },
    },
    select: { id: true },
  });
  if (duplicate) {
    throw new ConflictError(`Designation code ${input.code} already exists.`);
  }

  await prisma.designation.update({
    where: { id: designationId },
    data: {
      departmentId: input.departmentId ?? null,
      reportingDesignationId: input.reportingDesignationId ?? null,
      employmentCategory: input.employmentCategory ?? null,
      title: input.title,
      code: input.code,
      level: input.level,
      description: input.description ?? null,
    },
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "UPDATE",
    entityType: "Designation",
    entityId: designationId,
    summary: `Updated designation ${input.title} (${input.code})`,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });

  return findDesignationById(designationId);
}

export async function updateDesignationStatus(
  actor: AuthenticatedUser,
  designationId: string,
  rawInput: { isActive: boolean },
  meta: RequestMetadata = {}
) {
  assertPermission(actor.role, PERMISSIONS.DESIGNATION_MANAGE);
  const { isActive } = updateDesignationStatusSchema.parse(rawInput);

  const existing = await findDesignationById(designationId);
  if (!existing) {
    throw new NotFoundError("Designation not found");
  }

  if (!isActive) {
    const activeCount = await countActiveEmployeesInDesignation(designationId);
    if (activeCount > 0) {
      throw new ConflictError(
        `Cannot deactivate designation while ${activeCount} active employee(s) hold this designation. Reassign employees first.`
      );
    }
  }

  await prisma.designation.update({
    where: { id: designationId },
    data: { isActive },
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: isActive ? "ACTIVATE" : "DEACTIVATE",
    entityType: "Designation",
    entityId: designationId,
    summary: `${isActive ? "Activated" : "Deactivated"} designation ${existing.title} (${existing.code})`,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });

  return findDesignationById(designationId);
}
