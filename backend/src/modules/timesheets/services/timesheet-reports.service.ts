import { prisma } from "@/lib/db/prisma";
import { getPrimaryCompany } from "@/repositories/company.repository";
import { NotFoundError } from "@/utils/errors";
import type { AuthenticatedUser } from "@/types/auth";

export async function getTimesheetDashboard(actor: AuthenticatedUser) {
  const company = await getPrimaryCompany();
  if (!company) throw new NotFoundError("Company not found.");

  const entryWhere: Record<string, unknown> = { companyId: company.id };
  const tsWhere: Record<string, unknown> = { companyId: company.id };
  if (actor.role === "EMPLOYEE" && actor.employeeId) {
    entryWhere.employeeId = actor.employeeId;
    tsWhere.employeeId = actor.employeeId;
  }

  const [entries, pendingApprovals, approvedTimesheets, rejectedTimesheets] =
    await Promise.all([
      prisma.timesheetEntry.findMany({
        where: entryWhere,
        select: { totalHours: true, status: true, isOvertime: true },
      }),
      prisma.timesheet.count({ where: { ...tsWhere, status: "SUBMITTED" } }),
      prisma.timesheet.count({ where: { ...tsWhere, status: "APPROVED" } }),
      prisma.timesheet.count({ where: { ...tsWhere, status: "REJECTED" } }),
    ]);

  const totalLoggedHours = entries.reduce(
    (sum, e) => sum + Number(e.totalHours),
    0
  );
  const approvedHours = entries
    .filter((e) => e.status === "APPROVED")
    .reduce((sum, e) => sum + Number(e.totalHours), 0);
  const overtimeHours = entries
    .filter((e) => e.isOvertime)
    .reduce((sum, e) => sum + Number(e.totalHours), 0);

  return {
    totalLoggedHours: Number(totalLoggedHours.toFixed(2)),
    approvedHours: Number(approvedHours.toFixed(2)),
    overtimeHours: Number(overtimeHours.toFixed(2)),
    pendingApprovals,
    approvedTimesheets,
    rejectedTimesheets,
  };
}

export async function getAttendanceReconciliation(
  actor: AuthenticatedUser,
  filters: { startDate?: string; endDate?: string; employeeId?: string }
) {
  const company = await getPrimaryCompany();
  if (!company) throw new NotFoundError("Company not found.");

  const end = filters.endDate ? new Date(filters.endDate) : new Date();
  const start = filters.startDate
    ? new Date(filters.startDate)
    : new Date(end.getTime() - 14 * 86400000);

  const empWhere: Record<string, unknown> = {
    companyId: company.id,
    isActive: true,
  };
  if (actor.role === "EMPLOYEE" && actor.employeeId) {
    empWhere.id = actor.employeeId;
  } else if (filters.employeeId) {
    empWhere.id = filters.employeeId;
  }

  const [attendances, entries] = await Promise.all([
    prisma.attendance.findMany({
      where: {
        companyId: company.id,
        attendanceDate: { gte: start, lte: end },
        ...(empWhere.id ? { employeeId: empWhere.id as string } : {}),
      },
      include: {
        employee: {
          select: { id: true, firstName: true, lastName: true, employeeCode: true },
        },
      },
    }),
    prisma.timesheetEntry.findMany({
      where: {
        companyId: company.id,
        workDate: { gte: start, lte: end },
        ...(empWhere.id ? { employeeId: empWhere.id as string } : {}),
      },
      include: {
        employee: {
          select: { id: true, firstName: true, lastName: true, employeeCode: true },
        },
      },
    }),
  ]);

  const map = new Map<
    string,
    {
      employeeId: string;
      employeeName: string;
      employeeCode: string;
      date: string;
      attendanceHours: number;
      timesheetHours: number;
      discrepancy: number;
      status: string;
    }
  >();

  for (const att of attendances) {
    const dateKey = att.attendanceDate.toISOString().slice(0, 10);
    const key = `${att.employeeId}_${dateKey}`;
    const attHours = Number(((att.totalWorkingMinutes ?? 0) / 60).toFixed(2));
    map.set(key, {
      employeeId: att.employeeId,
      employeeName: `${att.employee.firstName} ${att.employee.lastName}`,
      employeeCode: att.employee.employeeCode,
      date: dateKey,
      attendanceHours: attHours,
      timesheetHours: 0,
      discrepancy: attHours,
      status: "MISSING_TIMESHEET",
    });
  }

  for (const entry of entries) {
    const dateKey = entry.workDate.toISOString().slice(0, 10);
    const key = `${entry.employeeId}_${dateKey}`;
    const existing = map.get(key) ?? {
      employeeId: entry.employeeId,
      employeeName: `${entry.employee.firstName} ${entry.employee.lastName}`,
      employeeCode: entry.employee.employeeCode,
      date: dateKey,
      attendanceHours: 0,
      timesheetHours: 0,
      discrepancy: 0,
      status: "NO_ATTENDANCE",
    };
    existing.timesheetHours = Number(
      (existing.timesheetHours + Number(entry.totalHours)).toFixed(2)
    );
    existing.discrepancy = Number(
      (existing.attendanceHours - existing.timesheetHours).toFixed(2)
    );
    existing.status =
      existing.attendanceHours === 0
        ? "NO_ATTENDANCE"
        : Math.abs(existing.discrepancy) > 0.5
          ? "MISMATCH"
          : "MATCHED";
    map.set(key, existing);
  }

  return Array.from(map.values()).sort((a, b) => b.date.localeCompare(a.date));
}
