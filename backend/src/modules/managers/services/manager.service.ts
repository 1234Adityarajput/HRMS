import { isFullAccessRole } from "@/types/auth";
import { prisma } from "@/lib/db/prisma";
import { assertPermission, PERMISSIONS } from "@/lib/permissions/rbac";
import { recordAuditLog } from "@/modules/audit/services/audit.service";
import type { RequestMetadata } from "@/modules/auth/services/auth.service";
import {
  assignManagerSchema,
  updateManagerAssignmentSchema,
  type AssignManagerInput,
  type UpdateManagerAssignmentInput,
} from "@/modules/managers/schemas/manager.schema";
import {
  findAssignmentById,
  listAllActiveReportingEdges,
  listManagerAssignments,
} from "@/repositories/manager.repository";
import type { AuthenticatedUser } from "@/types/auth";
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from "@/utils/errors";

export interface ReportingEdge {
  employeeId: string;
  managerId: string;
}

/**
 * Pure graph cycle detector: checks if adding edge (employeeId -> managerId)
 * creates a direct self-loop or transitive reporting cycle.
 */
export function wouldCreateReportingCycle(
  edges: readonly ReportingEdge[],
  employeeId: string,
  managerId: string
): boolean {
  if (employeeId === managerId) {
    return true;
  }

  // Build adjacency map: subordinate -> managers
  const managerGraph = new Map<string, string[]>();
  for (const edge of edges) {
    const existing = managerGraph.get(edge.employeeId) ?? [];
    existing.push(edge.managerId);
    managerGraph.set(edge.employeeId, existing);
  }

  // Walk upward from proposed managerId; if we ever reach employeeId, a cycle exists
  const visited = new Set<string>();
  const queue: string[] = [managerId];

  while (queue.length > 0) {
    const current = queue.shift();
    if (!current || visited.has(current)) continue;
    visited.add(current);

    if (current === employeeId) {
      return true;
    }

    const upwardManagers = managerGraph.get(current) ?? [];
    for (const nextManager of upwardManagers) {
      if (!visited.has(nextManager)) {
        queue.push(nextManager);
      }
    }
  }

  return false;
}

export async function assertNoReportingCycle(
  employeeId: string,
  managerId: string
): Promise<void> {
  if (employeeId === managerId) {
    throw new BadRequestError(
      "An employee cannot be assigned as their own reporting manager."
    );
  }

  const edges = await listAllActiveReportingEdges();
  if (wouldCreateReportingCycle(edges, employeeId, managerId)) {
    throw new ConflictError(
      "Circular reporting relationship detected: assigning this manager would create a reporting loop."
    );
  }
}

export async function getAssignedTeamForActor(
  actor: AuthenticatedUser,
  requestedManagerId?: string,
  includeHistory = false
) {
  if (isFullAccessRole(actor.role)) {
    return listManagerAssignments(requestedManagerId, includeHistory);
  }

  if (actor.role === "MANAGER") {
    assertPermission(actor.role, PERMISSIONS.EMPLOYEE_READ_TEAM);
    if (!actor.employeeId) {
      return [];
    }
    if (requestedManagerId && requestedManagerId !== actor.employeeId) {
      throw new ForbiddenError(
        "Managers can only view their own assigned team."
      );
    }
    return listManagerAssignments(actor.employeeId, includeHistory);
  }

  throw new ForbiddenError("Employees do not manage teams.");
}

export async function assignReportingManager(
  actor: AuthenticatedUser,
  rawInput: AssignManagerInput,
  meta: RequestMetadata = {}
) {
  assertPermission(actor.role, PERMISSIONS.EMPLOYEE_MANAGE);
  const input = assignManagerSchema.parse(rawInput);

  const [employee, manager] = await Promise.all([
    prisma.employee.findUnique({
      where: { id: input.employeeId },
      select: { id: true, employeeCode: true, firstName: true, lastName: true, isActive: true },
    }),
    prisma.employee.findUnique({
      where: { id: input.managerId },
      select: { id: true, employeeCode: true, firstName: true, lastName: true, isActive: true },
    }),
  ]);

  if (!employee) {
    throw new NotFoundError("Subordinate employee not found");
  }
  if (!manager || !manager.isActive) {
    throw new BadRequestError("Selected manager does not exist or is inactive");
  }

  await assertNoReportingCycle(input.employeeId, input.managerId);

  const assignment = await prisma.$transaction(async (tx) => {
    if (input.reportingType === "PRIMARY") {
      await tx.reportingManager.updateMany({
        where: {
          employeeId: input.employeeId,
          reportingType: "PRIMARY",
          isActive: true,
        },
        data: { isActive: false, effectiveTo: new Date() },
      });
    }

    return tx.reportingManager.upsert({
      where: {
        employeeId_managerId_reportingType: {
          employeeId: input.employeeId,
          managerId: input.managerId,
          reportingType: input.reportingType,
        },
      },
      update: {
        isActive: true,
        effectiveFrom: input.effectiveFrom
          ? new Date(input.effectiveFrom)
          : new Date(),
        effectiveTo: null,
      },
      create: {
        employeeId: input.employeeId,
        managerId: input.managerId,
        reportingType: input.reportingType,
        effectiveFrom: input.effectiveFrom
          ? new Date(input.effectiveFrom)
          : new Date(),
        isActive: true,
      },
    });
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "MANAGER_ASSIGN",
    entityType: "ReportingManager",
    entityId: assignment.id,
    summary: `Assigned ${manager.firstName} ${manager.lastName} (${manager.employeeCode}) as ${input.reportingType} manager for ${employee.firstName} ${employee.lastName} (${employee.employeeCode})`,
    metadata: {
      employeeId: input.employeeId,
      managerId: input.managerId,
      reportingType: input.reportingType,
    },
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });

  return findAssignmentById(assignment.id);
}

export async function updateManagerAssignment(
  actor: AuthenticatedUser,
  assignmentId: string,
  rawInput: UpdateManagerAssignmentInput,
  meta: RequestMetadata = {}
) {
  assertPermission(actor.role, PERMISSIONS.EMPLOYEE_MANAGE);
  const input = updateManagerAssignmentSchema.parse(rawInput);

  const existing = await findAssignmentById(assignmentId);
  if (!existing) {
    throw new NotFoundError("Manager assignment not found");
  }

  if (input.isActive) {
    await assertNoReportingCycle(existing.employeeId, input.managerId);
  }

  const updated = await prisma.reportingManager.update({
    where: { id: assignmentId },
    data: {
      managerId: input.managerId,
      reportingType: input.reportingType,
      isActive: input.isActive,
      effectiveTo: input.effectiveTo
        ? new Date(input.effectiveTo)
        : input.isActive
          ? null
          : new Date(),
    },
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "MANAGER_ASSIGN",
    entityType: "ReportingManager",
    entityId: updated.id,
    summary: `Updated manager assignment for ${existing.employee.employeeCode}`,
    metadata: {
      employeeId: existing.employeeId,
      managerId: input.managerId,
      reportingType: input.reportingType,
      isActive: input.isActive,
    },
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });

  return findAssignmentById(updated.id);
}
