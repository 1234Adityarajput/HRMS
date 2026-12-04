"use client";

import * as React from "react";
import Link from "next/link";
import {
  Activity,
  Briefcase,
  Building2,
  CalendarDays,
  CheckCircle2,
  GitFork,
  Mail,
  MapPin,
  ShieldCheck,
  UserCheck,
  UserMinus,
  Users,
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
import { DashboardCard } from "@/components/shared/DashboardCard";
import { EmptyState } from "@/components/shared/EmptyState";
import { ErrorState } from "@/components/shared/ErrorState";
import { LoadingState } from "@/components/shared/LoadingState";
import { useIsClient } from "@/hooks/use-is-client";
import { PageHeader } from "@/layouts/PageHeader";
import { fetchRoleDashboard } from "@/services/hrms.service";
import type { AuthenticatedUser } from "@/types/auth";
import type { RoleDashboardData } from "@/types/hrms";

export interface RoleDashboardViewProps {
  user: AuthenticatedUser;
}

const STATUS_BADGE_VARIANT: Record<
  string,
  "success" | "warning" | "info" | "destructive" | "secondary"
> = {
  ACTIVE: "success",
  PROBATION: "info",
  ON_LEAVE: "warning",
  NOTICE_PERIOD: "warning",
  TERMINATED: "destructive",
  RESIGNED: "secondary",
};

export function RoleDashboardView({ user }: RoleDashboardViewProps) {
  const [data, setData] = React.useState<RoleDashboardData | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [reloadKey, setReloadKey] = React.useState(0);
  const isClient = useIsClient();

  const loadDashboard = React.useCallback(() => {
    setIsLoading(true);
    setError(null);
    setReloadKey((k) => k + 1);
  }, []);

  React.useEffect(() => {
    let cancelled = false;
    async function run() {
      try {
        const res = await fetchRoleDashboard();
        if (cancelled) return;
        if (!res.success) {
          setError(res.error.message);
        } else {
          setData(res.data);
        }
      } catch {
        if (!cancelled) {
          setError("Failed to load live dashboard metrics from backend.");
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }
    void run();
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  if (isLoading) {
    return <LoadingState variant="page" />;
  }

  if (error || !data) {
    return (
      <ErrorState
        title="Dashboard unavailable"
        description={error ?? "Unable to load live metrics."}
        onRetry={() => void loadDashboard()}
      />
    );
  }

  if (data.role === "ADMIN") {
    return (
      <div className="space-y-6">
        <PageHeader
          title={`Welcome back, ${user.name}`}
          description="Company-wide workforce, organization, and security metrics from PostgreSQL"
          badge={<Badge variant="default">ADMIN · Live Data</Badge>}
          actions={
            <div className="flex flex-wrap gap-2">
              <Button asChild variant="outline" size="sm">
                <Link href="/departments">Manage Departments</Link>
              </Button>
              <Button asChild size="sm">
                <Link href="/employees">Manage Employees</Link>
              </Button>
            </div>
          }
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <DashboardCard
            title="Total Employees"
            value={data.summary.totalEmployees}
            subtitle="all directory records"
            icon={Users}
            iconTone="indigo"
          />
          <DashboardCard
            title="Active Employees"
            value={data.summary.activeEmployees}
            subtitle="currently active"
            icon={UserCheck}
            iconTone="emerald"
          />
          <DashboardCard
            title="Inactive / Exited"
            value={data.summary.inactiveEmployees}
            subtitle="deactivated accounts"
            icon={UserMinus}
            iconTone="amber"
          />
          <DashboardCard
            title="Departments"
            value={data.summary.totalDepartments}
            subtitle="active org units"
            icon={Building2}
            iconTone="sky"
          />
          <DashboardCard
            title="Active Managers"
            value={data.summary.totalManagers}
            subtitle="manager role accounts"
            icon={GitFork}
            iconTone="slate"
          />
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-7">
            <CardHeader>
              <CardTitle>Department-wise Employee Distribution</CardTitle>
              <CardDescription>
                Active headcount per department in Neon PostgreSQL
              </CardDescription>
            </CardHeader>
            <CardContent>
              {data.departmentDistribution.length === 0 ? (
                <EmptyState
                  icon={Building2}
                  title="No departments yet"
                  description="Create your first department to view headcount distribution."
                  action={
                    <Button asChild size="sm">
                      <Link href="/departments">Create Department</Link>
                    </Button>
                  }
                />
              ) : (
                <div className="h-[270px] w-full">
                  {isClient && (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={data.departmentDistribution}
                        margin={{ top: 10, right: 12, left: -16, bottom: 0 }}
                      >
                        <CartesianGrid
                          strokeDasharray="3 3"
                          vertical={false}
                          stroke="var(--border)"
                        />
                        <XAxis
                          dataKey="code"
                          axisLine={false}
                          tickLine={false}
                          tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
                        />
                        <YAxis
                          allowDecimals={false}
                          axisLine={false}
                          tickLine={false}
                          tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
                        />
                        <Tooltip
                          cursor={{ fill: "var(--muted)", opacity: 0.35 }}
                          contentStyle={{
                            backgroundColor: "var(--card)",
                            borderColor: "var(--border)",
                            borderRadius: "0.625rem",
                            color: "var(--foreground)",
                            fontSize: "12px",
                          }}
                        />
                        <Bar
                          dataKey="count"
                          name="Active Employees"
                          fill="var(--chart-1)"
                          radius={[6, 6, 0, 0]}
                          maxBarSize={40}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="lg:col-span-5">
            <CardHeader>
              <CardTitle>Employment Status Distribution</CardTitle>
              <CardDescription>
                Current workforce breakdown by status
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {data.statusDistribution.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No employee status records yet.
                </p>
              ) : (
                data.statusDistribution.map((row) => {
                  const pct =
                    data.summary.totalEmployees > 0
                      ? Math.round(
                          (row.count / data.summary.totalEmployees) * 100
                        )
                      : 0;
                  return (
                    <div key={row.status} className="space-y-1.5">
                      <div className="flex items-center justify-between text-sm">
                        <Badge
                          variant={
                            STATUS_BADGE_VARIANT[row.status] ?? "secondary"
                          }
                        >
                          {row.status.replace("_", " ")}
                        </Badge>
                        <span className="font-semibold text-foreground">
                          {row.count} ({pct}%)
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-secondary">
                        <div
                          className="h-full rounded-full bg-primary transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-7">
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Recent Employee Additions</CardTitle>
                <CardDescription>
                  Newest records created in the directory
                </CardDescription>
              </div>
              <Button asChild variant="ghost" size="sm">
                <Link href="/employees">View all</Link>
              </Button>
            </CardHeader>
            <CardContent className="divide-y divide-border/70">
              {data.recentEmployees.length === 0 ? (
                <p className="py-4 text-sm text-muted-foreground">
                  No employees added yet.
                </p>
              ) : (
                data.recentEmployees.map((emp) => (
                  <Link
                    key={emp.id}
                    href={`/employees/${emp.id}`}
                    className="flex items-center justify-between gap-3 py-3 transition-colors hover:bg-muted/30 rounded-lg px-2 -mx-2"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-foreground">
                        {emp.firstName} {emp.lastName}{" "}
                        <span className="font-mono text-xs text-muted-foreground">
                          ({emp.employeeCode})
                        </span>
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        {emp.designation?.title ?? "No designation"} ·{" "}
                        {emp.department?.name ?? "No department"}
                      </p>
                    </div>
                    <Badge
                      variant={
                        STATUS_BADGE_VARIANT[emp.employmentStatus] ??
                        "secondary"
                      }
                    >
                      {emp.employmentStatus.replace("_", " ")}
                    </Badge>
                  </Link>
                ))
              )}
            </CardContent>
          </Card>

          <Card className="lg:col-span-5">
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Activity className="size-4 text-primary" />
                  Recent Audit Activity
                </CardTitle>
                <CardDescription>Latest security &amp; HR events</CardDescription>
              </div>
              <Button asChild variant="ghost" size="sm">
                <Link href="/audit-logs">View logs</Link>
              </Button>
            </CardHeader>
            <CardContent className="divide-y divide-border/70">
              {data.recentAuditLogs.length === 0 ? (
                <p className="py-4 text-sm text-muted-foreground">
                  No audit events recorded yet.
                </p>
              ) : (
                data.recentAuditLogs.map((log) => (
                  <div key={log.id} className="py-2.5 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant="secondary" className="text-[10px]">
                        {log.action}
                      </Badge>
                      <span className="text-[11px] text-muted-foreground">
                        {new Date(log.createdAt).toLocaleString()}
                      </span>
                    </div>
                    <p className="text-xs font-medium text-foreground">
                      {log.summary}
                    </p>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  if (data.role === "MANAGER") {
    return (
      <div className="space-y-6">
        <PageHeader
          title={`Welcome back, ${user.name}`}
          description="Live overview of your assigned reporting team"
          badge={<Badge variant="default">MANAGER · Team Scope</Badge>}
          actions={
            <Button asChild size="sm">
              <Link href="/team">Open My Team</Link>
            </Button>
          }
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <DashboardCard
            title="Assigned Employees"
            value={data.summary.totalAssignedEmployees}
            subtitle="direct & dotted-line reports"
            icon={Users}
            iconTone="indigo"
          />
          <DashboardCard
            title="Active Team Members"
            value={data.summary.activeTeamMembers}
            subtitle="currently active"
            icon={CheckCircle2}
            iconTone="emerald"
          />
          <DashboardCard
            title="Team Departments"
            value={data.summary.departmentCount}
            subtitle="represented units"
            icon={Building2}
            iconTone="sky"
          />
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-5">
            <CardHeader>
              <CardTitle>Team Department Distribution</CardTitle>
              <CardDescription>
                Breakdown of your assigned employees by department
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {data.teamDepartmentDistribution.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No team department assignments yet.
                </p>
              ) : (
                data.teamDepartmentDistribution.map((dept) => (
                  <div
                    key={dept.id}
                    className="flex items-center justify-between rounded-lg border border-border/70 p-3 text-sm"
                  >
                    <div>
                      <p className="font-medium text-foreground">{dept.name}</p>
                      <p className="text-xs text-muted-foreground">{dept.code}</p>
                    </div>
                    <Badge variant="default">{dept.count} member(s)</Badge>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card className="lg:col-span-7">
            <CardHeader>
              <CardTitle>Recent Team Additions &amp; Overview</CardTitle>
              <CardDescription>
                Employees currently assigned to report to you
              </CardDescription>
            </CardHeader>
            <CardContent className="divide-y divide-border/70">
              {data.recentTeamAdditions.length === 0 ? (
                <EmptyState
                  icon={Users}
                  title="No assigned team members"
                  description="An administrator can assign reporting employees to your team."
                />
              ) : (
                data.recentTeamAdditions.map((member) => (
                  <Link
                    key={member.id}
                    href={`/employees/${member.id}`}
                    className="flex items-center justify-between gap-3 py-3 rounded-lg px-2 -mx-2 hover:bg-muted/30"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-foreground">
                        {member.firstName} {member.lastName}{" "}
                        <span className="font-mono text-xs text-muted-foreground">
                          ({member.employeeCode})
                        </span>
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        {member.designation?.title ?? "Unassigned"} ·{" "}
                        {member.department?.name ?? "Unassigned"}
                      </p>
                    </div>
                    <Badge
                      variant={
                        STATUS_BADGE_VARIANT[member.employmentStatus] ??
                        "secondary"
                      }
                    >
                      {member.employmentStatus.replace("_", " ")}
                    </Badge>
                  </Link>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  // EMPLOYEE dashboard
  return (
    <div className="space-y-6">
      <PageHeader
        title={`Welcome back, ${user.name}`}
        description="Your employment profile and workspace summary"
        badge={<Badge variant="default">EMPLOYEE · Self Service</Badge>}
        actions={
          <Button asChild size="sm">
            <Link href="/profile">Edit Personal Info</Link>
          </Button>
        }
      />

      {!data.profile ? (
        <EmptyState
          icon={ShieldCheck}
          title="Employee profile not linked yet"
          description="Your user account does not have an employee record linked yet. Contact your HR administrator."
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <DashboardCard
            title="Employee ID"
            value={data.profile.employeeCode}
            subtitle={data.profile.fullName}
            icon={Users}
            iconTone="indigo"
          />
          <DashboardCard
            title="Department"
            value={data.profile.department}
            subtitle={data.profile.branch}
            icon={Building2}
            iconTone="sky"
          />
          <DashboardCard
            title="Designation"
            value={data.profile.designation}
            subtitle={data.profile.workMode}
            icon={Briefcase}
            iconTone="emerald"
          />
          <DashboardCard
            title="Reporting Manager"
            value={data.profile.reportingManager}
            subtitle="primary reporting line"
            icon={GitFork}
            iconTone="slate"
          />
          <DashboardCard
            title="Joining Date"
            value={new Date(data.profile.joiningDate).toLocaleDateString()}
            subtitle="tenure start"
            icon={CalendarDays}
            iconTone="indigo"
          />
          <DashboardCard
            title="Employment Status"
            value={data.profile.employmentStatus.replace("_", " ")}
            subtitle={data.profile.workEmail}
            icon={CheckCircle2}
            iconTone="emerald"
          />
        </div>
      )}

      {data.profile && (
        <Card>
          <CardHeader>
            <CardTitle>Profile Summary</CardTitle>
            <CardDescription>
              Official corporate metadata managed by HR Administration
            </CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2 text-sm">
            <div className="flex items-center gap-2.5 text-muted-foreground">
              <Mail className="size-4 text-primary" />
              <span>Official Email:</span>
              <span className="font-medium text-foreground">
                {data.profile.workEmail}
              </span>
            </div>
            <div className="flex items-center gap-2.5 text-muted-foreground">
              <MapPin className="size-4 text-primary" />
              <span>Branch &amp; Work Mode:</span>
              <span className="font-medium text-foreground">
                {data.profile.branch} ({data.profile.workMode})
              </span>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
