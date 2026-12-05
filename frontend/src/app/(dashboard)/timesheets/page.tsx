"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CheckSquare, Clock, FileCheck, GitCompare, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ErrorState } from "@/components/shared/ErrorState";
import { PageHeader } from "@/components/shared/PageHeader";
import { fetchTimesheetDashboard } from "@/services/hrms.service";
import type { TimesheetDashboardData } from "@/types/hrms";

export default function TimesheetsDashboardPage() {
  const [data, setData] = useState<TimesheetDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    const res = await fetchTimesheetDashboard();
    if (!res.success) {
      setError(res.error.message);
      setLoading(false);
      return;
    }
    setData(res.data);
    setLoading(false);
  };

  useEffect(() => {
    void loadData();
  }, []);

  if (error) {
    return <ErrorState description={error} onRetry={() => void loadData()} />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Timesheet Management"
        description="Log work hours, track live time sessions, and manage approvals."
        actions={
          <div className="flex flex-wrap gap-2">
            <Link href="/timesheets/timer">
              <Button variant="outline" size="sm">
                <Play className="mr-2 h-4 w-4" />
                Time Tracker
              </Button>
            </Link>
            <Link href="/timesheets/my">
              <Button size="sm">
                <Clock className="mr-2 h-4 w-4" />
                My Timesheets
              </Button>
            </Link>
          </div>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total Logged Hours
            </CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-bold">
            {loading ? "—" : `${data?.totalLoggedHours ?? 0}h`}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Approved Hours
            </CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-bold">
            {loading ? "—" : `${data?.approvedHours ?? 0}h`}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Overtime Hours
            </CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-bold">
            {loading ? "—" : `${data?.overtimeHours ?? 0}h`}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Pending Approvals
            </CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-bold">
            {loading ? "—" : (data?.pendingApprovals ?? 0)}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Link href="/timesheets/my" className="block">
          <Card className="transition-colors hover:border-primary/50">
            <CardContent className="flex items-center gap-3 pt-6">
              <Clock className="h-5 w-5 text-primary" />
              <div>
                <p className="font-medium">My Timesheets</p>
                <p className="text-xs text-muted-foreground">Daily &amp; weekly logs</p>
              </div>
            </CardContent>
          </Card>
        </Link>
        <Link href="/timesheets/timer" className="block">
          <Card className="transition-colors hover:border-primary/50">
            <CardContent className="flex items-center gap-3 pt-6">
              <Play className="h-5 w-5 text-primary" />
              <div>
                <p className="font-medium">Time Tracker</p>
                <p className="text-xs text-muted-foreground">Live start/pause/stop</p>
              </div>
            </CardContent>
          </Card>
        </Link>
        <Link href="/timesheets/approvals" className="block">
          <Card className="transition-colors hover:border-primary/50">
            <CardContent className="flex items-center gap-3 pt-6">
              <FileCheck className="h-5 w-5 text-primary" />
              <div>
                <p className="font-medium">Approval Inbox</p>
                <p className="text-xs text-muted-foreground">Review team timesheets</p>
              </div>
            </CardContent>
          </Card>
        </Link>
        <Link href="/timesheets/reconciliation" className="block">
          <Card className="transition-colors hover:border-primary/50">
            <CardContent className="flex items-center gap-3 pt-6">
              <GitCompare className="h-5 w-5 text-primary" />
              <div>
                <p className="font-medium">Reconciliation</p>
                <p className="text-xs text-muted-foreground">Attendance vs Timesheets</p>
              </div>
            </CardContent>
          </Card>
        </Link>
      </div>
    </div>
  );
}
