import { prisma } from "@/lib/db/prisma";
import { assertPermission, PERMISSIONS } from "@/lib/permissions/rbac";
import { recordAuditLog } from "@/modules/audit/services/audit.service";
import type { RequestMetadata } from "@/modules/auth/services/auth.service";
import { updateRolePermissionsSchema } from "@/modules/roles/schemas/role.schema";
import { listRolesWithPermissions } from "@/repositories/role.repository";
import type { AuthenticatedUser } from "@/types/auth";
import { BadRequestError, NotFoundError } from "@/utils/errors";

export async function getRolesAndPermissions(actor: AuthenticatedUser) {
  assertPermission(actor.role, PERMISSIONS.ROLE_MANAGE);
  const { roles, permissions } = await listRolesWithPermissions();

  return {
    roles: roles.map((role) => ({
      id: role.id,
      code: role.code,
      name: role.name,
      description: role.description,
      isSystem: role.isSystem,
      userCount: role._count.users,
      permissions: role.permissions.map((rp) => rp.permission),
    })),
    allPermissions: permissions,
  };
}

export async function updateRolePermissions(
  actor: AuthenticatedUser,
  roleId: string,
  rawInput: { permissionCodes: string[] },
  meta: RequestMetadata = {}
) {
  assertPermission(actor.role, PERMISSIONS.ROLE_MANAGE);
  const { permissionCodes } = updateRolePermissionsSchema.parse(rawInput);

  const role = await prisma.role.findUnique({
    where: { id: roleId },
    select: { id: true, code: true, name: true },
  });
  if (!role) {
    throw new NotFoundError("Role not found");
  }

  // Safeguard: ADMIN must retain core governance permissions
  const finalCodes = new Set(permissionCodes);
  if (role.code === "ADMIN") {
    finalCodes.add(PERMISSIONS.ROLE_MANAGE);
    finalCodes.add(PERMISSIONS.AUDIT_READ);
    finalCodes.add(PERMISSIONS.DASHBOARD_VIEW);
  }

  const matchedPermissions = await prisma.permission.findMany({
    where: { code: { in: Array.from(finalCodes) } },
    select: { id: true, code: true },
  });

  if (matchedPermissions.length !== finalCodes.size) {
    throw new BadRequestError("One or more permission codes are invalid.");
  }

  await prisma.$transaction(async (tx) => {
    await tx.rolePermission.deleteMany({
      where: { roleId: role.id },
    });

    if (matchedPermissions.length > 0) {
      await tx.rolePermission.createMany({
        data: matchedPermissions.map((perm) => ({
          roleId: role.id,
          permissionId: perm.id,
        })),
      });
    }
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "PERMISSION_CHANGE",
    entityType: "Role",
    entityId: role.id,
    summary: `Updated permissions for role ${role.code} (${matchedPermissions.length} assigned)`,
    metadata: {
      roleCode: role.code,
      permissions: matchedPermissions.map((p) => p.code),
    },
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });

  return getRolesAndPermissions(actor);
}
