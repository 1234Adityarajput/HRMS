import { prisma } from "@/lib/db/prisma";
import { getServerEnv } from "@/lib/env";
import { hashPassword, timingSafeTokenEqual } from "@/lib/auth/password";
import {
  PERMISSION_DEFINITIONS,
  ROLE_PERMISSIONS,
} from "@/lib/permissions/rbac";
import {
  bootstrapAdminSchema,
  type BootstrapAdminInput,
} from "@/modules/auth/schemas/auth.schema";
import { countAdminUsers } from "@/repositories/user.repository";
import {
  ConflictError,
  ForbiddenError,
  ServiceUnavailableError,
} from "@/utils/errors";
import { SYSTEM_ROLES, type SystemRole } from "@/types/auth";

const ROLE_METADATA: Record<
  SystemRole,
  { name: string; description: string }
> = {
  SUPER_ADMIN: {
    name: "Super Administrator",
    description:
      "Root system owner with full HRMS access and authority to create Admin and HR accounts",
  },
  ADMIN: {
    name: "Administrator",
    description:
      "Full administrative access across company HRMS operations and HR profile creation",
  },
  HR: {
    name: "HR",
    description:
      "Full HRMS operational access across employees, attendance, leaves, onboarding, documents, and exit",
  },
  MANAGER: {
    name: "Manager",
    description:
      "Team leadership access for direct reports, approvals, and delivery",
  },
  EMPLOYEE: {
    name: "Employee",
    description:
      "Self-service employee access for personal profile, time, and requests",
  },
};

export async function getInitialSetupStatus(): Promise<{
  databaseConnected: boolean;
  setupTokenConfigured: boolean;
  hasAdminAccount: boolean;
}> {
  const env = getServerEnv();
  const setupTokenConfigured = Boolean(env.INITIAL_SETUP_TOKEN);

  if (!env.DATABASE_URL) {
    return {
      databaseConnected: false,
      setupTokenConfigured,
      hasAdminAccount: false,
    };
  }

  try {
    const adminCount = await countAdminUsers();
    return {
      databaseConnected: true,
      setupTokenConfigured,
      hasAdminAccount: adminCount > 0,
    };
  } catch {
    return {
      databaseConnected: false,
      setupTokenConfigured,
      hasAdminAccount: false,
    };
  }
}

export async function bootstrapInitialAdmin(
  rawInput: BootstrapAdminInput,
  options: { skipTokenCheck?: boolean; ipAddress?: string | null } = {}
) {
  const input = bootstrapAdminSchema.parse(rawInput);

  if (!options.skipTokenCheck) {
    const expectedToken = getServerEnv().INITIAL_SETUP_TOKEN;
    if (!expectedToken) {
      throw new ServiceUnavailableError(
        "INITIAL_SETUP_TOKEN is not configured on the backend server. Set it in backend/.env or run `npm run setup:admin` via CLI."
      );
    }
    if (!timingSafeTokenEqual(input.setupToken, expectedToken)) {
      throw new ForbiddenError("Invalid initial setup token");
    }
  }

  const passwordHash = await hashPassword(input.adminPassword);

  const result = await prisma.$transaction(async (tx) => {
    const existingAdminCount = await tx.user.count({
      where: { role: { code: "ADMIN" } },
    });

    if (existingAdminCount > 0) {
      throw new ConflictError(
        "Initial admin setup is already complete. This endpoint is permanently locked."
      );
    }

    await tx.role.createMany({
      data: SYSTEM_ROLES.map((roleCode) => ({
        code: roleCode,
        name: ROLE_METADATA[roleCode].name,
        description: ROLE_METADATA[roleCode].description,
        isSystem: true,
      })),
      skipDuplicates: true,
    });

    const roles = await tx.role.findMany({
      where: { code: { in: [...SYSTEM_ROLES] } },
      select: { id: true, code: true },
    });
    const roleMap = new Map<SystemRole, string>(
      roles.map((r) => [r.code, r.id])
    );

    await tx.permission.createMany({
      data: PERMISSION_DEFINITIONS.map((def) => ({
        code: def.code,
        module: def.module,
        action: def.action,
        description: def.description,
      })),
      skipDuplicates: true,
    });

    const allPermissions = await tx.permission.findMany({
      select: { id: true, code: true },
    });
    const permissionMap = new Map<string, string>(
      allPermissions.map((p) => [p.code, p.id])
    );

    const rolePermissionRows: Array<{ roleId: string; permissionId: string }> =
      [];
    for (const roleCode of SYSTEM_ROLES) {
      const roleId = roleMap.get(roleCode);
      if (!roleId) continue;

      for (const permCode of ROLE_PERMISSIONS[roleCode]) {
        const permissionId = permissionMap.get(permCode);
        if (!permissionId) continue;
        rolePermissionRows.push({ roleId, permissionId });
      }
    }

    if (rolePermissionRows.length > 0) {
      await tx.rolePermission.createMany({
        data: rolePermissionRows,
        skipDuplicates: true,
      });
    }

    const existingCompany = await tx.company.findFirst();
    const company =
      existingCompany ??
      (await tx.company.create({
        data: {
          name: input.companyName,
          code: input.companyCode,
          email: input.adminEmail,
          branches: {
            create: {
              name: "Headquarters",
              code: "HQ",
              isHeadquarters: true,
            },
          },
        },
      }));

    const hqBranch = await tx.branch.findFirst({
      where: { companyId: company.id },
      select: { id: true },
    });

    const adminRoleId = roleMap.get("SUPER_ADMIN") ?? roleMap.get("ADMIN");
    if (!adminRoleId) {
      throw new Error("Failed to resolve SUPER_ADMIN/ADMIN role");
    }

    const adminUser = await tx.user.create({
      data: {
        email: input.adminEmail,
        name: input.adminName,
        passwordHash,
        roleId: adminRoleId,
        status: "ACTIVE",
        passwordChangedAt: new Date(),
      },
      select: {
        id: true,
        email: true,
        name: true,
        status: true,
        createdAt: true,
      },
    });

    const nameParts = input.adminName.trim().split(/\s+/);
    const firstName = nameParts[0] ?? input.adminName;
    const lastName =
      nameParts.length > 1 ? nameParts.slice(1).join(" ") : "Administrator";

    const existingEmployee = await tx.employee.findUnique({
      where: { workEmail: input.adminEmail },
      select: { id: true },
    });

    if (!existingEmployee) {
      await tx.employee.create({
        data: {
          companyId: company.id,
          branchId: hqBranch?.id ?? null,
          userId: adminUser.id,
          employeeCode: "EMP-0001",
          firstName,
          lastName,
          workEmail: input.adminEmail,
          joiningDate: new Date(),
          employmentType: "FULL_TIME",
          employmentStatus: "ACTIVE",
          workMode: "ONSITE",
        },
      });
    }

    await tx.auditLog.create({
      data: {
        actorUserId: adminUser.id,
        actorEmail: adminUser.email,
        actorRole: "ADMIN",
        action: "SYSTEM_BOOTSTRAP",
        entityType: "Company",
        entityId: company.id,
        summary: `Initialized Enterprise HRMS for ${company.name} and created initial admin ${adminUser.email}`,
        ipAddress: options.ipAddress ?? null,
      },
    });

    return { companyId: company.id, companyName: company.name, adminUser };
  });

  return result;
}
