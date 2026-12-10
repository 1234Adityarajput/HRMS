import { isFullAccessRole } from "@/types/auth";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db/prisma";
import { assertPermission, PERMISSIONS } from "@/lib/permissions/rbac";
import { recordAuditLog } from "@/modules/audit/services/audit.service";
import type { RequestMetadata } from "@/modules/auth/services/auth.service";
import { assertNoReportingCycle } from "@/modules/managers/services/manager.service";
import { sendNotification } from "@/modules/notifications/services/notification.service";
import {
  createTransferSchema,
  reviewTransferSchema,
  teamListQuerySchema,
  teamMemberActionSchema,
  transferListQuerySchema,
  updateTeamStatusSchema,
  upsertTeamSchema,
} from "@/modules/org/schemas/org.schema";
import { getPrimaryCompany } from "@/repositories/company.repository";
import { listActiveSubordinateIds } from "@/repositories/employee.repository";
import type { AuthenticatedUser } from "@/types/auth";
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

// =============================================================================
// TEAM MANAGEMENT
// =============================================================================

const TEAM_SELECT = {
  id: true,
  companyId: true,
  branchId: true,
  departmentId: true,
  leaderEmployeeId: true,
  name: true,
  code: true,
  description: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
  branch: { select: { id: true, name: true, code: true } },
  department: { select: { id: true, name: true, code: true, headEmployeeId: true } },
  leaderEmployee: {
    select: {
      id: true,
      employeeCode: true,
      firstName: true,
      lastName: true,
      workEmail: true,
      designation: { select: { title: true } },
    },
  },
  _count: {
    select: {
      members: { where: { isActive: true } },
    },
  },
} satisfies Prisma.TeamSelect;

async function assertManagerTeamScope(
  actor: AuthenticatedUser,
  teamId: string
) {
  if (isFullAccessRole(actor.role)) return;
  if (actor.role !== "MANAGER" || !actor.employeeId) {
    throw new ForbiddenError("You are not authorized to manage teams.");
  }

  const team = await prisma.team.findUnique({
    where: { id: teamId },
    select: {
      leaderEmployeeId: true,
      department: { select: { headEmployeeId: true } },
    },
  });
  if (!team) {
    throw new NotFoundError("Team not found");
  }
  const isLeader = team.leaderEmployeeId === actor.employeeId;
  const isDeptHead = team.department.headEmployeeId === actor.employeeId;
  if (!isLeader && !isDeptHead) {
    throw new ForbiddenError(
      "Managers can only manage teams where they are the assigned Team Leader or Department Head."
    );
  }
}

export async function listTeamsForActor(
  actor: AuthenticatedUser,
  rawQuery: Record<string, unknown>
) {
  assertPermission(actor.role, PERMISSIONS.TEAM_READ);
  const query = teamListQuerySchema.parse(rawQuery);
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
    "description",
  ]);

  let roleScopeWhere: Prisma.TeamWhereInput = {};
  if (actor.role === "MANAGER") {
    if (!actor.employeeId) {
      return {
        items: [],
        pagination: buildPaginationMeta(pagination.page, pagination.pageSize, 0),
      };
    }
    const subIds = await listActiveSubordinateIds(actor.employeeId);
    roleScopeWhere = {
      OR: [
        { leaderEmployeeId: actor.employeeId },
        { department: { headEmployeeId: actor.employeeId } },
        { members: { some: { employeeId: { in: [actor.employeeId, ...subIds] }, isActive: true } } },
      ],
    };
  } else if (actor.role === "EMPLOYEE") {
    if (!actor.employeeId) {
      return {
        items: [],
        pagination: buildPaginationMeta(pagination.page, pagination.pageSize, 0),
      };
    }
    roleScopeWhere = {
      OR: [
        { leaderEmployeeId: actor.employeeId },
        { members: { some: { employeeId: actor.employeeId, isActive: true } } },
      ],
    };
  }

  const where: Prisma.TeamWhereInput = {
    ...(query.departmentId ? { departmentId: query.departmentId } : {}),
    ...(query.branchId ? { branchId: query.branchId } : {}),
    ...(query.isActive !== undefined ? { isActive: query.isActive } : {}),
    ...(searchFilter ?? {}),
    ...roleScopeWhere,
  };

  const [items, totalItems] = await Promise.all([
    prisma.team.findMany({
      where,
      orderBy: { [sortField]: sortOrder },
      skip: pagination.skip,
      take: pagination.take,
      select: TEAM_SELECT,
    }),
    prisma.team.count({ where }),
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

export async function getTeamDetailForActor(
  actor: AuthenticatedUser,
  teamId: string
) {
  assertPermission(actor.role, PERMISSIONS.TEAM_READ);

  const team = await prisma.team.findUnique({
    where: { id: teamId },
    select: {
      ...TEAM_SELECT,
      members: {
        orderBy: [{ isActive: "desc" }, { joinedAt: "desc" }],
        select: {
          id: true,
          employeeId: true,
          roleInTeam: true,
          joinedAt: true,
          leftAt: true,
          isActive: true,
          employee: {
            select: {
              id: true,
              employeeCode: true,
              firstName: true,
              lastName: true,
              workEmail: true,
              employmentStatus: true,
              designation: { select: { id: true, title: true } },
            },
          },
        },
      },
      fromTransfers: {
        take: 15,
        orderBy: { effectiveDate: "desc" },
        select: {
          id: true,
          effectiveDate: true,
          reason: true,
          status: true,
          employee: { select: { id: true, employeeCode: true, firstName: true, lastName: true } },
          toTeam: { select: { id: true, name: true, code: true } },
        },
      },
      toTransfers: {
        take: 15,
        orderBy: { effectiveDate: "desc" },
        select: {
          id: true,
          effectiveDate: true,
          reason: true,
          status: true,
          employee: { select: { id: true, employeeCode: true, firstName: true, lastName: true } },
          fromTeam: { select: { id: true, name: true, code: true } },
        },
      },
    },
  });

  if (!team) {
    throw new NotFoundError("Team not found");
  }

  if (actor.role === "EMPLOYEE") {
    const isMember = team.members.some(
      (m) => m.employeeId === actor.employeeId && m.isActive
    );
    if (!isMember && team.leaderEmployeeId !== actor.employeeId) {
      throw new ForbiddenError("You can only view details of your own team.");
    }
  } else if (actor.role === "MANAGER") {
    const subIds = actor.employeeId
      ? await listActiveSubordinateIds(actor.employeeId)
      : [];
    const allowedSet = new Set([
      ...(actor.employeeId ? [actor.employeeId] : []),
      ...subIds,
    ]);
    const hasAccess =
      team.leaderEmployeeId === actor.employeeId ||
      team.department.headEmployeeId === actor.employeeId ||
      team.members.some((m) => m.isActive && allowedSet.has(m.employeeId));
    if (!hasAccess) {
      throw new ForbiddenError("Team is outside your authorized management scope.");
    }
  }

  return team;
}

export async function createTeamForActor(
  actor: AuthenticatedUser,
  rawInput: unknown,
  meta: RequestMetadata = {}
) {
  assertPermission(actor.role, PERMISSIONS.TEAM_MANAGE);
  const input = upsertTeamSchema.parse(rawInput);

  const company = await getPrimaryCompany();
  if (!company) {
    throw new BadRequestError("Company record not found");
  }

  if (actor.role === "MANAGER") {
    const dept = await prisma.department.findUnique({
      where: { id: input.departmentId },
      select: { headEmployeeId: true },
    });
    if (!dept || dept.headEmployeeId !== actor.employeeId) {
      throw new ForbiddenError(
        "Only Admins or the Department Head may create new teams in this department."
      );
    }
  }

  const dup = await prisma.team.findUnique({
    where: { companyId_code: { companyId: company.id, code: input.code } },
    select: { id: true },
  });
  if (dup) {
    throw new ConflictError(`Team code ${input.code} already exists.`);
  }

  const dept = await prisma.department.findUnique({
    where: { id: input.departmentId },
    select: { id: true, branchId: true },
  });
  if (!dept) {
    throw new BadRequestError("Selected department does not exist.");
  }

  const created = await prisma.$transaction(async (tx) => {
    const team = await tx.team.create({
      data: {
        companyId: company.id,
        departmentId: input.departmentId,
        branchId: input.branchId ?? dept.branchId ?? null,
        leaderEmployeeId: input.leaderEmployeeId ?? null,
        name: input.name,
        code: input.code,
        description: input.description ?? null,
      },
      select: TEAM_SELECT,
    });

    if (input.leaderEmployeeId) {
      const existingLeaderMember = await tx.teamMember.findFirst({
        where: { teamId: team.id, employeeId: input.leaderEmployeeId, isActive: true },
      });
      if (existingLeaderMember) {
        await tx.teamMember.update({
          where: { id: existingLeaderMember.id },
          data: { roleInTeam: "TEAM_LEAD" },
        });
      } else {
        await tx.teamMember.create({
          data: {
            companyId: company.id,
            teamId: team.id,
            employeeId: input.leaderEmployeeId,
            roleInTeam: "TEAM_LEAD",
            isActive: true,
          },
        });
      }
    }

    return team;
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "TEAM_CREATE",
    entityType: "Team",
    entityId: created.id,
    summary: `Created team ${created.name} (${created.code})`,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });

  return created;
}

export async function updateTeamForActor(
  actor: AuthenticatedUser,
  teamId: string,
  rawInput: unknown,
  meta: RequestMetadata = {}
) {
  assertPermission(actor.role, PERMISSIONS.TEAM_MANAGE);
  await assertManagerTeamScope(actor, teamId);
  const input = upsertTeamSchema.parse(rawInput);

  const existing = await prisma.team.findUnique({ where: { id: teamId } });
  if (!existing) {
    throw new NotFoundError("Team not found");
  }

  const dup = await prisma.team.findFirst({
    where: {
      companyId: existing.companyId,
      code: input.code,
      id: { not: teamId },
    },
    select: { id: true },
  });
  if (dup) {
    throw new ConflictError(`Team code ${input.code} already exists.`);
  }

  const updated = await prisma.team.update({
    where: { id: teamId },
    data: {
      name: input.name,
      code: input.code,
      departmentId: input.departmentId,
      branchId: input.branchId ?? null,
      leaderEmployeeId: input.leaderEmployeeId ?? null,
      description: input.description ?? null,
    },
    select: TEAM_SELECT,
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "TEAM_UPDATE",
    entityType: "Team",
    entityId: teamId,
    summary: `Updated team ${updated.name} (${updated.code})`,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });

  return updated;
}

export async function updateTeamStatusForActor(
  actor: AuthenticatedUser,
  teamId: string,
  rawInput: unknown,
  meta: RequestMetadata = {}
) {
  assertPermission(actor.role, PERMISSIONS.TEAM_MANAGE);
  if (!isFullAccessRole(actor.role)) {
    throw new ForbiddenError("Only Administrators can activate or deactivate teams.");
  }
  const { isActive } = updateTeamStatusSchema.parse(rawInput);

  const existing = await prisma.team.findUnique({ where: { id: teamId } });
  if (!existing) throw new NotFoundError("Team not found");

  if (!isActive) {
    const activeMembers = await prisma.teamMember.count({
      where: { teamId, isActive: true },
    });
    if (activeMembers > 0) {
      throw new ConflictError(
        `Cannot deactivate team while ${activeMembers} active member(s) are assigned. Remove or transfer them first.`
      );
    }
  }

  const updated = await prisma.team.update({
    where: { id: teamId },
    data: { isActive },
    select: TEAM_SELECT,
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: isActive ? "ACTIVATE" : "DEACTIVATE",
    entityType: "Team",
    entityId: teamId,
    summary: `${isActive ? "Activated" : "Deactivated"} team ${updated.name}`,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });

  return updated;
}

export async function addTeamMemberForActor(
  actor: AuthenticatedUser,
  teamId: string,
  rawInput: unknown,
  meta: RequestMetadata = {}
) {
  assertPermission(actor.role, PERMISSIONS.TEAM_MANAGE);
  await assertManagerTeamScope(actor, teamId);
  const input = teamMemberActionSchema.parse(rawInput);

  const [team, emp, company] = await Promise.all([
    prisma.team.findUnique({ where: { id: teamId } }),
    prisma.employee.findUnique({
      where: { id: input.employeeId },
      select: { id: true, userId: true, firstName: true, lastName: true, isActive: true },
    }),
    getPrimaryCompany(),
  ]);

  if (!team || !team.isActive) {
    throw new BadRequestError("Team not found or inactive");
  }
  if (!emp || !emp.isActive) {
    throw new BadRequestError("Employee not found or inactive");
  }
  if (!company) {
    throw new BadRequestError("Company record not found");
  }

  if (actor.role === "MANAGER" && actor.employeeId) {
    const subs = await listActiveSubordinateIds(actor.employeeId);
    if (input.employeeId !== actor.employeeId && !subs.includes(input.employeeId)) {
      throw new ForbiddenError(
        "Managers may only add employees from their reporting team."
      );
    }
  }

  const alreadyMember = await prisma.teamMember.findFirst({
    where: { teamId, employeeId: input.employeeId, isActive: true },
  });
  if (alreadyMember) {
    throw new ConflictError("Employee is already an active member of this team.");
  }

  // Respect company business rule on single vs multi-team membership
  const otherActiveMemberships = await prisma.teamMember.findMany({
    where: { employeeId: input.employeeId, isActive: true, teamId: { not: teamId } },
    include: { team: { select: { name: true } } },
  });
  const existingOther = otherActiveMemberships[0];
  if (existingOther && !company.allowMultiTeamMembership) {
    throw new ConflictError(
      `Company policy allows single-team membership only. Employee currently belongs to "${existingOther.team.name}". Transfer or remove from previous team first.`
    );
  }

  // Clear previous closed flag conflict before inserting active record
  const membership = await prisma.teamMember.create({
    data: {
      companyId: company.id,
      teamId,
      employeeId: input.employeeId,
      roleInTeam: input.roleInTeam,
      joinedAt: new Date(),
      isActive: true,
    },
    include: {
      employee: {
        select: { id: true, employeeCode: true, firstName: true, lastName: true },
      },
    },
  });

  if (emp.userId) {
    await sendNotification({
      userId: emp.userId,
      type: "TEAM_ASSIGNED",
      title: `Assigned to Team: ${team.name}`,
      message: `You have been added to team "${team.name}" (${team.code}) as ${input.roleInTeam}.`,
      linkUrl: "/teams",
    });
  }

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "TEAM_MEMBER_ADD",
    entityType: "TeamMember",
    entityId: membership.id,
    summary: `Added ${emp.firstName} ${emp.lastName} to team ${team.name}`,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });

  return membership;
}

export async function removeTeamMemberForActor(
  actor: AuthenticatedUser,
  teamId: string,
  employeeId: string,
  meta: RequestMetadata = {}
) {
  assertPermission(actor.role, PERMISSIONS.TEAM_MANAGE);
  await assertManagerTeamScope(actor, teamId);

  const active = await prisma.teamMember.findFirst({
    where: { teamId, employeeId, isActive: true },
    include: {
      team: { select: { name: true } },
      employee: { select: { firstName: true, lastName: true } },
    },
  });
  if (!active) {
    throw new NotFoundError("Active team membership not found");
  }

  // Preserve membership history by marking inactive with leftAt timestamp
  const updated = await prisma.teamMember.update({
    where: { id: active.id },
    data: {
      isActive: false,
      leftAt: new Date(),
    },
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "TEAM_MEMBER_REMOVE",
    entityType: "TeamMember",
    entityId: active.id,
    summary: `Removed ${active.employee.firstName} ${active.employee.lastName} from team ${active.team.name} (history preserved)`,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });

  return updated;
}

// =============================================================================
// EMPLOYEE ORGANIZATIONAL TRANSFERS & HISTORY
// =============================================================================

async function applyTransferInTransaction(
  tx: Prisma.TransactionClient,
  transfer: {
    id: string;
    companyId: string;
    employeeId: string;
    fromTeamId: string | null;
    toBranchId: string | null;
    toDepartmentId: string | null;
    toTeamId: string | null;
    toDesignationId: string | null;
    toManagerId: string | null;
    effectiveDate: Date;
  }
) {
  const empUpdates: Prisma.EmployeeUpdateInput = {};
  if (transfer.toBranchId) {
    empUpdates.branch = { connect: { id: transfer.toBranchId } };
  }
  if (transfer.toDepartmentId) {
    empUpdates.department = { connect: { id: transfer.toDepartmentId } };
  }
  if (transfer.toDesignationId) {
    empUpdates.designation = { connect: { id: transfer.toDesignationId } };
  }

  if (Object.keys(empUpdates).length > 0) {
    await tx.employee.update({
      where: { id: transfer.employeeId },
      data: empUpdates,
    });
  }

  // Update Team membership while preserving historical TeamMember rows
  if (transfer.toTeamId && transfer.toTeamId !== transfer.fromTeamId) {
    if (transfer.fromTeamId) {
      await tx.teamMember.updateMany({
        where: {
          teamId: transfer.fromTeamId,
          employeeId: transfer.employeeId,
          isActive: true,
        },
        data: { isActive: false, leftAt: transfer.effectiveDate },
      });
    } else {
      const company = await tx.company.findUnique({
        where: { id: transfer.companyId },
        select: { allowMultiTeamMembership: true },
      });
      if (!company?.allowMultiTeamMembership) {
        await tx.teamMember.updateMany({
          where: { employeeId: transfer.employeeId, isActive: true },
          data: { isActive: false, leftAt: transfer.effectiveDate },
        });
      }
    }

    const alreadyActiveTarget = await tx.teamMember.findFirst({
      where: {
        teamId: transfer.toTeamId,
        employeeId: transfer.employeeId,
        isActive: true,
      },
    });
    if (!alreadyActiveTarget) {
      await tx.teamMember.create({
        data: {
          companyId: transfer.companyId,
          teamId: transfer.toTeamId,
          employeeId: transfer.employeeId,
          roleInTeam: "MEMBER",
          joinedAt: transfer.effectiveDate,
          isActive: true,
        },
      });
    }
  }

  // Update Primary ReportingManager preserving historical rows
  if (transfer.toManagerId) {
    await tx.reportingManager.updateMany({
      where: {
        employeeId: transfer.employeeId,
        reportingType: "PRIMARY",
        isActive: true,
      },
      data: {
        isActive: false,
        effectiveTo: transfer.effectiveDate,
      },
    });

    const existingSameEdge = await tx.reportingManager.findFirst({
      where: {
        employeeId: transfer.employeeId,
        managerId: transfer.toManagerId,
        reportingType: "PRIMARY",
      },
    });
    if (existingSameEdge) {
      await tx.reportingManager.update({
        where: { id: existingSameEdge.id },
        data: {
          isActive: true,
          effectiveFrom: transfer.effectiveDate,
          effectiveTo: null,
        },
      });
    } else {
      await tx.reportingManager.create({
        data: {
          employeeId: transfer.employeeId,
          managerId: transfer.toManagerId,
          reportingType: "PRIMARY",
          effectiveFrom: transfer.effectiveDate,
          isActive: true,
        },
      });
    }
  }
}

export async function listEmployeeTransfersForActor(
  actor: AuthenticatedUser,
  rawQuery: Record<string, unknown>
) {
  const query = transferListQuerySchema.parse(rawQuery);
  const pagination = normalizePagination(query.page, query.pageSize);

  let scopedEmpId = query.employeeId;
  let scopedEmpList: string[] | undefined;

  if (isFullAccessRole(actor.role)) {
    assertPermission(actor.role, PERMISSIONS.ORG_TRANSFER_MANAGE);
  } else if (actor.role === "MANAGER") {
    assertPermission(actor.role, PERMISSIONS.EMPLOYEE_READ_TEAM);
    const subIds = actor.employeeId
      ? await listActiveSubordinateIds(actor.employeeId)
      : [];
    scopedEmpList = [
      ...(actor.employeeId ? [actor.employeeId] : []),
      ...subIds,
    ];
    if (query.employeeId && !scopedEmpList.includes(query.employeeId)) {
      throw new ForbiddenError("Employee is outside your team scope.");
    }
  } else {
    assertPermission(actor.role, PERMISSIONS.EMPLOYEE_READ_SELF);
    if (!actor.employeeId) {
      return {
        items: [],
        pagination: buildPaginationMeta(pagination.page, pagination.pageSize, 0),
      };
    }
    if (query.employeeId && query.employeeId !== actor.employeeId) {
      throw new ForbiddenError("Employees can only view their own transfer history.");
    }
    scopedEmpId = actor.employeeId;
  }

  const where: Prisma.EmployeeTransferWhereInput = {
    ...(scopedEmpId ? { employeeId: scopedEmpId } : {}),
    ...(scopedEmpList ? { employeeId: { in: scopedEmpList } } : {}),
    ...(query.status ? { status: query.status } : {}),
    ...(query.departmentId
      ? {
          OR: [
            { fromDepartmentId: query.departmentId },
            { toDepartmentId: query.departmentId },
          ],
        }
      : {}),
    ...(query.branchId
      ? {
          OR: [
            { fromBranchId: query.branchId },
            { toBranchId: query.branchId },
          ],
        }
      : {}),
  };

  const [items, totalItems] = await Promise.all([
    prisma.employeeTransfer.findMany({
      where,
      orderBy: [{ effectiveDate: "desc" }, { createdAt: "desc" }],
      skip: pagination.skip,
      take: pagination.take,
      include: {
        employee: {
          select: { id: true, employeeCode: true, firstName: true, lastName: true },
        },
        fromBranch: { select: { id: true, name: true, code: true } },
        toBranch: { select: { id: true, name: true, code: true } },
        fromDepartment: { select: { id: true, name: true, code: true } },
        toDepartment: { select: { id: true, name: true, code: true } },
        fromTeam: { select: { id: true, name: true, code: true } },
        toTeam: { select: { id: true, name: true, code: true } },
        fromDesignation: { select: { id: true, title: true, code: true } },
        toDesignation: { select: { id: true, title: true, code: true } },
        fromManager: {
          select: { id: true, employeeCode: true, firstName: true, lastName: true },
        },
        toManager: {
          select: { id: true, employeeCode: true, firstName: true, lastName: true },
        },
      },
    }),
    prisma.employeeTransfer.count({ where }),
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

export async function createEmployeeTransferForAdmin(
  actor: AuthenticatedUser,
  rawInput: unknown,
  meta: RequestMetadata = {}
) {
  assertPermission(actor.role, PERMISSIONS.ORG_TRANSFER_MANAGE);
  const input = createTransferSchema.parse(rawInput);

  if (
    !input.toBranchId &&
    !input.toDepartmentId &&
    !input.toTeamId &&
    !input.toDesignationId &&
    !input.toManagerId
  ) {
    throw new BadRequestError(
      "Specify at least one target change (branch, department, team, designation, or reporting manager)."
    );
  }

  const [company, emp] = await Promise.all([
    getPrimaryCompany(),
    prisma.employee.findUnique({
      where: { id: input.employeeId },
      include: {
        managers: { where: { reportingType: "PRIMARY", isActive: true }, take: 1 },
        teamMemberships: { where: { isActive: true }, take: 1 },
      },
    }),
  ]);

  if (!company) throw new BadRequestError("Company record not found");
  if (!emp) throw new NotFoundError("Employee not found");

  if (input.toManagerId) {
    await assertNoReportingCycle(input.employeeId, input.toManagerId);
  }

  const effectiveDate = new Date(input.effectiveDate);
  const status = company.requireTransferApproval ? "PENDING" : "APPLIED";

  const created = await prisma.$transaction(async (tx) => {
    const record = await tx.employeeTransfer.create({
      data: {
        companyId: company.id,
        employeeId: emp.id,
        fromBranchId: emp.branchId,
        toBranchId: input.toBranchId ?? null,
        fromDepartmentId: emp.departmentId,
        toDepartmentId: input.toDepartmentId ?? null,
        fromTeamId: emp.teamMemberships[0]?.teamId ?? null,
        toTeamId: input.toTeamId ?? null,
        fromDesignationId: emp.designationId,
        toDesignationId: input.toDesignationId ?? null,
        fromManagerId: emp.managers[0]?.managerId ?? null,
        toManagerId: input.toManagerId ?? null,
        effectiveDate,
        reason: input.reason,
        status,
        requestedByUserId: actor.id,
        ...(status === "APPLIED"
          ? { reviewedByUserId: actor.id, reviewedAt: new Date(), appliedAt: new Date() }
          : {}),
      },
    });

    if (status === "APPLIED") {
      await applyTransferInTransaction(tx, record);
    }
    return record;
  });

  if (emp.userId) {
    await sendNotification({
      userId: emp.userId,
      type:
        status === "APPLIED"
          ? "ORG_TRANSFER_APPROVED"
          : "ORG_TRANSFER_REQUESTED",
      title:
        status === "APPLIED"
          ? "Organizational Transfer Applied"
          : "Organizational Transfer Initiated",
      message: `Transfer effective ${input.effectiveDate.slice(0, 10)}: ${input.reason}`,
      linkUrl: "/profile",
    });
  }

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "ORG_TRANSFER_REQUEST",
    entityType: "EmployeeTransfer",
    entityId: created.id,
    summary: `${status === "APPLIED" ? "Applied" : "Requested"} transfer for ${emp.firstName} ${emp.lastName} (${emp.employeeCode})`,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });

  return created;
}

export async function reviewEmployeeTransferForAdmin(
  actor: AuthenticatedUser,
  transferId: string,
  rawInput: unknown,
  meta: RequestMetadata = {}
) {
  assertPermission(actor.role, PERMISSIONS.ORG_TRANSFER_MANAGE);
  const input = reviewTransferSchema.parse(rawInput);

  const transfer = await prisma.employeeTransfer.findUnique({
    where: { id: transferId },
    include: { employee: { select: { userId: true, firstName: true, lastName: true } } },
  });
  if (!transfer) throw new NotFoundError("Transfer record not found");
  if (transfer.status !== "PENDING") {
    throw new ConflictError(`Transfer is already ${transfer.status.toLowerCase()}.`);
  }

  if (input.decision === "approve" && transfer.toManagerId) {
    await assertNoReportingCycle(transfer.employeeId, transfer.toManagerId);
  }

  const nextStatus = input.decision === "approve" ? "APPLIED" : "REJECTED";

  const updated = await prisma.$transaction(async (tx) => {
    const rec = await tx.employeeTransfer.update({
      where: { id: transferId },
      data: {
        status: nextStatus,
        reviewedByUserId: actor.id,
        reviewedAt: new Date(),
        reviewComment: input.comment ?? null,
        appliedAt: nextStatus === "APPLIED" ? new Date() : null,
      },
    });
    if (nextStatus === "APPLIED") {
      await applyTransferInTransaction(tx, rec);
    }
    return rec;
  });

  if (transfer.employee.userId) {
    await sendNotification({
      userId: transfer.employee.userId,
      type:
        nextStatus === "APPLIED"
          ? "ORG_TRANSFER_APPROVED"
          : "ORG_TRANSFER_REJECTED",
      title:
        nextStatus === "APPLIED"
          ? "Organizational Transfer Approved & Applied"
          : "Organizational Transfer Rejected",
      message: input.comment || `Transfer status: ${nextStatus}`,
      linkUrl: "/profile",
    });
  }

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action:
      nextStatus === "APPLIED" ? "ORG_TRANSFER_APPROVE" : "ORG_TRANSFER_REJECT",
    entityType: "EmployeeTransfer",
    entityId: transferId,
    summary: `${nextStatus} transfer for ${transfer.employee.firstName} ${transfer.employee.lastName}`,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });

  return updated;
}
