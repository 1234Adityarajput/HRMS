import { prisma } from "@/lib/db/prisma";
import { findEmployeeByUserId, listActiveSubordinateIds } from "@/repositories/employee.repository";
import { isFullAccessRole, type AuthenticatedUser } from "@/types/auth";

export async function getDashboardForActor(actor: AuthenticatedUser) {
  if (isFullAccessRole(actor.role)) {
    const [
      totalEmployees,
      activeEmployees,
      inactiveEmployees,
      totalDepartments,
      totalManagers,
      recentEmployees,
      departmentsWithCounts,
      statusGroups,
      recentAuditLogs,
    ] = await Promise.all([
      prisma.employee.count(),
      prisma.employee.count({ where: { isActive: true } }),
      prisma.employee.count({ where: { isActive: false } }),
      prisma.department.count({ where: { isActive: true } }),
      prisma.user.count({
        where: { role: { code: "MANAGER" }, status: "ACTIVE" },
      }),
      prisma.employee.findMany({
        orderBy: { createdAt: "desc" },
        take: 6,
        select: {
          id: true,
          employeeCode: true,
          firstName: true,
          lastName: true,
          workEmail: true,
          joiningDate: true,
          employmentStatus: true,
          isActive: true,
          department: { select: { name: true } },
          designation: { select: { title: true } },
        },
      }),
      prisma.department.findMany({
        where: { isActive: true },
        orderBy: { name: "asc" },
        select: {
          id: true,
          name: true,
          code: true,
          _count: { select: { employees: { where: { isActive: true } } } },
        },
      }),
      prisma.employee.groupBy({
        by: ["employmentStatus"],
        _count: { _all: true },
      }),
      prisma.auditLog.findMany({
        orderBy: { createdAt: "desc" },
        take: 6,
        select: {
          id: true,
          actorEmail: true,
          action: true,
          entityType: true,
          summary: true,
          createdAt: true,
        },
      }),
    ]);

    return {
      role: "ADMIN" as const,
      summary: {
        totalEmployees,
        activeEmployees,
        inactiveEmployees,
        totalDepartments,
        totalManagers,
      },
      departmentDistribution: departmentsWithCounts.map((d) => ({
        id: d.id,
        name: d.name,
        code: d.code,
        count: d._count.employees,
      })),
      statusDistribution: statusGroups.map((s) => ({
        status: s.employmentStatus,
        count: s._count._all,
      })),
      recentEmployees,
      recentAuditLogs,
    };
  }

  if (actor.role === "MANAGER") {
    const subordinateIds = actor.employeeId
      ? await listActiveSubordinateIds(actor.employeeId)
      : [];

    if (subordinateIds.length === 0) {
      return {
        role: "MANAGER" as const,
        summary: {
          totalAssignedEmployees: 0,
          activeTeamMembers: 0,
          departmentCount: 0,
        },
        teamDepartmentDistribution: [],
        recentTeamAdditions: [],
        teamMembers: [],
      };
    }

    const teamMembers = await prisma.employee.findMany({
      where: { id: { in: subordinateIds } },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        employeeCode: true,
        firstName: true,
        lastName: true,
        workEmail: true,
        joiningDate: true,
        employmentStatus: true,
        workMode: true,
        isActive: true,
        department: { select: { id: true, name: true, code: true } },
        designation: { select: { id: true, title: true } },
      },
    });

    const deptMap = new Map<
      string,
      { id: string; name: string; code: string; count: number }
    >();
    let activeTeamMembers = 0;

    for (const member of teamMembers) {
      if (member.isActive) activeTeamMembers += 1;
      if (member.department) {
        const current = deptMap.get(member.department.id) ?? {
          id: member.department.id,
          name: member.department.name,
          code: member.department.code,
          count: 0,
        };
        current.count += 1;
        deptMap.set(member.department.id, current);
      }
    }

    return {
      role: "MANAGER" as const,
      summary: {
        totalAssignedEmployees: teamMembers.length,
        activeTeamMembers,
        departmentCount: deptMap.size,
      },
      teamDepartmentDistribution: Array.from(deptMap.values()),
      recentTeamAdditions: teamMembers.slice(0, 5),
      teamMembers,
    };
  }

  // EMPLOYEE dashboard
  const profile = await findEmployeeByUserId(actor.id);
  const primaryManager =
    profile?.managers.find((m) => m.reportingType === "PRIMARY")?.manager ??
    profile?.managers[0]?.manager ??
    null;

  return {
    role: "EMPLOYEE" as const,
    profile: profile
      ? {
          id: profile.id,
          employeeCode: profile.employeeCode,
          fullName: [profile.firstName, profile.middleName, profile.lastName]
            .filter(Boolean)
            .join(" "),
          workEmail: profile.workEmail,
          department: profile.department?.name ?? "Unassigned",
          designation: profile.designation?.title ?? "Unassigned",
          branch: profile.branch?.name ?? "Headquarters",
          reportingManager: primaryManager
            ? `${primaryManager.firstName} ${primaryManager.lastName}`
            : "Not assigned",
          joiningDate: profile.joiningDate,
          employmentStatus: profile.employmentStatus,
          workMode: profile.workMode,
          avatarUrl: profile.avatarUrl,
        }
      : null,
  };
}
