"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Calculator,
  CheckCircle2,
  Clock,
  IndianRupee,
  TrendingUp,
  Users,
  Wallet,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { DashboardCard } from "@/components/shared/DashboardCard";
import { DataTable, type DataTableColumn } from "@/components/shared/DataTable";
import { ErrorState } from "@/components/shared/ErrorState";
import { LoadingState } from "@/components/shared/LoadingState";
import {
  formatInr,
  formatMonthKey,
  getCurrentMonthKey,
  getPayrollBadgeVariant,
  getStatusBadgeLabel,
} from "@/components/payroll/payroll-formatters";
import { PageHeader } from "@/layouts/PageHeader";
import {
  fetchDepartments,
  fetchPayrollDashboard,
} from "@/services/hrms.service";
import type {
  DepartmentSummary,
  PayrollDashboardData,
  PayrollRunItem,
} from "@/types/hrms";

export function AdminPayrollDashboardWorkspace() {
  const [data, setData] = React.useState<PayrollDashboardData | null>(null);
  const [departments, setDepartments] = React.useState<DepartmentSummary[]>([]);
  const [monthKey, setMonthKey] = React.useState(getCurrentMonthKey());
  const [departmentId, setDepartmentId] = React.useState("ALL");
  const [statusFilter, setStatusFilter] = React.useState("ALL");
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
        const [dashRes, deptRes] = await Promise.all([
          fetchPayrollDashboard({
            monthKey,
            departmentId: departmentId === "ALL" ? undefined : departmentId,
            status: statusFilter === "ALL" ? undefined : statusFilter,
          }),
          fetchDepartments({ page: 1, pageSize: 100 }),
        ]);
        if (cancelled) return;
        if (!dashRes.success) {
          setError(dashRes.error.message);
          return;
        }
        setError(null);
        setData(dashRes.data ?? null);
        if (deptRes.success && deptRes.data) setDepartments(deptRes.data);
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Failed to load payroll dashboard"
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
  }, [reloadKey, monthKey, departmentId, statusFilter]);

  if (isLoading) return <LoadingState variant="page" />;
  if (error || !data) {
    return (
      <ErrorState
        description={error ?? "Payroll dashboard unavailable"}
        onRetry={triggerReload}
      />
    );
  }

  const runColumns: DataTableColumn<PayrollRunItem>[] = [
    {
      key: "month",
      header: "Period",
      cell: (row) => (
        <div>
          <p className="font-medium text-foreground">
            {formatMonthKey(row.monthKey)} · Run #{row.runNumber}
          </p>
          <p className="text-xs text-muted-foreground">FY {row.financialYear}</p>
        </div>
      ),
    },
    {
      key: "employees",
      header: "Employees",
      cell: (row) => (
        <span>
          {row.totalEmployees}
          {row.errorCount > 0 ? (
            <span className="ml-2 text-xs text-rose-600">
              ({row.errorCount} errors)
            </span>
          ) : null}
        </span>
      ),
    },
    {
      key: "gross",
      header: "Gross Salary",
      cell: (row) => formatInr(row.totalGross),
    },
    {
      key: "deductions",
      header: "Deductions",
      cell: (row) => formatInr(row.totalDeductions),
    },
    {
      key: "net",
      header: "Net Payable",
      cell: (row) => (
        <span className="font-semibold">{formatInr(row.totalNet)}</span>
      ),
    },
    {
      key: "status",
      header: "Status",
      cell: (row) => (
        <Badge variant={getPayrollBadgeVariant(row.status)}>
          {getStatusBadgeLabel(row.status)}
        </Badge>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Payroll Administration Dashboard"
        description="Executive payroll metrics, statutory deductions summary, monthly expense trend, and department distribution."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" asChild>
              <Link href="/payroll/salaries">Employee Salaries</Link>
            </Button>
            <Button asChild>
              <Link href="/payroll/process">
                <Calculator className="mr-2 h-4 w-4" />
                Process Payroll
              </Link>
            </Button>
          </div>
        }
      />

      <div className="flex flex-wrap items-center gap-3 rounded-xl border bg-card p-4">
        <div className="w-44">
          <Input
            type="month"
            value={monthKey}
            onChange={(e) => {
              setIsLoading(true);
              setMonthKey(e.target.value);
            }}
          />
        </div>
        <div className="w-52">
          <Select
            value={departmentId}
            onValueChange={(v) => {
              setIsLoading(true);
              setDepartmentId(v);
            }}
          >
            <SelectTrigger>
              <SelectValue placeholder="All Departments" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Departments</SelectItem>
              {departments.map((d) => (
                <SelectItem key={d.id} value={d.id}>
                  {d.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="w-48">
          <Select
            value={statusFilter}
            onValueChange={(v) => {
              setIsLoading(true);
              setStatusFilter(v);
            }}
          >
            <SelectTrigger>
              <SelectValue placeholder="All Statuses" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Statuses</SelectItem>
              <SelectItem value="CALCULATED">Calculated</SelectItem>
              <SelectItem value="PENDING_APPROVAL">Pending Approval</SelectItem>
              <SelectItem value="APPROVED">Approved</SelectItem>
              <SelectItem value="FINALIZED">Finalized</SelectItem>
              <SelectItem value="PAID">Paid</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <DashboardCard
          title="Eligible Employees"
          value={data.summary.eligibleEmployees}
          subtitle={`Month: ${formatMonthKey(data.currentMonthKey)}`}
          icon={Users}
          iconTone="indigo"
        />
        <DashboardCard
          title="Total Gross Salary"
          value={formatInr(data.summary.totalGrossSalary)}
          subtitle={`Deductions: ${formatInr(data.summary.totalDeductions)}`}
          icon={TrendingUp}
          iconTone="sky"
        />
        <DashboardCard
          title="Total Net Payable"
          value={formatInr(data.summary.totalNetSalary)}
          subtitle={`Finalized Runs: ${data.summary.finalizedRuns}`}
          icon={IndianRupee}
          iconTone="emerald"
        />
        <DashboardCard
          title="Payroll Errors & Queue"
          value={data.summary.employeesWithErrors}
          subtitle={`Pending Approval: ${data.summary.pendingApproval} · Draft/Calc: ${data.summary.pendingProcessing}`}
          icon={
            data.summary.employeesWithErrors > 0 ? AlertTriangle : CheckCircle2
          }
          iconTone={data.summary.employeesWithErrors > 0 ? "amber" : "emerald"}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-4">
        <Card className="p-4">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Clock className="h-3.5 w-3.5" /> Pending Processing
          </div>
          <p className="mt-1 text-xl font-bold">{data.summary.pendingProcessing}</p>
        </Card>
        <Card className="p-4">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Wallet className="h-3.5 w-3.5" /> Pending Approval
          </div>
          <p className="mt-1 text-xl font-bold">{data.summary.pendingApproval}</p>
        </Card>
        <Card className="p-4">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <CheckCircle2 className="h-3.5 w-3.5 text-sky-600" /> Approved
          </div>
          <p className="mt-1 text-xl font-bold">{data.summary.approvedRuns}</p>
        </Card>
        <Card className="p-4">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> Finalized / Paid
          </div>
          <p className="mt-1 text-xl font-bold">{data.summary.finalizedRuns}</p>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Monthly Payroll Expense Trend</CardTitle>
            <CardDescription>
              Gross vs Net disbursement trend from recorded payroll runs.
            </CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            {data.monthlyExpenseTrend.length === 0 ? (
              <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                Calculate your first payroll run to populate expense trends.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.monthlyExpenseTrend}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                  <XAxis dataKey="monthKey" fontSize={12} />
                  <YAxis fontSize={12} />
                  <Tooltip />
                  <Bar dataKey="gross" name="Gross (₹)" fill="#4f46e5" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="net" name="Net (₹)" fill="#10b981" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Department-wise Net Distribution</CardTitle>
            <CardDescription>
              Breakdown for {formatMonthKey(data.currentMonthKey)}
            </CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            {data.departmentDistribution.length === 0 ? (
              <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                No department payroll data for selected month.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.departmentDistribution} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                  <XAxis type="number" fontSize={12} />
                  <YAxis type="category" dataKey="department" width={110} fontSize={12} />
                  <Tooltip />
                  <Bar dataKey="netSalary" name="Net Salary (₹)" fill="#0ea5e9" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Recent Payroll Runs</CardTitle>
        </CardHeader>
        <CardContent>
          <DataTable
            columns={runColumns}
            data={data.recentRuns}
            keyExtractor={(r) => r.id}
            emptyTitle="No payroll runs recorded yet"
            emptyDescription="Go to Process Payroll to create a period and run calculation."
          />
        </CardContent>
      </Card>
    </div>
  );
}
