import { isFullAccessRole } from "@/types/auth";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db/prisma";
import { assertPermission, PERMISSIONS } from "@/lib/permissions/rbac";
import { getBalancesForEmployeeActor } from "@/modules/leaves/services/leave-config.service";
import { leaveReportQuerySchema } from "@/modules/leaves/schemas/leave.schema";
import { normalizeUtcDateOnly, roundLeaveDays } from "@/modules/leaves/utils/leave-calculator";
import { getPrimaryCompany } from "@/repositories/company.repository";
import { listActiveSubordinateIds } from "@/repositories/employee.repository";
import type { AuthenticatedUser } from "@/types/auth";
import { BadRequestError, ForbiddenError } from "@/utils/errors";
import { getExportAdapter, type ExportColumn } from "@/utils/export";

// =============================================================================
// ROLE-SPECIFIC LEAVE DASHBOARDS
// =============================================================================

export async function getLeaveDashboardForActor(actor: AuthenticatedUser) {
  const year = new Date().getUTCFullYear();
  const today = normalizeUtcDateOnly(new Date());
  const company = await getPrimaryCompany();
  if (!company) throw new BadRequestError("Company record not found");

  if (isFullAccessRole(actor.role)) {
    assertPermission(actor.role, PERMISSIONS.LEAVE_READ_ALL);

    const [
      allApps,
      onLeaveToday,
      upcomingApproved,
      recentApplications,
      leaveTypes,
      pendingCancellations,
    ] = await Promise.all([
      prisma.leaveApplication.findMany({
        where: { companyId: company.id, year },
        select: {
          status: true,
          totalDays: true,
          startDate: true,
          leaveType: { select: { name: true, code: true } },
          employee: { select: { department: { select: { name: true } } } },
        },
      }),
      prisma.leaveApplication.count({
        where: {
          companyId: company.id,
          status: "APPROVED",
          startDate: { lte: today },
          endDate: { gte: today },
        },
      }),
      prisma.leaveApplication.findMany({
        where: {
          companyId: company.id,
          status: "APPROVED",
          startDate: { gt: today },
        },
        orderBy: { startDate: "asc" },
        take: 10,
        include: {
          employee: {
            select: {
              id: true,
              employeeCode: true,
              firstName: true,
              lastName: true,
              department: { select: { name: true } },
            },
          },
          leaveType: { select: { name: true, code: true } },
        },
      }),
      prisma.leaveApplication.findMany({
        where: { companyId: company.id },
        orderBy: { appliedAt: "desc" },
        take: 10,
        include: {
          employee: {
            select: {
              id: true,
              employeeCode: true,
              firstName: true,
              lastName: true,
              department: { select: { name: true } },
            },
          },
          leaveType: { select: { name: true, code: true } },
        },
      }),
      prisma.leaveType.count({ where: { companyId: company.id, isActive: true } }),
      prisma.leaveCancellationRequest.count({ where: { status: "PENDING" } }),
    ]);

    let pendingCount = 0;
    let approvedCount = 0;
    let rejectedCount = 0;
    const byTypeMap = new Map<string, number>();
    const byDeptMap = new Map<string, number>();
    const byMonthMap = new Map<string, number>();

    for (const app of allApps) {
      if (app.status === "PENDING") pendingCount += 1;
      else if (app.status === "APPROVED") {
        approvedCount += 1;
        const tName = app.leaveType.name;
        byTypeMap.set(tName, roundLeaveDays((byTypeMap.get(tName) ?? 0) + Number(app.totalDays)));
        const dName = app.employee.department?.name ?? "Unassigned";
        byDeptMap.set(dName, roundLeaveDays((byDeptMap.get(dName) ?? 0) + Number(app.totalDays)));
        const monthKey = app.startDate.toISOString().slice(0, 7);
        byMonthMap.set(monthKey, roundLeaveDays((byMonthMap.get(monthKey) ?? 0) + Number(app.totalDays)));
      } else if (app.status === "REJECTED") {
        rejectedCount += 1;
      }
    }

    return {
      role: "ADMIN" as const,
      year,
      summary: {
        totalApplications: allApps.length,
        pendingApplications: pendingCount,
        approvedLeaves: approvedCount,
        rejectedLeaves: rejectedCount,
        employeesOnLeaveToday: onLeaveToday,
        activeLeaveTypes: leaveTypes,
        pendingCancellations,
      },
      leaveTypeDistribution: Array.from(byTypeMap.entries()).map(([name, days]) => ({
        name,
        days,
      })),
      departmentDistribution: Array.from(byDeptMap.entries()).map(([name, days]) => ({
        name,
        days,
      })),
      monthlyTrends: Array.from(byMonthMap.entries())
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([month, days]) => ({ month, days })),
      upcomingApproved,
      recentApplications,
    };
  }

  if (actor.role === "MANAGER") {
    assertPermission(actor.role, PERMISSIONS.LEAVE_READ_TEAM);
    const subIds = actor.employeeId ? await listActiveSubordinateIds(actor.employeeId) : [];

    const [
      onLeaveToday,
      pendingCount,
      upcomingTeamLeaves,
      teamApplications,
      ownBalances,
      pendingCancellations,
    ] = await Promise.all([
      prisma.leaveApplication.count({
        where: {
          employeeId: { in: subIds },
          status: "APPROVED",
          startDate: { lte: today },
          endDate: { gte: today },
        },
      }),
      prisma.leaveApplication.count({
        where: { employeeId: { in: subIds }, status: "PENDING" },
      }),
      prisma.leaveApplication.findMany({
        where: {
          employeeId: { in: subIds },
          status: "APPROVED",
          startDate: { gte: today },
        },
        orderBy: { startDate: "asc" },
        take: 10,
        include: {
          employee: {
            select: {
              id: true,
              employeeCode: true,
              firstName: true,
              lastName: true,
              department: { select: { name: true } },
            },
          },
          leaveType: { select: { name: true, code: true } },
        },
      }),
      prisma.leaveApplication.findMany({
        where: { employeeId: { in: subIds } },
        orderBy: { appliedAt: "desc" },
        take: 10,
        include: {
          employee: {
            select: {
              id: true,
              employeeCode: true,
              firstName: true,
              lastName: true,
            },
          },
          leaveType: { select: { name: true, code: true } },
        },
      }),
      actor.employeeId ? getBalancesForEmployeeActor(actor, actor.employeeId, year) : null,
      prisma.leaveCancellationRequest.count({
        where: { status: "PENDING", employeeId: { in: subIds } },
      }),
    ]);

    return {
      role: "MANAGER" as const,
      year,
      summary: {
        totalTeamMembers: subIds.length,
        employeesOnLeaveToday: onLeaveToday,
        pendingApprovals: pendingCount,
        upcomingApprovedCount: upcomingTeamLeaves.length,
        pendingCancellations,
      },
      upcomingTeamLeaves,
      recentTeamApplications: teamApplications,
      ownBalances: ownBalances?.balances ?? [],
    };
  }

  // EMPLOYEE DASHBOARD
  assertPermission(actor.role, PERMISSIONS.LEAVE_SELF);
  if (!actor.employeeId) {
    throw new BadRequestError("Linked employee profile required.");
  }

  const [balResult, myApps] = await Promise.all([
    getBalancesForEmployeeActor(actor, actor.employeeId, year),
    prisma.leaveApplication.findMany({
      where: { employeeId: actor.employeeId, year },
      orderBy: { startDate: "desc" },
      include: {
        leaveType: { select: { name: true, code: true, isPaid: true } },
      },
    }),
  ]);

  let totalAllocated = 0;
  let totalUsed = 0;
  let totalPending = 0;
  let totalAvailable = 0;
  for (const b of balResult.balances) {
    totalAllocated +=
      Number(b.openingBalance) +
      Number(b.annualAllocation) +
      Number(b.accruedBalance) +
      Number(b.carryForwardDays) +
      Number(b.manualAdjustmentDays);
    totalUsed += Number(b.usedDays);
    totalPending += Number(b.pendingDays);
    totalAvailable += Number(b.availableDays);
  }

  const approvedCount = myApps.filter((a) => a.status === "APPROVED").length;
  const pendingCount = myApps.filter((a) => a.status === "PENDING").length;
  const rejectedCount = myApps.filter((a) => a.status === "REJECTED").length;
  const upcomingApproved = myApps
    .filter((a) => a.status === "APPROVED" && a.endDate >= today)
    .sort((a, b) => a.startDate.getTime() - b.startDate.getTime());

  return {
    role: "EMPLOYEE" as const,
    year,
    policy: balResult.policy,
    summary: {
      totalAllocated: roundLeaveDays(totalAllocated),
      availableBalance: roundLeaveDays(totalAvailable),
      usedLeaves: roundLeaveDays(totalUsed),
      pendingLeaves: roundLeaveDays(totalPending),
      pendingRequestsCount: pendingCount,
      approvedRequestsCount: approvedCount,
      rejectedRequestsCount: rejectedCount,
    },
    balances: balResult.balances,
    upcomingApproved,
  };
}

// =============================================================================
// LEAVE CALENDAR (ROLE-SCOPED WITH PRIVACY CONTROLS)
// =============================================================================

export async function getLeaveCalendarForActor(
  actor: AuthenticatedUser,
  params: {
    scope?: "self" | "team" | "company";
    startDate?: string;
    endDate?: string;
    departmentId?: string;
  }
) {
  assertPermission(actor.role, PERMISSIONS.LEAVE_SELF);
  const company = await getPrimaryCompany();
  if (!company) throw new BadRequestError("Company record not found");

  const now = new Date();
  const rangeStart = params.startDate
    ? normalizeUtcDateOnly(params.startDate)
    : new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const rangeEnd = params.endDate
    ? normalizeUtcDateOnly(params.endDate)
    : new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0));

  const requestedScope =
    params.scope ??
    (isFullAccessRole(actor.role) ? "company" : actor.role === "MANAGER" ? "team" : "self");

  const appWhere: Prisma.LeaveApplicationWhereInput = {
    companyId: company.id,
    startDate: { lte: rangeEnd },
    endDate: { gte: rangeStart },
  };

  if (isFullAccessRole(actor.role) && requestedScope === "company") {
    assertPermission(actor.role, PERMISSIONS.LEAVE_READ_ALL);
    appWhere.status = { in: ["APPROVED", "PENDING"] };
    if (params.departmentId) {
      appWhere.employee = { departmentId: params.departmentId };
    }
  } else if (actor.role === "MANAGER" && requestedScope !== "self") {
    assertPermission(actor.role, PERMISSIONS.LEAVE_READ_TEAM);
    const subIds = actor.employeeId ? await listActiveSubordinateIds(actor.employeeId) : [];
    const allowedIds = Array.from(
      new Set([...(actor.employeeId ? [actor.employeeId] : []), ...subIds])
    );
    appWhere.employeeId = { in: allowedIds };
    appWhere.status = { in: ["APPROVED", "PENDING"] };
  } else if (actor.role === "EMPLOYEE" && requestedScope === "team" && actor.employeeId) {
    // Employees may see permitted department colleagues' APPROVED leaves only (no private reasons)
    const me = await prisma.employee.findUnique({
      where: { id: actor.employeeId },
      select: { departmentId: true },
    });
    if (me?.departmentId) {
      appWhere.OR = [
        { employeeId: actor.employeeId, status: { in: ["APPROVED", "PENDING"] } },
        { employee: { departmentId: me.departmentId }, status: "APPROVED" },
      ];
    } else {
      appWhere.employeeId = actor.employeeId;
      appWhere.status = { in: ["APPROVED", "PENDING"] };
    }
  } else {
    if (!actor.employeeId) return { events: [], holidays: [] };
    appWhere.employeeId = actor.employeeId;
    appWhere.status = { in: ["APPROVED", "PENDING"] };
  }

  const [applications, holidays] = await Promise.all([
    prisma.leaveApplication.findMany({
      where: appWhere,
      orderBy: { startDate: "asc" },
      include: {
        leaveType: { select: { id: true, name: true, code: true, isPaid: true } },
        employee: {
          select: {
            id: true,
            employeeCode: true,
            firstName: true,
            lastName: true,
            department: { select: { id: true, name: true } },
          },
        },
      },
    }),
    prisma.holiday.findMany({
      where: {
        companyId: company.id,
        isActive: true,
        date: { gte: rangeStart, lte: rangeEnd },
      },
      orderBy: { date: "asc" },
    }),
  ]);

  // Privacy guard: do not expose private leave reasons to unauthorized peers
  const events = applications.map((a) => {
    const canSeeReason =
      isFullAccessRole(actor.role) ||
      actor.role === "MANAGER" ||
      a.employeeId === actor.employeeId;

    return {
      id: a.id,
      employeeId: a.employeeId,
      employeeCode: a.employee.employeeCode,
      employeeName: `${a.employee.firstName} ${a.employee.lastName}`,
      department: a.employee.department?.name ?? "Unassigned",
      leaveType: a.leaveType.name,
      leaveCode: a.leaveType.code,
      startDate: a.startDate.toISOString().slice(0, 10),
      endDate: a.endDate.toISOString().slice(0, 10),
      totalDays: Number(a.totalDays),
      isHalfDay: a.isHalfDay,
      halfDaySession: a.halfDaySession,
      status: a.status,
      reason: canSeeReason ? a.reason : null,
    };
  });

  return {
    startDate: rangeStart.toISOString().slice(0, 10),
    endDate: rangeEnd.toISOString().slice(0, 10),
    events,
    holidays,
  };
}

// =============================================================================
// LEAVE REPORTS & EXCEL / PDF EXPORTS
// =============================================================================

export async function generateLeaveReport(
  actor: AuthenticatedUser,
  rawQuery: Record<string, unknown>
) {
  assertPermission(actor.role, PERMISSIONS.REPORTS_LEAVE);
  if (actor.role === "EMPLOYEE") {
    throw new ForbiddenError("Employees cannot generate leave management reports.");
  }

  const query = leaveReportQuerySchema.parse(rawQuery);
  const year =
    query.year ??
    (query.month ? Number(query.month.slice(0, 4)) : new Date().getUTCFullYear());

  let scopedEmployeeIds: string[] | undefined;
  if (actor.role === "MANAGER") {
    scopedEmployeeIds = actor.employeeId
      ? await listActiveSubordinateIds(actor.employeeId)
      : [];
    if (query.employeeId && !scopedEmployeeIds.includes(query.employeeId)) {
      throw new ForbiddenError("Cannot generate reports for unassigned employees.");
    }
  }

  const effectiveEmpFilter = query.employeeId
    ? { employeeId: query.employeeId }
    : scopedEmployeeIds
      ? { employeeId: { in: scopedEmployeeIds } }
      : {};

  if (query.reportType === "balance" || query.reportType === "utilization") {
    const balances = await prisma.leaveBalance.findMany({
      where: {
        year,
        ...effectiveEmpFilter,
        ...(query.leaveTypeId ? { leaveTypeId: query.leaveTypeId } : {}),
        ...(query.departmentId ? { employee: { departmentId: query.departmentId } } : {}),
      },
      include: {
        employee: {
          select: {
            employeeCode: true,
            firstName: true,
            lastName: true,
            department: { select: { name: true } },
          },
        },
        leaveType: { select: { name: true, code: true } },
      },
      orderBy: [{ employee: { employeeCode: "asc" } }],
    });

    const rows = balances.map((b) => {
      const allocated =
        Number(b.openingBalance) +
        Number(b.annualAllocation) +
        Number(b.accruedBalance) +
        Number(b.carryForwardDays) +
        Number(b.manualAdjustmentDays);
      const used = Number(b.usedDays);
      const utilizationPct = allocated > 0 ? Math.round((used / allocated) * 100) : 0;
      return {
        employeeCode: b.employee.employeeCode,
        employeeName: `${b.employee.firstName} ${b.employee.lastName}`,
        department: b.employee.department?.name ?? "Unassigned",
        leaveType: `${b.leaveType.name} (${b.leaveType.code})`,
        allocated,
        used,
        pending: Number(b.pendingDays),
        available: Number(b.availableDays),
        utilization: `${utilizationPct}%`,
      };
    });

    const columns: ExportColumn<(typeof rows)[number]>[] = [
      { key: "employeeCode", header: "Emp Code" },
      { key: "employeeName", header: "Employee" },
      { key: "department", header: "Department" },
      { key: "leaveType", header: "Leave Type" },
      { key: "allocated", header: "Allocated" },
      { key: "used", header: "Used" },
      { key: "pending", header: "Pending" },
      { key: "available", header: "Available" },
      { key: "utilization", header: "Utilization" },
    ];

    if (query.format === "json") {
      return { reportType: query.reportType, columns, rows };
    }
    return getExportAdapter(query.format).render({
      filename: `hrms-leave-${query.reportType}-${year}`,
      title: `Leave ${query.reportType === "utilization" ? "Utilization" : "Balance"} Report (${year})`,
      columns,
      rows,
      generatedAt: new Date().toISOString(),
      generatedBy: actor.email,
    });
  }

  let dateFilter: { gte: Date; lt: Date } | undefined;
  if (query.month) {
    const [y, m] = query.month.split("-").map(Number);
    dateFilter = {
      gte: new Date(Date.UTC(y!, m! - 1, 1)),
      lt: new Date(Date.UTC(y!, m!, 1)),
    };
  }

  const apps = await prisma.leaveApplication.findMany({
    where: {
      year,
      ...effectiveEmpFilter,
      ...(query.leaveTypeId ? { leaveTypeId: query.leaveTypeId } : {}),
      ...(query.departmentId ? { employee: { departmentId: query.departmentId } } : {}),
      ...(query.reportType === "pending" ? { status: "PENDING" } : {}),
      ...(dateFilter ? { startDate: dateFilter } : {}),
    },
    orderBy: { startDate: "desc" },
    include: {
      leaveType: { select: { name: true, code: true } },
      employee: {
        select: {
          employeeCode: true,
          firstName: true,
          lastName: true,
          department: { select: { name: true } },
        },
      },
    },
  });

  if (query.reportType === "department") {
    const map = new Map<
      string,
      { department: string; totalApps: number; approvedDays: number; pendingDays: number; rejectedCount: number }
    >();
    for (const a of apps) {
      const dept = a.employee.department?.name ?? "Unassigned";
      const cur = map.get(dept) ?? {
        department: dept,
        totalApps: 0,
        approvedDays: 0,
        pendingDays: 0,
        rejectedCount: 0,
      };
      cur.totalApps += 1;
      if (a.status === "APPROVED") cur.approvedDays = roundLeaveDays(cur.approvedDays + Number(a.totalDays));
      else if (a.status === "PENDING") cur.pendingDays = roundLeaveDays(cur.pendingDays + Number(a.totalDays));
      else if (a.status === "REJECTED") cur.rejectedCount += 1;
      map.set(dept, cur);
    }

    const rows = Array.from(map.values());
    const columns: ExportColumn<(typeof rows)[number]>[] = [
      { key: "department", header: "Department" },
      { key: "totalApps", header: "Applications" },
      { key: "approvedDays", header: "Approved Days" },
      { key: "pendingDays", header: "Pending Days" },
      { key: "rejectedCount", header: "Rejected" },
    ];
    if (query.format === "json") {
      return { reportType: query.reportType, columns, rows };
    }
    return getExportAdapter(query.format).render({
      filename: `hrms-leave-department-${year}`,
      title: `Department Leave Report (${year})`,
      columns,
      rows,
      generatedAt: new Date().toISOString(),
      generatedBy: actor.email,
    });
  }

  if (query.reportType === "leave_type") {
    const map = new Map<
      string,
      { leaveType: string; applications: number; approvedDays: number; pendingDays: number }
    >();
    for (const a of apps) {
      const key = `${a.leaveType.name} (${a.leaveType.code})`;
      const cur = map.get(key) ?? {
        leaveType: key,
        applications: 0,
        approvedDays: 0,
        pendingDays: 0,
      };
      cur.applications += 1;
      if (a.status === "APPROVED") cur.approvedDays = roundLeaveDays(cur.approvedDays + Number(a.totalDays));
      else if (a.status === "PENDING") cur.pendingDays = roundLeaveDays(cur.pendingDays + Number(a.totalDays));
      map.set(key, cur);
    }

    const rows = Array.from(map.values());
    const columns: ExportColumn<(typeof rows)[number]>[] = [
      { key: "leaveType", header: "Leave Type" },
      { key: "applications", header: "Applications" },
      { key: "approvedDays", header: "Approved Days" },
      { key: "pendingDays", header: "Pending Days" },
    ];
    if (query.format === "json") {
      return { reportType: query.reportType, columns, rows };
    }
    return getExportAdapter(query.format).render({
      filename: `hrms-leave-type-${year}`,
      title: `Leave Type Report (${year})`,
      columns,
      rows,
      generatedAt: new Date().toISOString(),
      generatedBy: actor.email,
    });
  }

  // employee / monthly / annual / pending detailed report
  const rows = apps.map((a) => ({
    employeeCode: a.employee.employeeCode,
    employeeName: `${a.employee.firstName} ${a.employee.lastName}`,
    department: a.employee.department?.name ?? "Unassigned",
    leaveType: a.leaveType.code,
    startDate: a.startDate.toISOString().slice(0, 10),
    endDate: a.endDate.toISOString().slice(0, 10),
    days: Number(a.totalDays),
    status: a.status,
  }));

  const columns: ExportColumn<(typeof rows)[number]>[] = [
    { key: "employeeCode", header: "Emp Code" },
    { key: "employeeName", header: "Employee" },
    { key: "department", header: "Department" },
    { key: "leaveType", header: "Type" },
    { key: "startDate", header: "Start Date" },
    { key: "endDate", header: "End Date" },
    { key: "days", header: "Days" },
    { key: "status", header: "Status" },
  ];

  if (query.format === "json") {
    return { reportType: query.reportType, columns, rows };
  }
  return getExportAdapter(query.format).render({
    filename: `hrms-leave-${query.reportType}-${query.month ?? year}`,
    title: `Leave Report — ${query.reportType.toUpperCase()} (${query.month ?? year})`,
    columns,
    rows,
    generatedAt: new Date().toISOString(),
    generatedBy: actor.email,
  });
}
