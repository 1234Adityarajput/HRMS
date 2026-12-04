"use client";

import * as React from "react";
import Link from "next/link";
import {
  CalendarCheck,
  CalendarDays,
  CalendarOff,
  CheckCircle2,
  Clock,
  Plus,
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
import { LoadingState } from "@/components/shared/LoadingState";
import { formatDateDisplay } from "@/components/attendance/attendance-formatters";
import {
  formatLeaveDays,
  getLeaveStatusVariant,
} from "@/components/leaves/leave-formatters";
import { PageHeader } from "@/layouts/PageHeader";
import {
  fetchLeaveApplications,
  fetchLeaveDashboard,
} from "@/services/hrms.service";
import type {
  LeaveApplicationItem,
  LeaveBalanceItem,
  LeaveDashboardData,
} from "@/types/hrms";

export function EmployeeLeaveDashboardWorkspace() {
  const [dashboard, setDashboard] = React.useState<LeaveDashboardData | null>(
    null
  );
  const [balances, setBalances] = React.useState<LeaveBalanceItem[]>([]);
  const [recentApps, setRecentApps] = React.useState<LeaveApplicationItem[]>(
    []
  );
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
        const [dashRes, histRes] = await Promise.all([
          fetchLeaveDashboard(),
          fetchLeaveApplications({ scope: "self", page: 1, pageSize: 6 }),
        ]);
        if (cancelled) return;
        if (!dashRes.success) {
          setError(dashRes.error.message ?? "Unable to load leave dashboard");
          return;
        }
        setDashboard(dashRes.data);
        setBalances(
          dashRes.data.balances ?? dashRes.data.ownBalances ?? []
        );
        if (histRes.success) {
          setRecentApps(histRes.data);
        }
        setError(null);
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Failed to load leave overview"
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
  }, [reloadKey]);

  if (isLoading && !dashboard) {
    return <LoadingState variant="cards" rows={4} />;
  }

  if (error) {
    return <ErrorState description={error} onRetry={triggerReload} />;
  }

  const totals = balances.reduce(
    (acc, b) => {
      const alloc =
        Number(b.openingBalance) +
        Number(b.annualAllocation) +
        Number(b.accruedBalance) +
        Number(b.carryForwardDays) +
        Number(b.manualAdjustmentDays);
      return {
        allocated: acc.allocated + alloc,
        used: acc.used + Number(b.usedDays),
        pending: acc.pending + Number(b.pendingDays),
        available: acc.available + Number(b.availableDays),
      };
    },
    { allocated: 0, used: 0, pending: 0, available: 0 }
  );

  const summary = dashboard?.summary ?? {};
  const upcoming = dashboard?.upcomingApproved ?? [];

  const balanceCols: DataTableColumn<LeaveBalanceItem>[] = [
    {
      key: "leaveType",
      header: "Leave Type",
      cell: (b) => (
        <div>
          <span className="font-medium text-foreground">
            {b.leaveType.name}
          </span>{" "}
          <Badge variant="outline" className="ml-1 text-[10px]">
            {b.leaveType.code}
          </Badge>
        </div>
      ),
    },
    {
      key: "allocated",
      header: "Allocated",
      cell: (b) => {
        const alloc =
          Number(b.openingBalance) +
          Number(b.annualAllocation) +
          Number(b.accruedBalance) +
          Number(b.carryForwardDays) +
          Number(b.manualAdjustmentDays);
        return formatLeaveDays(alloc);
      },
    },
    {
      key: "used",
      header: "Used",
      cell: (b) => formatLeaveDays(b.usedDays),
    },
    {
      key: "pending",
      header: "Pending",
      cell: (b) => (
        <span className="text-amber-600">{formatLeaveDays(b.pendingDays)}</span>
      ),
    },
    {
      key: "available",
      header: "Available",
      cell: (b) => (
        <span className="font-semibold text-emerald-600">
          {formatLeaveDays(b.availableDays)}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Leaves"
        description={`Manage your ${dashboard?.year ?? new Date().getUTCFullYear()} leave balances, applications, and upcoming time off.`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" asChild>
              <Link href="/leaves/calendar">
                <CalendarDays className="size-4" />
                Calendar
              </Link>
            </Button>
            <Button variant="outline" size="sm" asChild>
              <Link href="/leaves/history">Leave History</Link>
            </Button>
            <Button size="sm" asChild>
              <Link href="/leaves/apply">
                <Plus className="size-4" />
                Apply for Leave
              </Link>
            </Button>
          </div>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5">
        <DashboardCard
          title="Allocated Leaves"
          value={formatLeaveDays(totals.allocated)}
          subtitle="Total annual entitlement"
          icon={Wallet}
          iconTone="slate"
        />
        <DashboardCard
          title="Available Balance"
          value={formatLeaveDays(totals.available)}
          subtitle="Ready to request"
          icon={CalendarCheck}
          iconTone="emerald"
        />
        <DashboardCard
          title="Used Leaves"
          value={formatLeaveDays(totals.used)}
          subtitle={`Approved requests: ${summary.approvedRequestsCount ?? 0}`}
          icon={CalendarOff}
          iconTone="indigo"
        />
        <DashboardCard
          title="Pending Leaves"
          value={formatLeaveDays(totals.pending)}
          subtitle={`Awaiting review: ${summary.pendingRequestsCount ?? 0}`}
          icon={Clock}
          iconTone="amber"
        />
        <DashboardCard
          title="Rejected Requests"
          value={summary.rejectedRequestsCount ?? 0}
          subtitle="In current leave year"
          icon={XCircle}
          iconTone="slate"
        />
      </div>

      {/* Per Leave-Type Balance Cards */}
      <div>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-foreground">
            Balances by Leave Type
          </h2>
          <Link
            href="/leaves/balances"
            className="text-xs font-medium text-primary hover:underline"
          >
            View full ledger →
          </Link>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {balances.map((b) => (
            <Card key={b.id} className="border-border/80">
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-sm font-semibold">
                    {b.leaveType.name}
                  </CardTitle>
                  <Badge variant={b.leaveType.isPaid ? "outline" : "secondary"}>
                    {b.leaveType.code}
                  </Badge>
                </div>
                <CardDescription className="text-xs">
                  {b.leaveType.isPaid ? "Paid Leave" : "Unpaid Leave (LWP)"}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex items-baseline justify-between">
                  <span className="text-2xl font-bold text-primary">
                    {formatLeaveDays(b.availableDays)}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    days available
                  </span>
                </div>
                <div className="mt-2 flex items-center justify-between text-[11px] text-muted-foreground">
                  <span>Used: {formatLeaveDays(b.usedDays)}</span>
                  <span>Pending: {formatLeaveDays(b.pendingDays)}</span>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                Leave Entitlement Breakdown
              </CardTitle>
              <CardDescription>
                Live ledger calculation across your assigned leave policy
              </CardDescription>
            </CardHeader>
            <CardContent>
              <DataTable
                columns={balanceCols}
                data={balances}
                keyExtractor={(b) => b.id}
                emptyTitle="No leave balances initialized"
                emptyDescription="Ask HR/Admin to configure leave types and assign your leave policy."
              />
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              Upcoming Approved Leaves
            </CardTitle>
            <CardDescription>Confirmed scheduled time off</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {upcoming.length === 0 ? (
              <p className="py-6 text-center text-xs text-muted-foreground">
                No upcoming approved leaves scheduled.
              </p>
            ) : (
              upcoming.map((app) => (
                <div
                  key={app.id}
                  className="flex items-center justify-between rounded-lg border border-border/70 px-3 py-2 text-xs"
                >
                  <div>
                    <p className="font-medium text-foreground">
                      {app.leaveType.name}
                    </p>
                    <p className="text-muted-foreground">
                      {formatDateDisplay(app.startDate)} →{" "}
                      {formatDateDisplay(app.endDate)}
                    </p>
                  </div>
                  <Badge variant="success">
                    {formatLeaveDays(app.totalDays)}d
                  </Badge>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recent Applications */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle className="text-base">Recent Applications</CardTitle>
            <CardDescription>Your latest leave requests</CardDescription>
          </div>
          <Button variant="ghost" size="sm" asChild>
            <Link href="/leaves/history">View all</Link>
          </Button>
        </CardHeader>
        <CardContent>
          {recentApps.length === 0 ? (
            <p className="py-6 text-center text-xs text-muted-foreground">
              You have not submitted any leave applications yet.
            </p>
          ) : (
            <div className="space-y-2">
              {recentApps.map((app) => (
                <div
                  key={app.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/70 px-3.5 py-2.5 text-xs"
                >
                  <div>
                    <p className="font-medium text-foreground">
                      {app.leaveType.name} ({formatLeaveDays(app.totalDays)}{" "}
                      day{Number(app.totalDays) === 1 ? "" : "s"})
                    </p>
                    <p className="text-muted-foreground">
                      {formatDateDisplay(app.startDate)} →{" "}
                      {formatDateDisplay(app.endDate)} • {app.reason}
                    </p>
                  </div>
                  <Badge variant={getLeaveStatusVariant(app.status)}>
                    {app.status}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
