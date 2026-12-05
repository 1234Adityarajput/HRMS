import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db/prisma";
import { assertPermission, PERMISSIONS } from "@/lib/permissions/rbac";
import { recordAuditLog } from "@/modules/audit/services/audit.service";
import type { RequestMetadata } from "@/modules/auth/services/auth.service";
import {
  branchListQuerySchema,
  updateBranchStatusSchema,
  updateCompanyProfileSchema,
  upsertBranchSchema,
  upsertCostCenterSchema,
} from "@/modules/org/schemas/org.schema";
import { getPrimaryCompany } from "@/repositories/company.repository";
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

// =============================================================================
// COMPANY PROFILE & ORG SETTINGS
// =============================================================================

export async function getCompanyProfileForActor(actor: AuthenticatedUser) {
  assertPermission(actor.role, PERMISSIONS.COMPANY_READ);
  const company = await getPrimaryCompany();
  if (!company) {
    throw new NotFoundError("Company record not found");
  }
  return company;
}

export async function updateCompanyProfileForAdmin(
  actor: AuthenticatedUser,
  rawInput: unknown,
  meta: RequestMetadata = {}
) {
  assertPermission(actor.role, PERMISSIONS.COMPANY_MANAGE);
  const input = updateCompanyProfileSchema.parse(rawInput);

  const company = await getPrimaryCompany();
  if (!company) {
    throw new BadRequestError("Company record not found");
  }

  const updated = await prisma.company.update({
    where: { id: company.id },
    data: {
      name: input.name,
      legalName: input.legalName ?? null,
      email: input.email || null,
      phone: input.phone ?? null,
      website: input.website ?? null,
      taxId: input.taxId ?? null,
      registrationNo: input.registrationNo ?? null,
      timezone: input.timezone,
      currency: input.currency,
      addressLine1: input.addressLine1 ?? null,
      addressLine2: input.addressLine2 ?? null,
      city: input.city ?? null,
      state: input.state ?? null,
      country: input.country ?? null,
      postalCode: input.postalCode ?? null,
      requireTransferApproval: input.requireTransferApproval,
      allowMultiTeamMembership: input.allowMultiTeamMembership,
    },
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "COMPANY_UPDATE",
    entityType: "Company",
    entityId: updated.id,
    summary: `Updated organization profile & settings for ${updated.name}`,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });

  return updated;
}

// =============================================================================
// BRANCH MANAGEMENT
// =============================================================================

const BRANCH_SELECT = {
  id: true,
  companyId: true,
  name: true,
  code: true,
  email: true,
  phone: true,
  addressLine1: true,
  addressLine2: true,
  city: true,
  state: true,
  country: true,
  postalCode: true,
  timezone: true,
  isHeadquarters: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
  managerEmployee: {
    select: {
      id: true,
      employeeCode: true,
      firstName: true,
      lastName: true,
      workEmail: true,
    },
  },
  _count: {
    select: {
      employees: { where: { isActive: true } },
      departments: { where: { isActive: true } },
      teams: { where: { isActive: true } },
    },
  },
} satisfies Prisma.BranchSelect;

export async function listBranchesForActor(
  actor: AuthenticatedUser,
  rawQuery: Record<string, unknown>
) {
  assertPermission(actor.role, PERMISSIONS.BRANCH_READ);
  const query = branchListQuerySchema.parse(rawQuery);
  const pagination = normalizePagination(query.page, query.pageSize);
  const search = normalizeSearchTerm(query.search);
  const sortField = resolveAllowedSortField(
    query.sortBy,
    ["createdAt", "name", "code", "city"] as const,
    "name"
  );
  const sortOrder = resolveSortOrder(query.sortOrder, "asc");

  const searchFilter = buildCaseInsensitiveSearchFilter(search, [
    "name",
    "code",
    "city",
    "state",
    "country",
  ]);

  const where: Prisma.BranchWhereInput = {
    ...(query.isActive !== undefined ? { isActive: query.isActive } : {}),
    ...(searchFilter ?? {}),
  };

  const [items, totalItems] = await Promise.all([
    prisma.branch.findMany({
      where,
      orderBy: [{ isHeadquarters: "desc" }, { [sortField]: sortOrder }],
      skip: pagination.skip,
      take: pagination.take,
      select: BRANCH_SELECT,
    }),
    prisma.branch.count({ where }),
  ]);

  return {
    items,
    pagination: buildPaginationMeta(
      pagination.page,
      pagination.pageSize,
      totalItems
    ),
  };
}

export async function getBranchDetailForActor(
  actor: AuthenticatedUser,
  branchId: string
) {
  assertPermission(actor.role, PERMISSIONS.BRANCH_READ);
  const branch = await prisma.branch.findUnique({
    where: { id: branchId },
    select: {
      ...BRANCH_SELECT,
      departments: {
        orderBy: { name: "asc" },
        select: {
          id: true,
          name: true,
          code: true,
          isActive: true,
          _count: { select: { employees: { where: { isActive: true } } } },
        },
      },
      employees: {
        orderBy: [{ firstName: "asc" }, { lastName: "asc" }],
        select: {
          id: true,
          employeeCode: true,
          firstName: true,
          lastName: true,
          workEmail: true,
          isActive: true,
          employmentStatus: true,
          department: { select: { id: true, name: true, code: true } },
          designation: { select: { id: true, title: true } },
        },
      },
    },
  });
  if (!branch) {
    throw new NotFoundError("Branch not found");
  }
  return branch;
}

export async function createBranchForAdmin(
  actor: AuthenticatedUser,
  rawInput: unknown,
  meta: RequestMetadata = {}
) {
  assertPermission(actor.role, PERMISSIONS.BRANCH_MANAGE);
  const input = upsertBranchSchema.parse(rawInput);

  const company = await getPrimaryCompany();
  if (!company) {
    throw new BadRequestError("Company record not found");
  }

  const existing = await prisma.branch.findUnique({
    where: { companyId_code: { companyId: company.id, code: input.code } },
    select: { id: true },
  });
  if (existing) {
    throw new ConflictError(`Branch code ${input.code} already exists.`);
  }

  if (input.managerEmployeeId) {
    const mgr = await prisma.employee.findUnique({
      where: { id: input.managerEmployeeId },
      select: { id: true, isActive: true },
    });
    if (!mgr || !mgr.isActive) {
      throw new BadRequestError("Selected branch manager does not exist or is inactive.");
    }
  }

  const created = await prisma.$transaction(async (tx) => {
    if (input.isHeadquarters) {
      await tx.branch.updateMany({
        where: { companyId: company.id, isHeadquarters: true },
        data: { isHeadquarters: false },
      });
    }
    return tx.branch.create({
      data: {
        companyId: company.id,
        name: input.name,
        code: input.code,
        email: input.email || null,
        phone: input.phone ?? null,
        addressLine1: input.addressLine1 ?? null,
        addressLine2: input.addressLine2 ?? null,
        city: input.city ?? null,
        state: input.state ?? null,
        country: input.country ?? null,
        postalCode: input.postalCode ?? null,
        timezone: input.timezone ?? null,
        managerEmployeeId: input.managerEmployeeId ?? null,
        isHeadquarters: input.isHeadquarters,
      },
      select: BRANCH_SELECT,
    });
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "BRANCH_CREATE",
    entityType: "Branch",
    entityId: created.id,
    summary: `Created branch ${created.name} (${created.code})`,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });

  return created;
}

export async function updateBranchForAdmin(
  actor: AuthenticatedUser,
  branchId: string,
  rawInput: unknown,
  meta: RequestMetadata = {}
) {
  assertPermission(actor.role, PERMISSIONS.BRANCH_MANAGE);
  const input = upsertBranchSchema.parse(rawInput);

  const existing = await prisma.branch.findUnique({ where: { id: branchId } });
  if (!existing) {
    throw new NotFoundError("Branch not found");
  }

  const duplicate = await prisma.branch.findFirst({
    where: {
      companyId: existing.companyId,
      code: input.code,
      id: { not: branchId },
    },
    select: { id: true },
  });
  if (duplicate) {
    throw new ConflictError(`Branch code ${input.code} already exists.`);
  }

  const updated = await prisma.$transaction(async (tx) => {
    if (input.isHeadquarters) {
      await tx.branch.updateMany({
        where: {
          companyId: existing.companyId,
          isHeadquarters: true,
          id: { not: branchId },
        },
        data: { isHeadquarters: false },
      });
    }
    return tx.branch.update({
      where: { id: branchId },
      data: {
        name: input.name,
        code: input.code,
        email: input.email || null,
        phone: input.phone ?? null,
        addressLine1: input.addressLine1 ?? null,
        addressLine2: input.addressLine2 ?? null,
        city: input.city ?? null,
        state: input.state ?? null,
        country: input.country ?? null,
        postalCode: input.postalCode ?? null,
        timezone: input.timezone ?? null,
        managerEmployeeId: input.managerEmployeeId ?? null,
        isHeadquarters: input.isHeadquarters,
      },
      select: BRANCH_SELECT,
    });
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "BRANCH_UPDATE",
    entityType: "Branch",
    entityId: branchId,
    summary: `Updated branch ${updated.name} (${updated.code})`,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });

  return updated;
}

export async function updateBranchStatusForAdmin(
  actor: AuthenticatedUser,
  branchId: string,
  rawInput: unknown,
  meta: RequestMetadata = {}
) {
  assertPermission(actor.role, PERMISSIONS.BRANCH_MANAGE);
  const { isActive } = updateBranchStatusSchema.parse(rawInput);

  const existing = await prisma.branch.findUnique({ where: { id: branchId } });
  if (!existing) {
    throw new NotFoundError("Branch not found");
  }

  if (!isActive) {
    const [activeEmployees, activeDepartments] = await Promise.all([
      prisma.employee.count({ where: { branchId, isActive: true } }),
      prisma.department.count({ where: { branchId, isActive: true } }),
    ]);
    if (activeEmployees > 0 || activeDepartments > 0) {
      throw new ConflictError(
        `Cannot deactivate branch while ${activeEmployees} active employee(s) and ${activeDepartments} active department(s) remain linked. Transfer or reassign them first.`
      );
    }
  }

  const updated = await prisma.branch.update({
    where: { id: branchId },
    data: { isActive },
    select: BRANCH_SELECT,
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: isActive ? "ACTIVATE" : "BRANCH_DEACTIVATE",
    entityType: "Branch",
    entityId: branchId,
    summary: `${isActive ? "Activated" : "Deactivated"} branch ${updated.name} (${updated.code})`,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });

  return updated;
}

// =============================================================================
// COST CENTERS
// =============================================================================

export async function listCostCentersForActor(actor: AuthenticatedUser) {
  assertPermission(actor.role, PERMISSIONS.DEPARTMENT_READ);
  return prisma.costCenter.findMany({
    orderBy: [{ isActive: "desc" }, { code: "asc" }],
    include: {
      _count: { select: { departments: true } },
    },
  });
}

export async function createCostCenterForAdmin(
  actor: AuthenticatedUser,
  rawInput: unknown,
  meta: RequestMetadata = {}
) {
  assertPermission(actor.role, PERMISSIONS.DEPARTMENT_MANAGE);
  const input = upsertCostCenterSchema.parse(rawInput);

  const company = await getPrimaryCompany();
  if (!company) {
    throw new BadRequestError("Company record not found");
  }

  const dup = await prisma.costCenter.findUnique({
    where: { companyId_code: { companyId: company.id, code: input.code } },
    select: { id: true },
  });
  if (dup) {
    throw new ConflictError(`Cost center code ${input.code} already exists.`);
  }

  const created = await prisma.costCenter.create({
    data: {
      companyId: company.id,
      name: input.name,
      code: input.code,
      description: input.description ?? null,
      annualBudget: input.annualBudget ?? null,
      isActive: input.isActive,
    },
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "COST_CENTER_MANAGE",
    entityType: "CostCenter",
    entityId: created.id,
    summary: `Created cost center ${created.name} (${created.code})`,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });

  return created;
}

export async function updateCostCenterForAdmin(
  actor: AuthenticatedUser,
  costCenterId: string,
  rawInput: unknown,
  meta: RequestMetadata = {}
) {
  assertPermission(actor.role, PERMISSIONS.DEPARTMENT_MANAGE);
  const input = upsertCostCenterSchema.parse(rawInput);

  const existing = await prisma.costCenter.findUnique({
    where: { id: costCenterId },
  });
  if (!existing) {
    throw new NotFoundError("Cost center not found");
  }

  const dup = await prisma.costCenter.findFirst({
    where: {
      companyId: existing.companyId,
      code: input.code,
      id: { not: costCenterId },
    },
    select: { id: true },
  });
  if (dup) {
    throw new ConflictError(`Cost center code ${input.code} already exists.`);
  }

  const updated = await prisma.costCenter.update({
    where: { id: costCenterId },
    data: {
      name: input.name,
      code: input.code,
      description: input.description ?? null,
      annualBudget: input.annualBudget ?? null,
      isActive: input.isActive,
    },
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "COST_CENTER_MANAGE",
    entityType: "CostCenter",
    entityId: costCenterId,
    summary: `Updated cost center ${updated.name} (${updated.code})`,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });

  return updated;
}
