import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db/prisma";
import { assertPermission, PERMISSIONS } from "@/lib/permissions/rbac";
import { recordAuditLog } from "@/modules/audit/services/audit.service";
import type { RequestMetadata } from "@/modules/auth/services/auth.service";
import {
  createDepartmentSchema,
  departmentListQuerySchema,
  updateDepartmentSchema,
  updateDepartmentStatusSchema,
  type CreateDepartmentInput,
  type DepartmentListQuery,
  type UpdateDepartmentInput,
} from "@/modules/departments/schemas/department.schema";
import { getPrimaryCompany } from "@/repositories/company.repository";
import {
  countActiveEmployeesInDepartment,
  findDepartmentById,
  queryDepartments,
} from "@/repositories/department.repository";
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

export async function listDepartments(
  actor: AuthenticatedUser,
  rawQuery: Partial<DepartmentListQuery>
) {
  assertPermission(actor.role, PERMISSIONS.DEPARTMENT_READ);
  const query = departmentListQuerySchema.parse(rawQuery);
  const pagination = normalizePagination(query.page, query.pageSize);
  const search = normalizeSearchTerm(query.search);
  const sortField = resolveAllowedSortField(
    query.sortBy,
    ["createdAt", "name", "code"] as const,
    "name"
  );
  const sortOrder = resolveSortOrder(query.sortOrder, "asc");

  const searchFilter = buildCaseInsensitiveSearchFilter(search, [
    "name",
    "code",
  ]);

  const where: Prisma.DepartmentWhereInput = {
    ...(query.isActive !== undefined ? { isActive: query.isActive } : {}),
    ...(query.branchId ? { branchId: query.branchId } : {}),
    ...(searchFilter ?? {}),
  };

  const [items, totalItems] = await queryDepartments({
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

export async function getDepartmentDetail(
  actor: AuthenticatedUser,
  departmentId: string
) {
  assertPermission(actor.role, PERMISSIONS.DEPARTMENT_READ);
  const department = await findDepartmentById(departmentId);
  if (!department) {
    throw new NotFoundError("Department not found");
  }
  return department;
}

export async function createDepartment(
  actor: AuthenticatedUser,
  rawInput: CreateDepartmentInput,
  meta: RequestMetadata = {}
) {
  assertPermission(actor.role, PERMISSIONS.DEPARTMENT_MANAGE);
  const input = createDepartmentSchema.parse(rawInput);

  const company = await getPrimaryCompany();
  if (!company) {
    throw new BadRequestError("Company record not found");
  }

  const existing = await prisma.department.findUnique({
    where: {
      companyId_code: { companyId: company.id, code: input.code },
    },
    select: { id: true },
  });
  if (existing) {
    throw new ConflictError(`Department code ${input.code} already exists.`);
  }

  const created = await prisma.department.create({
    data: {
      companyId: company.id,
      name: input.name,
      code: input.code,
      description: input.description ?? null,
      branchId: input.branchId ?? null,
      parentDepartmentId: input.parentDepartmentId ?? null,
      headEmployeeId: input.headEmployeeId ?? null,
      costCenterId: input.costCenterId ?? null,
      annualBudget: input.annualBudget ?? null,
    },
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "CREATE",
    entityType: "Department",
    entityId: created.id,
    summary: `Created department ${created.name} (${created.code})`,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });

  return findDepartmentById(created.id);
}

export async function updateDepartment(
  actor: AuthenticatedUser,
  departmentId: string,
  rawInput: UpdateDepartmentInput,
  meta: RequestMetadata = {}
) {
  assertPermission(actor.role, PERMISSIONS.DEPARTMENT_MANAGE);
  const input = updateDepartmentSchema.parse(rawInput);

  const existing = await findDepartmentById(departmentId);
  if (!existing) {
    throw new NotFoundError("Department not found");
  }

  if (input.parentDepartmentId === departmentId) {
    throw new BadRequestError("A department cannot be its own parent.");
  }

  if (input.parentDepartmentId) {
    const allDepts = await prisma.department.findMany({
      where: { companyId: existing.companyId },
      select: { id: true, parentDepartmentId: true },
    });
    const parentMap = new Map(allDepts.map((d) => [d.id, d.parentDepartmentId]));
    let cursor: string | null | undefined = input.parentDepartmentId;
    const seen = new Set<string>();
    while (cursor) {
      if (cursor === departmentId) {
        throw new ConflictError("Circular sub-department hierarchy detected.");
      }
      if (seen.has(cursor)) break;
      seen.add(cursor);
      cursor = parentMap.get(cursor);
    }
  }

  const duplicate = await prisma.department.findFirst({
    where: {
      companyId: existing.companyId,
      code: input.code,
      id: { not: departmentId },
    },
    select: { id: true },
  });
  if (duplicate) {
    throw new ConflictError(`Department code ${input.code} already exists.`);
  }

  await prisma.department.update({
    where: { id: departmentId },
    data: {
      name: input.name,
      code: input.code,
      description: input.description ?? null,
      branchId: input.branchId ?? null,
      parentDepartmentId: input.parentDepartmentId ?? null,
      headEmployeeId: input.headEmployeeId ?? null,
      costCenterId: input.costCenterId ?? null,
      annualBudget: input.annualBudget ?? null,
    },
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "UPDATE",
    entityType: "Department",
    entityId: departmentId,
    summary: `Updated department ${input.name} (${input.code})`,
    metadata: { headEmployeeId: input.headEmployeeId ?? null },
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });

  return findDepartmentById(departmentId);
}

export async function updateDepartmentStatus(
  actor: AuthenticatedUser,
  departmentId: string,
  rawInput: { isActive: boolean },
  meta: RequestMetadata = {}
) {
  assertPermission(actor.role, PERMISSIONS.DEPARTMENT_MANAGE);
  const { isActive } = updateDepartmentStatusSchema.parse(rawInput);

  const existing = await findDepartmentById(departmentId);
  if (!existing) {
    throw new NotFoundError("Department not found");
  }

  if (!isActive) {
    const activeEmployeeCount =
      await countActiveEmployeesInDepartment(departmentId);
    if (activeEmployeeCount > 0) {
      throw new ConflictError(
        `Cannot deactivate department while ${activeEmployeeCount} active employee(s) are assigned. Reassign employees first.`
      );
    }
  }

  await prisma.department.update({
    where: { id: departmentId },
    data: { isActive },
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: isActive ? "ACTIVATE" : "DEACTIVATE",
    entityType: "Department",
    entityId: departmentId,
    summary: `${isActive ? "Activated" : "Deactivated"} department ${existing.name} (${existing.code})`,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });

  return findDepartmentById(departmentId);
}
