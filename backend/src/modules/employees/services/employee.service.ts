import type { Prisma } from "@/generated/prisma/client";
import { hashPassword } from "@/lib/auth/password";
import { prisma } from "@/lib/db/prisma";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { assertPermission } from "@/lib/permissions/rbac";
import { recordAuditLog } from "@/modules/audit/services/audit.service";
import type { RequestMetadata } from "@/modules/auth/services/auth.service";
import {
  createEmployeeSchema,
  employeeListQuerySchema,
  updateEmployeeSchema,
  updateEmployeeStatusSchema,
  updateSelfProfileSchema,
  type CreateEmployeeInput,
  type EmployeeListQuery,
  type UpdateEmployeeInput,
  type UpdateEmployeeStatusInput,
  type UpdateSelfProfileInput,
} from "@/modules/employees/schemas/employee.schema";
import { assertNoReportingCycle } from "@/modules/managers/services/manager.service";
import { getPrimaryCompany } from "@/repositories/company.repository";
import {
  findConflictingEmployee,
  findEmployeeById,
  findEmployeeByUserId,
  isEmployeeAssignedToManager,
  listActiveSubordinateIds,
  queryEmployees,
} from "@/repositories/employee.repository";
import { isFullAccessRole, type AuthenticatedUser, type SystemRole } from "@/types/auth";
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from "@/utils/errors";
import { buildPaginationMeta, normalizePagination } from "@/utils/pagination";
import {
  buildCaseInsensitiveSearchFilter,
  normalizeSearchTerm,
  resolveAllowedSortField,
  resolveSortOrder,
} from "@/utils/search-filter";
import { getPrivateStorage } from "@/utils/storage";

function sanitizeEmployeeDetail<T extends { avatarStorageKey?: string | null }>(
  employee: T
) {
  const copy = { ...employee };
  delete copy.avatarStorageKey;
  return copy;
}

const PHOTO_MIME_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);
const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

function assertCanAssignAccountRole(actorRole: SystemRole, targetRole: SystemRole) {
  if (targetRole === "SUPER_ADMIN" || targetRole === "ADMIN") {
    if (actorRole !== "SUPER_ADMIN") {
      throw new ForbiddenError(
        "Only Super Admin can create or manage Admin / Super Admin accounts."
      );
    }
    return;
  }
  if (targetRole === "HR") {
    if (actorRole !== "SUPER_ADMIN" && actorRole !== "ADMIN") {
      throw new ForbiddenError(
        "Only Super Admin or Admin can create or manage HR profiles."
      );
    }
  }
}

async function resolveOrEnsureRole(
  tx: Prisma.TransactionClient,
  roleCode: SystemRole
) {
  const existing = await tx.role.findUnique({
    where: { code: roleCode },
    select: { id: true },
  });
  if (existing) return existing;

  const labels: Record<SystemRole, { name: string; description: string }> = {
    SUPER_ADMIN: {
      name: "Super Administrator",
      description: "Root system owner with full HRMS access",
    },
    ADMIN: {
      name: "Administrator",
      description: "Full administrative access across HRMS",
    },
    HR: {
      name: "HR",
      description: "Full HRMS access for HR operations",
    },
    MANAGER: {
      name: "Manager",
      description: "Team leadership access",
    },
    EMPLOYEE: {
      name: "Employee",
      description: "Self-service employee access",
    },
  };

  return tx.role.create({
    data: {
      code: roleCode,
      name: labels[roleCode].name,
      description: labels[roleCode].description,
      isSystem: true,
    },
    select: { id: true },
  });
}

export async function listEmployeesForActor(
  actor: AuthenticatedUser,
  rawQuery: Partial<EmployeeListQuery>
) {
  const query = employeeListQuerySchema.parse(rawQuery);
  const pagination = normalizePagination(query.page, query.pageSize);
  const search = normalizeSearchTerm(query.search);
  const sortField = resolveAllowedSortField(
    query.sortBy,
    [
      "createdAt",
      "firstName",
      "employeeCode",
      "joiningDate",
      "employmentStatus",
    ] as const,
    "createdAt"
  );
  const sortOrder = resolveSortOrder(query.sortOrder, "desc");

  let scopedEmployeeIds: string[] | undefined;

  if (isFullAccessRole(actor.role)) {
    assertPermission(actor.role, PERMISSIONS.EMPLOYEE_READ_ALL);
  } else if (actor.role === "MANAGER") {
    assertPermission(actor.role, PERMISSIONS.EMPLOYEE_READ_TEAM);
    if (!actor.employeeId) {
      return {
        items: [],
        pagination: buildPaginationMeta(pagination.page, pagination.pageSize, 0),
      };
    }
    scopedEmployeeIds = await listActiveSubordinateIds(actor.employeeId);
    if (scopedEmployeeIds.length === 0) {
      return {
        items: [],
        pagination: buildPaginationMeta(pagination.page, pagination.pageSize, 0),
      };
    }
  } else {
    throw new ForbiddenError(
      "Employees cannot view the company employee directory."
    );
  }

  const searchFilter = buildCaseInsensitiveSearchFilter(search, [
    "firstName",
    "lastName",
    "employeeCode",
    "workEmail",
  ]);

  const where: Prisma.EmployeeWhereInput = {
    ...(scopedEmployeeIds ? { id: { in: scopedEmployeeIds } } : {}),
    ...(query.departmentId ? { departmentId: query.departmentId } : {}),
    ...(query.designationId ? { designationId: query.designationId } : {}),
    ...(query.status ? { employmentStatus: query.status } : {}),
    ...(query.isActive !== undefined ? { isActive: query.isActive } : {}),
    ...(query.managerId
      ? {
          managers: {
            some: { managerId: query.managerId, isActive: true },
          },
        }
      : {}),
    ...(searchFilter ?? {}),
  };

  const [items, totalItems] = await queryEmployees({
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

export async function getEmployeeDetailForActor(
  actor: AuthenticatedUser,
  employeeId: string
) {
  const employee = await findEmployeeById(employeeId);
  if (!employee) {
    throw new NotFoundError("Employee record not found");
  }

  if (isFullAccessRole(actor.role)) {
    return sanitizeEmployeeDetail(employee);
  }

  if (actor.role === "MANAGER") {
    const isSelf = actor.employeeId === employee.id;
    const isSubordinate = actor.employeeId
      ? await isEmployeeAssignedToManager(employee.id, actor.employeeId)
      : false;

    if (!isSelf && !isSubordinate) {
      throw new ForbiddenError(
        "You can only view profiles of your assigned team members or your own profile."
      );
    }

    const sanitized = sanitizeEmployeeDetail(employee);
    if (!isSelf) {
      // Restrict sensitive private notes from manager view unless self/admin
      sanitized.notes = null;
    }
    return sanitized;
  }

  // EMPLOYEE role
  if (actor.employeeId !== employee.id) {
    throw new ForbiddenError("You can only access your own employee profile.");
  }
  return sanitizeEmployeeDetail(employee);
}

export async function getOwnEmployeeProfile(actor: AuthenticatedUser) {
  const employee = await findEmployeeByUserId(actor.id);
  if (!employee) {
    throw new NotFoundError(
      "No employee profile is linked to this user account yet."
    );
  }
  return sanitizeEmployeeDetail(employee);
}

export async function updateOwnEmployeeProfile(
  actor: AuthenticatedUser,
  rawInput: UpdateSelfProfileInput,
  meta: RequestMetadata = {}
) {
  assertPermission(actor.role, PERMISSIONS.EMPLOYEE_READ_SELF);
  const input = updateSelfProfileSchema.parse(rawInput);

  const existing = await findEmployeeByUserId(actor.id);
  if (!existing) {
    throw new NotFoundError("Employee profile not found for current user");
  }

  const updated = await prisma.employee.update({
    where: { id: existing.id },
    data: {
      personalEmail: input.personalEmail ?? null,
      phone: input.phone ?? null,
      addressLine1: input.addressLine1 ?? null,
      addressLine2: input.addressLine2 ?? null,
      city: input.city ?? null,
      state: input.state ?? null,
      country: input.country ?? null,
      postalCode: input.postalCode ?? null,
      emergencyContactName: input.emergencyContactName ?? null,
      emergencyContactRelation: input.emergencyContactRelation ?? null,
      emergencyContactPhone: input.emergencyContactPhone ?? null,
      highestQualification: input.highestQualification ?? null,
      ...(input.skills !== undefined ? { skills: input.skills } : {}),
    },
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "UPDATE",
    entityType: "Employee",
    entityId: existing.id,
    summary: `Employee ${existing.employeeCode} updated personal profile details`,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });

  return getEmployeeDetailForActor(actor, updated.id);
}

export async function createEmployee(
  actor: AuthenticatedUser,
  rawInput: CreateEmployeeInput,
  meta: RequestMetadata = {}
) {
  assertPermission(actor.role, PERMISSIONS.EMPLOYEE_MANAGE);
  const input = createEmployeeSchema.parse(rawInput);

  if (input.createUserAccount) {
    assertCanAssignAccountRole(actor.role, input.accountRole);
  }

  const company = await getPrimaryCompany();
  if (!company) {
    throw new BadRequestError(
      "Primary company record is missing. Complete initial setup first."
    );
  }

  const conflict = await findConflictingEmployee({
    employeeCode: input.employeeCode,
    workEmail: input.workEmail,
  });
  if (conflict) {
    if (conflict.employeeCode === input.employeeCode) {
      throw new ConflictError(
        `Employee code ${input.employeeCode} is already assigned.`
      );
    }
    throw new ConflictError(
      `Official email ${input.workEmail} is already registered.`
    );
  }

  if (input.createUserAccount) {
    if (!input.accountPassword) {
      throw new BadRequestError(
        "A password meeting complexity policy is required when creating a login account."
      );
    }
    const existingUser = await prisma.user.findUnique({
      where: { email: input.workEmail },
      select: { id: true },
    });
    if (existingUser) {
      throw new ConflictError(
        `A user login account already exists for ${input.workEmail}.`
      );
    }
  }

  const passwordHash =
    input.createUserAccount && input.accountPassword
      ? await hashPassword(input.accountPassword)
      : null;

  const createdId = await prisma.$transaction(async (tx) => {
    let userId: string | null = null;

    if (input.createUserAccount && passwordHash) {
      const role = await resolveOrEnsureRole(tx, input.accountRole);

      const fullName = [input.firstName, input.middleName, input.lastName]
        .filter(Boolean)
        .join(" ");

      const user = await tx.user.create({
        data: {
          email: input.workEmail,
          name: fullName,
          passwordHash,
          roleId: role.id,
          status: input.employmentStatus === "TERMINATED" || input.employmentStatus === "RESIGNED" ? "INACTIVE" : "ACTIVE",
          passwordChangedAt: new Date(),
        },
        select: { id: true },
      });
      userId = user.id;
    }

    const employee = await tx.employee.create({
      data: {
        companyId: company.id,
        branchId: input.branchId ?? null,
        departmentId: input.departmentId ?? null,
        designationId: input.designationId ?? null,
        userId,
        employeeCode: input.employeeCode,
        firstName: input.firstName,
        middleName: input.middleName ?? null,
        lastName: input.lastName,
        workEmail: input.workEmail,
        personalEmail: input.personalEmail ?? null,
        phone: input.phone ?? null,
        workPhone: input.workPhone ?? null,
        dateOfBirth: input.dateOfBirth ? new Date(input.dateOfBirth) : null,
        gender: input.gender ?? null,
        addressLine1: input.addressLine1 ?? null,
        addressLine2: input.addressLine2 ?? null,
        city: input.city ?? null,
        state: input.state ?? null,
        country: input.country ?? null,
        postalCode: input.postalCode ?? null,
        emergencyContactName: input.emergencyContactName ?? null,
        emergencyContactRelation: input.emergencyContactRelation ?? null,
        emergencyContactPhone: input.emergencyContactPhone ?? null,
        joiningDate: new Date(input.joiningDate),
        confirmationDate: input.confirmationDate
          ? new Date(input.confirmationDate)
          : null,
        employmentType: input.employmentType,
        employmentStatus: input.employmentStatus,
        workMode: input.workMode,
        workLocation: input.workLocation ?? null,
        highestQualification: input.highestQualification ?? null,
        experienceYears:
          input.experienceYears !== null && input.experienceYears !== undefined
            ? input.experienceYears
            : null,
        skills: input.skills,
        notes: input.notes ?? null,
        isActive:
          input.employmentStatus !== "TERMINATED" &&
          input.employmentStatus !== "RESIGNED",
      },
      select: { id: true, employeeCode: true, firstName: true, lastName: true },
    });

    if (input.reportingManagerId) {
      if (input.reportingManagerId === employee.id) {
        throw new BadRequestError("Employee cannot report to themselves");
      }
      await tx.reportingManager.create({
        data: {
          employeeId: employee.id,
          managerId: input.reportingManagerId,
          reportingType: "PRIMARY",
          isActive: true,
        },
      });
    }

    return employee.id;
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "CREATE",
    entityType: "Employee",
    entityId: createdId,
    summary: `Created employee ${input.employeeCode} (${input.firstName} ${input.lastName})`,
    metadata: {
      employeeCode: input.employeeCode,
      departmentId: input.departmentId ?? null,
      designationId: input.designationId ?? null,
      userAccountCreated: input.createUserAccount,
      accountRole: input.createUserAccount ? input.accountRole : null,
    },
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });

  return getEmployeeDetailForActor(actor, createdId);
}

export async function updateEmployee(
  actor: AuthenticatedUser,
  employeeId: string,
  rawInput: UpdateEmployeeInput,
  meta: RequestMetadata = {}
) {
  assertPermission(actor.role, PERMISSIONS.EMPLOYEE_MANAGE);
  const input = updateEmployeeSchema.parse(rawInput);

  const existing = await findEmployeeById(employeeId);
  if (!existing) {
    throw new NotFoundError("Employee record not found");
  }

  const conflict = await findConflictingEmployee({
    employeeCode: input.employeeCode,
    workEmail: input.workEmail,
    excludeId: employeeId,
  });
  if (conflict) {
    if (conflict.employeeCode === input.employeeCode) {
      throw new ConflictError(
        `Employee code ${input.employeeCode} is already assigned.`
      );
    }
    throw new ConflictError(
      `Official email ${input.workEmail} is already registered.`
    );
  }

  if (input.reportingManagerId) {
    await assertNoReportingCycle(employeeId, input.reportingManagerId);
  }

  await prisma.$transaction(async (tx) => {
    await tx.employee.update({
      where: { id: employeeId },
      data: {
        branchId: input.branchId !== undefined ? input.branchId : existing.branch?.id ?? null,
        departmentId:
          input.departmentId !== undefined
            ? input.departmentId
            : existing.department?.id ?? null,
        designationId:
          input.designationId !== undefined
            ? input.designationId
            : existing.designation?.id ?? null,
        employeeCode: input.employeeCode,
        firstName: input.firstName,
        middleName: input.middleName ?? null,
        lastName: input.lastName,
        workEmail: input.workEmail,
        personalEmail: input.personalEmail ?? null,
        phone: input.phone ?? null,
        workPhone: input.workPhone ?? null,
        dateOfBirth: input.dateOfBirth ? new Date(input.dateOfBirth) : null,
        gender: input.gender ?? null,
        addressLine1: input.addressLine1 ?? null,
        addressLine2: input.addressLine2 ?? null,
        city: input.city ?? null,
        state: input.state ?? null,
        country: input.country ?? null,
        postalCode: input.postalCode ?? null,
        emergencyContactName: input.emergencyContactName ?? null,
        emergencyContactRelation: input.emergencyContactRelation ?? null,
        emergencyContactPhone: input.emergencyContactPhone ?? null,
        joiningDate: new Date(input.joiningDate),
        confirmationDate: input.confirmationDate
          ? new Date(input.confirmationDate)
          : null,
        employmentType: input.employmentType ?? existing.employmentType,
        employmentStatus: input.employmentStatus ?? existing.employmentStatus,
        workMode: input.workMode ?? existing.workMode,
        workLocation: input.workLocation ?? null,
        highestQualification: input.highestQualification ?? null,
        experienceYears:
          input.experienceYears !== undefined ? input.experienceYears : existing.experienceYears,
        skills: input.skills ?? existing.skills,
        notes: input.notes ?? null,
      },
    });

    // Update linked User display name/email/role if account exists
    if (existing.user) {
      const fullName = [input.firstName, input.middleName, input.lastName]
        .filter(Boolean)
        .join(" ");

      let nextRoleId: string | undefined;
      if (input.accountRole && input.accountRole !== existing.user.role.code) {
        assertCanAssignAccountRole(actor.role, input.accountRole);
        const nextRole = await resolveOrEnsureRole(tx, input.accountRole);
        nextRoleId = nextRole.id;
      }

      await tx.user.update({
        where: { id: existing.user.id },
        data: {
          name: fullName,
          email: input.workEmail,
          ...(nextRoleId ? { roleId: nextRoleId } : {}),
        },
      });
    }

    if (input.reportingManagerId !== undefined) {
      await tx.reportingManager.updateMany({
        where: {
          employeeId,
          reportingType: "PRIMARY",
          isActive: true,
        },
        data: { isActive: false, effectiveTo: new Date() },
      });

      if (input.reportingManagerId) {
        await tx.reportingManager.upsert({
          where: {
            employeeId_managerId_reportingType: {
              employeeId,
              managerId: input.reportingManagerId,
              reportingType: "PRIMARY",
            },
          },
          update: { isActive: true, effectiveTo: null },
          create: {
            employeeId,
            managerId: input.reportingManagerId,
            reportingType: "PRIMARY",
            isActive: true,
          },
        });
      }
    }
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "UPDATE",
    entityType: "Employee",
    entityId: employeeId,
    summary: `Updated employee ${input.employeeCode} (${input.firstName} ${input.lastName})`,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });

  return getEmployeeDetailForActor(actor, employeeId);
}

export async function updateEmployeeStatus(
  actor: AuthenticatedUser,
  employeeId: string,
  rawInput: UpdateEmployeeStatusInput,
  meta: RequestMetadata = {}
) {
  assertPermission(actor.role, PERMISSIONS.EMPLOYEE_MANAGE);
  const input = updateEmployeeStatusSchema.parse(rawInput);

  const existing = await findEmployeeById(employeeId);
  if (!existing) {
    throw new NotFoundError("Employee record not found");
  }

  if (actor.employeeId === employeeId && !input.isActive) {
    throw new BadRequestError("You cannot deactivate your own active account.");
  }

  await prisma.$transaction(async (tx) => {
    await tx.employee.update({
      where: { id: employeeId },
      data: {
        employmentStatus: input.employmentStatus,
        isActive: input.isActive,
        exitDate: input.exitDate
          ? new Date(input.exitDate)
          : !input.isActive
            ? new Date()
            : null,
      },
    });

    if (existing.user) {
      await tx.user.update({
        where: { id: existing.user.id },
        data: {
          status: input.isActive ? "ACTIVE" : "INACTIVE",
        },
      });
    }
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: input.isActive ? "ACTIVATE" : "DEACTIVATE",
    entityType: "Employee",
    entityId: employeeId,
    summary: `${input.isActive ? "Activated" : "Deactivated"} employee ${existing.employeeCode} (${input.employmentStatus})`,
    metadata: {
      employmentStatus: input.employmentStatus,
      isActive: input.isActive,
      reason: input.reason ?? null,
    },
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });

  return getEmployeeDetailForActor(actor, employeeId);
}

export async function uploadEmployeePhoto(
  actor: AuthenticatedUser,
  employeeId: string,
  file: { name: string; type: string; buffer: Buffer },
  meta: RequestMetadata = {}
) {
  const existing = await findEmployeeById(employeeId);
  if (!existing) {
    throw new NotFoundError("Employee record not found");
  }

  const isAdmin = isFullAccessRole(actor.role);
  const isSelf = actor.employeeId === employeeId;
  if (!isAdmin && !isSelf) {
    throw new ForbiddenError(
      "You are not authorized to update this employee's photo."
    );
  }

  if (!PHOTO_MIME_TYPES.has(file.type)) {
    throw new BadRequestError(
      "Profile photo must be a PNG, JPEG, or WebP image."
    );
  }
  if (file.buffer.byteLength === 0 || file.buffer.byteLength > MAX_PHOTO_BYTES) {
    throw new BadRequestError("Profile photo must be under 5 MB.");
  }

  const storage = getPrivateStorage();
  const stored = await storage.put({
    namespace: "employee-photos",
    originalName: file.name,
    mimeType: file.type,
    content: file.buffer,
  });

  if (existing.avatarStorageKey) {
    await storage.delete(existing.avatarStorageKey);
  }

  const avatarUrl = `/api/employees/${employeeId}/photo?v=${Date.now()}`;

  await prisma.employee.update({
    where: { id: employeeId },
    data: {
      avatarStorageKey: stored.storageKey,
      avatarUrl,
    },
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "UPDATE",
    entityType: "Employee",
    entityId: employeeId,
    summary: `Updated profile photo for ${existing.employeeCode}`,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });

  return { avatarUrl };
}

export async function getEmployeePhotoStream(
  actor: AuthenticatedUser,
  employeeId: string
): Promise<{ buffer: Buffer; mimeType: string }> {
  const existing = await findEmployeeById(employeeId);
  if (!existing || !existing.avatarStorageKey) {
    throw new NotFoundError("Employee photo not found");
  }

  if (actor.role === "MANAGER") {
    const isSelf = actor.employeeId === employeeId;
    const isSubordinate = actor.employeeId
      ? await isEmployeeAssignedToManager(employeeId, actor.employeeId)
      : false;
    if (!isSelf && !isSubordinate) {
      throw new ForbiddenError("Access denied");
    }
  } else if (actor.role === "EMPLOYEE" && actor.employeeId !== employeeId) {
    throw new ForbiddenError("Access denied");
  }

  const storage = getPrivateStorage();
  const buffer = await storage.get(existing.avatarStorageKey);
  const ext = existing.avatarStorageKey.split(".").pop()?.toLowerCase();
  const mimeType =
    ext === "png"
      ? "image/png"
      : ext === "webp"
        ? "image/webp"
        : "image/jpeg";

  return { buffer, mimeType };
}
