import { isFullAccessRole } from "@/types/auth";
import { prisma } from "@/lib/db/prisma";
import { assertPermission, PERMISSIONS } from "@/lib/permissions/rbac";
import {
  orgChartQuerySchema,
  orgReportQuerySchema,
} from "@/modules/org/schemas/org.schema";
import { getPrimaryCompany } from "@/repositories/company.repository";
import { listActiveSubordinateIds } from "@/repositories/employee.repository";
import type { AuthenticatedUser } from "@/types/auth";
import { BadRequestError, ForbiddenError } from "@/utils/errors";
import { getExportAdapter, type ExportColumn } from "@/utils/export";

// =============================================================================
// INTERACTIVE ORGANIZATION CHART
// =============================================================================

export async function getOrgChartForActor(
  actor: AuthenticatedUser,
  rawQuery: Record<string, unknown>
) {
  assertPermission(actor.role, PERMISSIONS.ORG_CHART_READ);
  const query = orgChartQuerySchema.parse(rawQuery);

  const company = await getPrimaryCompany();
  if (!company) {
    throw new BadRequestError("Company record not found");
  }

  let permittedEmployeeIds: Set<string> | null = null;
  if (actor.role === "MANAGER" && actor.employeeId) {
    const subs = await listActiveSubordinateIds(actor.employeeId);
    permittedEmployeeIds = new Set([actor.employeeId, ...subs]);
  } else if (actor.role === "EMPLOYEE" && actor.employeeId) {
    // Employees see their own department, branch, reporting managers, and peers in their department/teams
    const self = await prisma.employee.findUnique({
      where: { id: actor.employeeId },
      select: {
        id: true,
        departmentId: true,
        branchId: true,
        managers: { where: { isActive: true }, select: { managerId: true } },
        teamMemberships: { where: { isActive: true }, select: { teamId: true } },
      },
    });
    const allowedIds = new Set<string>([actor.employeeId]);
    if (self) {
      for (const m of self.managers) allowedIds.add(m.managerId);
      if (self.departmentId) {
        const deptPeers = await prisma.employee.findMany({
          where: { departmentId: self.departmentId, isActive: true },
          select: { id: true },
        });
        for (const p of deptPeers) allowedIds.add(p.id);
      }
      if (self.teamMemberships.length > 0) {
        const teamPeers = await prisma.teamMember.findMany({
          where: {
            teamId: { in: self.teamMemberships.map((t) => t.teamId) },
            isActive: true,
          },
          select: { employeeId: true },
        });
        for (const tp of teamPeers) allowedIds.add(tp.employeeId);
      }
    }
    permittedEmployeeIds = allowedIds;
  }

  const [branches, departments, teams, employees] = await Promise.all([
    prisma.branch.findMany({
      where: {
        companyId: company.id,
        isActive: true,
        ...(query.branchId ? { id: query.branchId } : {}),
      },
      orderBy: [{ isHeadquarters: "desc" }, { name: "asc" }],
      select: {
        id: true,
        name: true,
        code: true,
        city: true,
        country: true,
        isHeadquarters: true,
        managerEmployee: {
          select: {
            id: true,
            employeeCode: true,
            firstName: true,
            lastName: true,
            designation: { select: { title: true } },
          },
        },
      },
    }),
    prisma.department.findMany({
      where: {
        companyId: company.id,
        isActive: true,
        ...(query.branchId ? { branchId: query.branchId } : {}),
        ...(query.departmentId ? { id: query.departmentId } : {}),
      },
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        code: true,
        branchId: true,
        parentDepartmentId: true,
        headEmployee: {
          select: {
            id: true,
            employeeCode: true,
            firstName: true,
            lastName: true,
            designation: { select: { title: true } },
          },
        },
      },
    }),
    prisma.team.findMany({
      where: {
        companyId: company.id,
        isActive: true,
        ...(query.branchId ? { branchId: query.branchId } : {}),
        ...(query.departmentId ? { departmentId: query.departmentId } : {}),
      },
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        code: true,
        branchId: true,
        departmentId: true,
        leaderEmployee: {
          select: {
            id: true,
            employeeCode: true,
            firstName: true,
            lastName: true,
            designation: { select: { title: true } },
          },
        },
      },
    }),
    prisma.employee.findMany({
      where: {
        companyId: company.id,
        isActive: true,
        ...(query.branchId ? { branchId: query.branchId } : {}),
        ...(query.departmentId ? { departmentId: query.departmentId } : {}),
      },
      orderBy: [{ firstName: "asc" }, { lastName: "asc" }],
      select: {
        id: true,
        employeeCode: true,
        firstName: true,
        lastName: true,
        workEmail: true,
        workLocation: true,
        employmentStatus: true,
        branchId: true,
        departmentId: true,
        designation: { select: { id: true, title: true, level: true } },
        managers: {
          where: { isActive: true },
          select: {
            reportingType: true,
            manager: {
              select: {
                id: true,
                employeeCode: true,
                firstName: true,
                lastName: true,
              },
            },
          },
        },
        teamMemberships: {
          where: { isActive: true },
          select: { teamId: true, roleInTeam: true },
        },
      },
    }),
  ]);

  const searchLower = query.search?.toLowerCase();

  const visibleEmployees = employees.filter((e) => {
    if (permittedEmployeeIds && !permittedEmployeeIds.has(e.id)) {
      return false;
    }
    if (searchLower) {
      const hay =
        `${e.employeeCode} ${e.firstName} ${e.lastName} ${e.designation?.title ?? ""} ${e.workEmail}`.toLowerCase();
      return hay.includes(searchLower);
    }
    return true;
  });

  return {
    company: {
      id: company.id,
      name: company.name,
      code: company.code,
      city: company.city,
      country: company.country,
    },
    branches,
    departments,
    teams,
    employees: visibleEmployees,
  };
}

// =============================================================================
// ORGANIZATION DASHBOARD & ANALYTICS
// =============================================================================

export async function getOrgDashboardForActor(actor: AuthenticatedUser) {
  assertPermission(actor.role, PERMISSIONS.DEPARTMENT_READ);

  const company = await getPrimaryCompany();
  if (!company) throw new BadRequestError("Company record not found");

  const [
    totalBranches,
    totalDepartments,
    totalTeams,
    totalDesignations,
    totalCostCenters,
    branches,
    departments,
    teams,
    recentTransfers,
  ] = await Promise.all([
    prisma.branch.count({ where: { companyId: company.id, isActive: true } }),
    prisma.department.count({ where: { companyId: company.id, isActive: true } }),
    prisma.team.count({ where: { companyId: company.id, isActive: true } }),
    prisma.designation.count({ where: { companyId: company.id, isActive: true } }),
    prisma.costCenter.count({ where: { companyId: company.id, isActive: true } }),
    prisma.branch.findMany({
      where: { companyId: company.id, isActive: true },
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        code: true,
        _count: { select: { employees: { where: { isActive: true } } } },
      },
    }),
    prisma.department.findMany({
      where: { companyId: company.id, isActive: true },
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        code: true,
        _count: { select: { employees: { where: { isActive: true } } } },
      },
    }),
    prisma.team.findMany({
      where: { companyId: company.id, isActive: true },
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        code: true,
        _count: { select: { members: { where: { isActive: true } } } },
      },
    }),
    isFullAccessRole(actor.role)
      ? prisma.employeeTransfer.findMany({
          where: { companyId: company.id },
          orderBy: [{ effectiveDate: "desc" }, { createdAt: "desc" }],
          take: 10,
          include: {
            employee: {
              select: { id: true, employeeCode: true, firstName: true, lastName: true },
            },
            fromDepartment: { select: { name: true } },
            toDepartment: { select: { name: true } },
            fromBranch: { select: { name: true } },
            toBranch: { select: { name: true } },
          },
        })
      : Promise.resolve([]),
  ]);

  return {
    company,
    summary: {
      totalBranches,
      totalDepartments,
      totalTeams,
      totalDesignations,
      totalCostCenters,
    },
    branchDistribution: branches.map((b) => ({
      name: b.name,
      code: b.code,
      employees: b._count.employees,
    })),
    departmentDistribution: departments.map((d) => ({
      name: d.name,
      code: d.code,
      employees: d._count.employees,
    })),
    teamDistribution: teams.map((t) => ({
      name: t.name,
      code: t.code,
      members: t._count.members,
    })),
    recentTransfers,
  };
}

// =============================================================================
// ORGANIZATION REPORTS & EXPORTS (EXCEL / PDF / CSV / JSON)
// =============================================================================

export async function generateOrgReportForActor(
  actor: AuthenticatedUser,
  rawQuery: Record<string, unknown>
) {
  assertPermission(actor.role, PERMISSIONS.REPORTS_ORG);
  if (!isFullAccessRole(actor.role) && actor.role !== "MANAGER") {
    throw new ForbiddenError("Employees cannot generate company organization reports.");
  }

  const query = orgReportQuerySchema.parse(rawQuery);
  const company = await getPrimaryCompany();
  if (!company) throw new BadRequestError("Company record not found");

  if (query.reportType === "branch_distribution") {
    const branches = await prisma.branch.findMany({
      where: {
        companyId: company.id,
        ...(query.branchId ? { id: query.branchId } : {}),
      },
      orderBy: { name: "asc" },
      include: {
        managerEmployee: { select: { firstName: true, lastName: true } },
        _count: {
          select: {
            employees: { where: { isActive: true } },
            departments: { where: { isActive: true } },
            teams: { where: { isActive: true } },
          },
        },
      },
    });
    const rows = branches.map((b) => ({
      code: b.code,
      name: b.name,
      city: b.city ?? "—",
      country: b.country ?? "—",
      manager: b.managerEmployee
        ? `${b.managerEmployee.firstName} ${b.managerEmployee.lastName}`
        : "Unassigned",
      departments: b._count.departments,
      teams: b._count.teams,
      employees: b._count.employees,
      status: b.isActive ? "Active" : "Inactive",
    }));
    const columns: ExportColumn<(typeof rows)[number]>[] = [
      { key: "code", header: "Branch Code" },
      { key: "name", header: "Branch Name" },
      { key: "city", header: "City" },
      { key: "country", header: "Country" },
      { key: "manager", header: "Branch Manager" },
      { key: "departments", header: "Departments" },
      { key: "teams", header: "Teams" },
      { key: "employees", header: "Active Employees" },
      { key: "status", header: "Status" },
    ];
    if (query.format === "json") return { reportType: query.reportType, columns, rows };
    return getExportAdapter(query.format).render({
      filename: "hrms-org-branch-distribution",
      title: "Branch-wise Organization Distribution Report",
      columns,
      rows,
      generatedAt: new Date().toISOString(),
      generatedBy: actor.email,
    });
  }

  if (query.reportType === "department_distribution") {
    const depts = await prisma.department.findMany({
      where: {
        companyId: company.id,
        ...(query.branchId ? { branchId: query.branchId } : {}),
        ...(query.departmentId ? { id: query.departmentId } : {}),
      },
      orderBy: { name: "asc" },
      include: {
        branch: { select: { name: true } },
        headEmployee: { select: { firstName: true, lastName: true } },
        costCenter: { select: { code: true } },
        _count: {
          select: {
            employees: { where: { isActive: true } },
            teams: { where: { isActive: true } },
            subDepartments: { where: { isActive: true } },
          },
        },
      },
    });
    const rows = depts.map((d) => ({
      code: d.code,
      name: d.name,
      branch: d.branch?.name ?? "All Branches",
      head: d.headEmployee
        ? `${d.headEmployee.firstName} ${d.headEmployee.lastName}`
        : "Unassigned",
      costCenter: d.costCenter?.code ?? "—",
      budget: d.annualBudget ? Number(d.annualBudget) : 0,
      teams: d._count.teams,
      employees: d._count.employees,
      status: d.isActive ? "Active" : "Inactive",
    }));
    const columns: ExportColumn<(typeof rows)[number]>[] = [
      { key: "code", header: "Dept Code" },
      { key: "name", header: "Department" },
      { key: "branch", header: "Branch" },
      { key: "head", header: "Department Head" },
      { key: "costCenter", header: "Cost Center" },
      { key: "budget", header: "Budget" },
      { key: "teams", header: "Teams" },
      { key: "employees", header: "Active Employees" },
      { key: "status", header: "Status" },
    ];
    if (query.format === "json") return { reportType: query.reportType, columns, rows };
    return getExportAdapter(query.format).render({
      filename: "hrms-org-department-distribution",
      title: "Department-wise Organization Distribution Report",
      columns,
      rows,
      generatedAt: new Date().toISOString(),
      generatedBy: actor.email,
    });
  }

  if (query.reportType === "team_distribution") {
    const teams = await prisma.team.findMany({
      where: {
        companyId: company.id,
        ...(query.branchId ? { branchId: query.branchId } : {}),
        ...(query.departmentId ? { departmentId: query.departmentId } : {}),
      },
      orderBy: { name: "asc" },
      include: {
        branch: { select: { name: true } },
        department: { select: { name: true } },
        leaderEmployee: { select: { firstName: true, lastName: true } },
        _count: { select: { members: { where: { isActive: true } } } },
      },
    });
    const rows = teams.map((t) => ({
      code: t.code,
      name: t.name,
      department: t.department.name,
      branch: t.branch?.name ?? "—",
      leader: t.leaderEmployee
        ? `${t.leaderEmployee.firstName} ${t.leaderEmployee.lastName}`
        : "Unassigned",
      members: t._count.members,
      status: t.isActive ? "Active" : "Inactive",
    }));
    const columns: ExportColumn<(typeof rows)[number]>[] = [
      { key: "code", header: "Team Code" },
      { key: "name", header: "Team Name" },
      { key: "department", header: "Department" },
      { key: "branch", header: "Branch" },
      { key: "leader", header: "Team Leader" },
      { key: "members", header: "Active Members" },
      { key: "status", header: "Status" },
    ];
    if (query.format === "json") return { reportType: query.reportType, columns, rows };
    return getExportAdapter(query.format).render({
      filename: "hrms-org-team-distribution",
      title: "Team-wise Organization Distribution Report",
      columns,
      rows,
      generatedAt: new Date().toISOString(),
      generatedBy: actor.email,
    });
  }

  if (query.reportType === "reporting_hierarchy") {
    const subIds =
      actor.role === "MANAGER" && actor.employeeId
        ? await listActiveSubordinateIds(actor.employeeId)
        : null;
    const edges = await prisma.reportingManager.findMany({
      where: subIds ? { employeeId: { in: subIds } } : {},
      orderBy: [{ isActive: "desc" }, { effectiveFrom: "desc" }],
      include: {
        employee: {
          select: {
            employeeCode: true,
            firstName: true,
            lastName: true,
            department: { select: { name: true } },
            designation: { select: { title: true } },
          },
        },
        manager: {
          select: {
            employeeCode: true,
            firstName: true,
            lastName: true,
            designation: { select: { title: true } },
          },
        },
      },
    });
    const rows = edges.map((e) => ({
      empCode: e.employee.employeeCode,
      employee: `${e.employee.firstName} ${e.employee.lastName}`,
      department: e.employee.department?.name ?? "—",
      designation: e.employee.designation?.title ?? "—",
      manager: `${e.manager.firstName} ${e.manager.lastName} (${e.manager.employeeCode})`,
      reportingType: e.reportingType,
      effectiveFrom: e.effectiveFrom.toISOString().slice(0, 10),
      status: e.isActive ? "Active" : "Historical",
    }));
    const columns: ExportColumn<(typeof rows)[number]>[] = [
      { key: "empCode", header: "Emp Code" },
      { key: "employee", header: "Employee" },
      { key: "department", header: "Department" },
      { key: "designation", header: "Designation" },
      { key: "manager", header: "Reporting Manager" },
      { key: "reportingType", header: "Type" },
      { key: "effectiveFrom", header: "Effective From" },
      { key: "status", header: "Status" },
    ];
    if (query.format === "json") return { reportType: query.reportType, columns, rows };
    return getExportAdapter(query.format).render({
      filename: "hrms-org-reporting-hierarchy",
      title: "Organizational Reporting Hierarchy Report",
      columns,
      rows,
      generatedAt: new Date().toISOString(),
      generatedBy: actor.email,
    });
  }

  // transfer_history
  const subIds =
    actor.role === "MANAGER" && actor.employeeId
      ? await listActiveSubordinateIds(actor.employeeId)
      : null;
  const transfers = await prisma.employeeTransfer.findMany({
    where: {
      companyId: company.id,
      ...(subIds ? { employeeId: { in: subIds } } : {}),
    },
    orderBy: [{ effectiveDate: "desc" }, { createdAt: "desc" }],
    include: {
      employee: { select: { employeeCode: true, firstName: true, lastName: true } },
      fromBranch: { select: { name: true } },
      toBranch: { select: { name: true } },
      fromDepartment: { select: { name: true } },
      toDepartment: { select: { name: true } },
      fromDesignation: { select: { title: true } },
      toDesignation: { select: { title: true } },
    },
  });
  const rows = transfers.map((t) => ({
    effectiveDate: t.effectiveDate.toISOString().slice(0, 10),
    empCode: t.employee.employeeCode,
    employee: `${t.employee.firstName} ${t.employee.lastName}`,
    branchChange: `${t.fromBranch?.name ?? "—"} -> ${t.toBranch?.name ?? "Unchanged"}`,
    deptChange: `${t.fromDepartment?.name ?? "—"} -> ${t.toDepartment?.name ?? "Unchanged"}`,
    desigChange: `${t.fromDesignation?.title ?? "—"} -> ${t.toDesignation?.title ?? "Unchanged"}`,
    reason: t.reason,
    status: t.status,
  }));
  const columns: ExportColumn<(typeof rows)[number]>[] = [
    { key: "effectiveDate", header: "Effective Date" },
    { key: "empCode", header: "Emp Code" },
    { key: "employee", header: "Employee" },
    { key: "branchChange", header: "Branch Transfer" },
    { key: "deptChange", header: "Department Transfer" },
    { key: "desigChange", header: "Designation Change" },
    { key: "reason", header: "Reason" },
    { key: "status", header: "Status" },
  ];
  if (query.format === "json") return { reportType: query.reportType, columns, rows };
  return getExportAdapter(query.format).render({
    filename: "hrms-org-transfer-history",
    title: "Employee Organizational Transfer History Report",
    columns,
    rows,
    generatedAt: new Date().toISOString(),
    generatedBy: actor.email,
  });
}
