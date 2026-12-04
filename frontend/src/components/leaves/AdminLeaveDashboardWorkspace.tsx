"use client";

import * as React from "react";
import Link from "next/link";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  CalendarCheck,
  CalendarOff,
  Clock,
  FileText,
  ShieldCheck,
  Wallet,
  XCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { DashboardCard } from "@/components/shared/DashboardCard";
import { DataTable, type DataTableColumn } from "@/components/shared/DataTable";
import { ErrorState } from "@/components/shared/ErrorState";
import { FilterBar } from "@/components/shared/FilterBar";
import { LoadingState } from "@/components/shared/LoadingState";
import { formatDateDisplay } from "@/components/attendance/attendance-formatters";
import {
  formatLeaveDays,
  getLeaveStatusVariant,
} from "@/components/leaves/leave-formatters";
import { PageHeader } from "@/layouts/PageHeader";
import {
  fetchDepartments,
  fetchEmployees,
  fetchLeaveApplications,
  fetchLeaveDashboard,
  fetchLeaveTypes,
} from "@/services/hrms.service";
import type { ApiPaginationMeta } from "@/types/api";
import type {
  DepartmentSummary,
  EmployeeSummary,
  LeaveApplicationItem,
  LeaveDashboardData,
  LeaveTypeItem,
} from "@/types/hrms";

const SELECT_CLS =
  "h-9 rounded-lg border border-input bg-card px-2.5 text-xs text-foreground outline-none focus-visible:border-ring";

export function AdminLeaveDashboardWorkspace() {
  const [dashboard, setDashboard] = React.useState<LeaveDashboardData | null>(
    null
  );
  const [apps, setApps] = React.useState<LeaveApplicationItem[]>([]);
  const [pagination, setPagination] = React.useState<ApiPaginationMeta>();
  const [departments, setDepartments] = React.useState<DepartmentSummary[]>([]);
  const [leaveTypes, setLeaveTypes] = React.useState<LeaveTypeItem[]>([]);
  const [employees, setEmployees] = React.useState<EmployeeSummary[]>([]);

  const [employeeId, setEmployeeId] = React.useState("");
  const [departmentId, setDepartmentId] = React.useState("");
  const [leaveTypeId, setLeaveTypeId] = React.useState("");
  const [status, setStatus] = React.useState("");
  const [page, setPage] = React.useState(1);

  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [reloadKey, setReloadKey] = React.useState(0);

  const triggerReload = React.useCallback(() => {
    setIsLoading(true);
    setReloadKey((k) => k + 1);
  }, []);

  React.useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const [dashRes, appsRes, deptRes, ltRes, empRes] = await Promise.all([
          fetchLeaveDashboard(),
          fetchLeaveApplications({
            scope: "all",
            page,
            pageSize: 12,
            employeeId: employeeId || undefined,
            departmentId: departmentId || undefined,
            leaveTypeId: leaveTypeId || undefined,
            status: status || undefined,
          }),
          fetchDepartments({ pageSize: 50 }),
          fetchLeaveTypes({ pageSize: 50 }),
          fetchEmployees({ pageSize: 100 }),
        ]);
        if (cancelled) return;
        if (!dashRes.success) {
          setError(dashRes.error.message ?? "Failed to load admin leave overview");
          return;
        }
        setDashboard(dashRes.data);
        if (appsRes.success) {
          setApps(appsRes.data);
          setPagination(appsRes.meta?.pagination);
        }
        if (deptRes.success) setDepartments(deptRes.data);
        if (ltRes.success) setLeaveTypes(ltRes.data);
        if (empRes.success) setEmployees(empRes.data);
        setError(null);
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Failed to load admin dashboard"
          );
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [page, employeeId, departmentId, leaveTypeId, status, reloadKey]);

  if (isLoading && !dashboard) return <LoadingState variant="cards" rows={4} />;
  if (error) return <ErrorState description={error} onRetry={triggerReload} />;

  const sum = dashboard?.summary ?? {};

  const cols: DataTableColumn<LeaveApplicationItem>[] = [
    {
      key: "employee",
      header: "Employee",
      cell: (a) => (
        <div>
          <p className="font-medium">
            {a.employee.firstName} {a.employee.lastName}
          </p>
          <p className="text-xs text-muted-foreground">
            {a.employee.employeeCode} •{" "}
            {a.employee.department?.name ?? "Unassigned"}
          </p>
        </div>
      ),
    },
    {
      key: "leaveType",
      header: "Type",
      cell: (a) => (
        <Badge variant="outline">
          {a.leaveType.name} ({formatLeaveDays(a.totalDays)}d)
        </Badge>
      ),
    },
    {
      key: "dates",
      header: "Dates",
      cell: (a) => (
        <span className="text-xs">
          {formatDateDisplay(a.startDate)} → {formatDateDisplay(a.endDate)}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      cell: (a) => (
        <Badge variant={getLeaveStatusVariant(a.status)}>{a.status}</Badge>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Leave Administration"
        description="Company-wide leave analytics, distributions, application oversight, policies, and balance adjustments."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" asChild>
              <Link href="/leaves/types">
                <FileText className="size-4" />
                Leave Types
              </Link>
            </Button>
            <Button variant="outline" size="sm" asChild>
              <Link href="/leaves/policies">
                <ShieldCheck className="size-4" />
                Policies
              </Link>
            </Button>
            <Button variant="outline" size="sm" asChild>
              <Link href="/leaves/balances">
                <Wallet className="size-4" />
                Adjust Balances
              </Link>
            </Button>
            <Button size="sm" asChild>
              <Link href="/leaves/approvals">Approvals Queue</Link>
            </Button>
          </div>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <DashboardCard
          title="Total Applications"
          value={sum.totalApplications ?? 0}
          subtitle={`Year ${dashboard?.year ?? ""}`}
          icon={CalendarOff}
          iconTone="slate"
        />
        <DashboardCard
          title="Pending Review"
          value={sum.pendingApplications ?? 0}
          subtitle={`Cancellations: ${sum.pendingCancellations ?? 0}`}
          icon={Clock}
          iconTone="amber"
        />
        <DashboardCard
          title="Approved"
          value={sum.approvedLeaves ?? 0}
          subtitle="Completed or upcoming"
          icon={CalendarCheck}
          iconTone="emerald"
        />
        <DashboardCard
          title="Rejected"
          value={sum.rejectedLeaves ?? 0}
          subtitle="Declined requests"
          icon={XCircle}
          iconTone="slate"
        />
        <DashboardCard
          title="On Leave Today"
          value={sum.employeesOnLeaveToday ?? 0}
          subtitle={`Active leave types: ${sum.activeLeaveTypes ?? 0}`}
          icon={CalendarCheck}
          iconTone="indigo"
        />
      </div>

      {/* Charts: Leave Type Distribution & Monthly Trends */}
      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Leave Type Distribution (Approved Days)
            </CardTitle>
            <CardDescription>Breakdown across active categories</CardDescription>
          </CardHeader>
          <CardContent className="h-64">
            {(dashboard?.leaveTypeDistribution ?? []).length === 0 ? (
              <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
                No approved leave data yet to chart.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={dashboard?.leaveTypeDistribution ?? []}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="days" fill="#4f46e5" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Department Leave Distribution & Monthly Trend
            </CardTitle>
            <CardDescription>Approved days by department</CardDescription>
          </CardHeader>
          <CardContent className="h-64">
            {(dashboard?.departmentDistribution ?? []).length === 0 ? (
              <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
                No department leave data yet.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={dashboard?.departmentDistribution ?? []}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="days" fill="#0ea5e9" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      <FilterBar
        hasActiveFilters={Boolean(
          employeeId || departmentId || leaveTypeId || status
        )}
        onReset={() => {
          setIsLoading(true);
          setEmployeeId("");
          setDepartmentId("");
          setLeaveTypeId("");
          setStatus("");
          setPage(1);
        }}
      >
        <select
          value={employeeId}
          onChange={(e) => {
            setIsLoading(true);
            setEmployeeId(e.target.value);
            setPage(1);
          }}
          className={SELECT_CLS}
        >
          <option value="">All employees</option>
          {employees.map((emp) => (
            <option key={emp.id} value={emp.id}>
              {emp.employeeCode} — {emp.firstName} {emp.lastName}
            </option>
          ))}
        </select>

        <select
          value={departmentId}
          onChange={(e) => {
            setIsLoading(true);
            setDepartmentId(e.target.value);
            setPage(1);
          }}
          className={SELECT_CLS}
        >
          <option value="">All departments</option>
          {departments.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </select>

        <select
          value={leaveTypeId}
          onChange={(e) => {
            setIsLoading(true);
            setLeaveTypeId(e.target.value);
            setPage(1);
          }}
          className={SELECT_CLS}
        >
          <option value="">All leave types</option>
          {leaveTypes.map((lt) => (
            <option key={lt.id} value={lt.id}>
              {lt.name}
            </option>
          ))}
        </select>

        <select
          value={status}
          onChange={(e) => {
            setIsLoading(true);
            setStatus(e.target.value);
            setPage(1);
          }}
          className={SELECT_CLS}
        >
          <option value="">All statuses</option>
          <option value="PENDING">Pending</option>
          <option value="APPROVED">Approved</option>
          <option value="REJECTED">Rejected</option>
          <option value="CANCELLED">Cancelled</option>
          <option value="WITHDRAWN">Withdrawn</option>
        </select>
      </FilterBar>

      <DataTable
        columns={cols}
        data={apps}
        keyExtractor={(a) => a.id}
        isLoading={isLoading}
        pagination={pagination}
        onPageChange={(next) => {
          setIsLoading(true);
          setPage(next);
        }}
        emptyTitle="No leave records found"
        emptyDescription="Company-wide leave records matching your filters appear here."
      />
    </div>
  );
}
