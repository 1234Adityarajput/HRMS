import { prisma } from "@/lib/db/prisma";
import type { SystemRole } from "@/types/auth";

export async function listRolesWithPermissions() {
  const [roles, permissions] = await Promise.all([
    prisma.role.findMany({
      orderBy: { code: "asc" },
      select: {
        id: true,
        code: true,
        name: true,
        description: true,
        isSystem: true,
        _count: { select: { users: true } },
        permissions: {
          select: {
            permission: {
              select: {
                id: true,
                code: true,
                module: true,
                action: true,
                description: true,
              },
            },
          },
        },
      },
    }),
    prisma.permission.findMany({
      orderBy: [{ module: "asc" }, { action: "asc" }],
      select: {
        id: true,
        code: true,
        module: true,
        action: true,
        description: true,
      },
    }),
  ]);

  return { roles, permissions };
}

export async function checkRoleHasDbPermission(
  roleCode: SystemRole,
  permissionCode: string
): Promise<boolean | null> {
  try {
    const [permExists, role] = await Promise.all([
      prisma.permission.findUnique({
        where: { code: permissionCode },
        select: { id: true },
      }),
      prisma.role.findUnique({
        where: { code: roleCode },
        select: {
          id: true,
          permissions: {
            where: { permission: { code: permissionCode } },
            select: { id: true },
          },
        },
      }),
    ]);
    if (!permExists || !role) return null;
    return role.permissions.length > 0;
  } catch {
    return null;
  }
}
