import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db/prisma";
import { assertPermission, PERMISSIONS } from "@/lib/permissions/rbac";
import { attendanceReportQuerySchema } from "@/modules/attendance/schemas/attendance.schema";
import { listActiveSubordinateIds } from "@/repositories/employee.repository";
import type { AuthenticatedUser } from "@/types/auth";
import { ForbiddenError } from "@/utils/errors";
import { getExportAdapter, type ExportColumn } from "@/utils/export";

function resolveDateRange(params: {
  startDate?: string;
  endDate?: string;
  month?: string;
}) {
  if (params.month) {
    const [y, m] = params.month.split("-").map(Number);
    return {
      gte: new Date(Date.UTC(y!, m! - 1, 1)),
      lt: new Date(Date.UTC(y!, m!, 1)),
    };
  }
  if (params.startDate || params.endDate) {
    const filter: { gte?: Date; lte?: Date } = {};
    if (params.startDate && !Number.isNaN(Date.parse(params.startDate))) {
      filter.gte = new Date(
        `${new Date(params.startDate).toISOString().slice(0, 10)}T00:00:00.000Z`
      );
    }
    if (params.endDate && !Number.isNaN(Date.parse(params.endDate))) {
      filter.lte = new Date(
        `${new Date(params.endDate).toISOString().slice(0, 10)}T00:00:00.000Z`
      );
    }
    return filter;
  }

  // Default to current month
  const now = new Date();
  return {
    gte: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)),
    lt: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1)),
  };
}

export async function generateAttendanceReport(
  actor: AuthenticatedUser,
  rawQuery: Record<string, unknown>
) {
  assertPermission(actor.role, PERMISSIONS.REPORTS_ATTENDANCE);
  if (actor.role === "EMPLOYEE") {
    throw new ForbiddenError("Employees cannot generate attendance reports.");
  }

  const query = attendanceReportQuerySchema.parse(rawQuery);
  const dateFilter = resolveDateRange(query);

  let scopedEmployeeIds: string[] | undefined;
  if (actor.role === "MANAGER") {
    scopedEmployeeIds = actor.employeeId
      ? await listActiveSubordinateIds(actor.employeeId)
      : [];
    if (query.employeeId && !scopedEmployeeIds.includes(query.employeeId)) {
      throw new ForbiddenError("Cannot generate reports for unassigned employees.");
    }
  }

  const effectiveEmployeeFilter = query.employeeId
    ? { employeeId: query.employeeId }
    : scopedEmployeeIds
      ? { employeeId: { in: scopedEmployeeIds } }
      : {};

  if (query.reportType === "regularization") {
    const rows = await prisma.attendanceRegularization.findMany({
      where: {
        attendanceDate: dateFilter,
        ...effectiveEmployeeFilter,
        ...(query.departmentId
          ? { employee: { departmentId: query.departmentId } }
          : {}),
      },
      orderBy: { attendanceDate: "desc" },
      include: {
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

    const normalized = rows.map((r) => ({
      date: r.attendanceDate.toISOString().slice(0, 10),
      employeeCode: r.employee.employeeCode,
      employeeName: `${r.employee.firstName} ${r.employee.lastName}`,
      department: r.employee.department?.name ?? "Unassigned",
      status: r.status,
      reason: r.reason,
      createdAt: r.createdAt.toISOString().slice(0, 10),
    }));

    const columns: ExportColumn<(typeof normalized)[number]>[] = [
      { key: "date", header: "Date" },
      { key: "employeeCode", header: "Emp Code" },
      { key: "employeeName", header: "Employee" },
      { key: "department", header: "Department" },
      { key: "status", header: "Status" },
      { key: "reason", header: "Reason" },
    ];

    if (query.format === "json") {
      return {
        reportType: query.reportType,
        columns,
        rows: normalized,
      };
    }

    const adapter = getExportAdapter(query.format);
    return adapter.render({
      filename: `hrms-regularization-report`,
      title: "Attendance Regularization Report",
      columns,
      rows: normalized,
      generatedAt: new Date().toISOString(),
      generatedBy: actor.email,
    });
  }

  const attendanceWhere: Prisma.AttendanceWhereInput = {
    attendanceDate: dateFilter,
    ...effectiveEmployeeFilter,
    ...(query.departmentId
      ? { employee: { departmentId: query.departmentId } }
      : {}),
    ...(query.reportType === "late" ? { isLate: true } : {}),
    ...(query.reportType === "early_departure" ? { isEarlyDeparture: true } : {}),
    ...(query.reportType === "overtime"
      ? {
          OR: [
            { calculatedOvertimeMinutes: { gt: 0 } },
            { approvedOvertimeMinutes: { gt: 0 } },
          ],
        }
      : {}),
  };

  const records = await prisma.attendance.findMany({
    where: attendanceWhere,
    orderBy: [{ attendanceDate: "desc" }],
    include: {
      shift: { select: { name: true, code: true } },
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
    const deptMap = new Map<
      string,
      {
        department: string;
        records: number;
        presentOrLate: number;
        lateCount: number;
        earlyDepartures: number;
        workingHours: number;
        calculatedOtHours: number;
        approvedOtHours: number;
      }
    >();

    for (const r of records) {
      const dept = r.employee.department?.name ?? "Unassigned";
      const cur = deptMap.get(dept) ?? {
        department: dept,
        records: 0,
        presentOrLate: 0,
        lateCount: 0,
        earlyDepartures: 0,
        workingHours: 0,
        calculatedOtHours: 0,
        approvedOtHours: 0,
      };
      cur.records += 1;
      if (r.status === "PRESENT" || r.status === "LATE") cur.presentOrLate += 1;
      if (r.isLate) cur.lateCount += 1;
      if (r.isEarlyDeparture) cur.earlyDepartures += 1;
      cur.workingHours = Number(
        (cur.workingHours + r.totalWorkingMinutes / 60).toFixed(2)
      );
      cur.calculatedOtHours = Number(
        (cur.calculatedOtHours + r.calculatedOvertimeMinutes / 60).toFixed(2)
      );
      cur.approvedOtHours = Number(
        (cur.approvedOtHours + r.approvedOvertimeMinutes / 60).toFixed(2)
      );
      deptMap.set(dept, cur);
    }

    const rows = Array.from(deptMap.values());
    const columns: ExportColumn<(typeof rows)[number]>[] = [
      { key: "department", header: "Department" },
      { key: "records", header: "Entries" },
      { key: "presentOrLate", header: "Present" },
      { key: "lateCount", header: "Late" },
      { key: "earlyDepartures", header: "Early Exit" },
      { key: "workingHours", header: "Worked Hrs" },
      { key: "calculatedOtHours", header: "Calc OT Hrs" },
      { key: "approvedOtHours", header: "Appr OT Hrs" },
    ];

    if (query.format === "json") {
      return { reportType: query.reportType, columns, rows };
    }
    return getExportAdapter(query.format).render({
      filename: "hrms-department-attendance-report",
      title: "Department-Wise Attendance Report",
      columns,
      rows,
      generatedAt: new Date().toISOString(),
      generatedBy: actor.email,
    });
  }

  const rows = records.map((r) => ({
    date: r.attendanceDate.toISOString().slice(0, 10),
    employeeCode: r.employee.employeeCode,
    employeeName: `${r.employee.firstName} ${r.employee.lastName}`,
    department: r.employee.department?.name ?? "Unassigned",
    shift: r.shift?.code ?? "—",
    checkIn: r.checkInTime ? r.checkInTime.toISOString().slice(11, 16) : "—",
    checkOut: r.checkOutTime ? r.checkOutTime.toISOString().slice(11, 16) : "—",
    workedHrs: (r.totalWorkingMinutes / 60).toFixed(2),
    breakMin: r.totalBreakMinutes,
    lateMin: r.lateByMinutes,
    earlyMin: r.earlyDepartureMinutes,
    calcOtHrs: (r.calculatedOvertimeMinutes / 60).toFixed(2),
    apprOtHrs: (r.approvedOvertimeMinutes / 60).toFixed(2),
    status: r.status,
  }));

  const columns: ExportColumn<(typeof rows)[number]>[] = [
    { key: "date", header: "Date" },
    { key: "employeeCode", header: "Code" },
    { key: "employeeName", header: "Employee" },
    { key: "department", header: "Department" },
    { key: "shift", header: "Shift" },
    { key: "checkIn", header: "In (UTC)" },
    { key: "checkOut", header: "Out (UTC)" },
    { key: "workedHrs", header: "Worked Hrs" },
    { key: "lateMin", header: "Late (m)" },
    { key: "earlyMin", header: "Early (m)" },
    { key: "calcOtHrs", header: "Calc OT" },
    { key: "apprOtHrs", header: "Appr OT" },
    { key: "status", header: "Status" },
  ];

  if (query.format === "json") {
    return { reportType: query.reportType, columns, rows };
  }

  return getExportAdapter(query.format).render({
    filename: `hrms-${query.reportType}-attendance-report`,
    title: `Enterprise HRMS — ${query.reportType.replace("_", " ").toUpperCase()} Report`,
    columns,
    rows,
    generatedAt: new Date().toISOString(),
    generatedBy: actor.email,
  });
}
