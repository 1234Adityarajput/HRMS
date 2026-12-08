"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Clock,
  Coffee,
  History,
  LogIn,
  LogOut,
  Play,
  Square,
  Timer,
  TrendingUp,
} from "lucide-react";
import { toast } from "sonner";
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
import { Label } from "@/components/ui/label";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { DashboardCard } from "@/components/shared/DashboardCard";
import { ErrorState } from "@/components/shared/ErrorState";
import { LoadingState } from "@/components/shared/LoadingState";
import { PageHeader } from "@/layouts/PageHeader";
import {
  formatDateDisplay,
  formatMinutes,
  formatShiftTypeLabel,
  formatTimeDisplay,
  formatWeeklyOffDays,
  getAttendanceBadgeVariant,
} from "@/components/attendance/attendance-formatters";
import {
  checkInAttendance,
  checkOutAttendance,
  endAttendanceBreak,
  fetchBreakHistory,
  fetchEmployeeShift,
  fetchTodayAttendance,
  startAttendanceBreak,
} from "@/services/hrms.service";
import type { AuthenticatedUser } from "@/types/auth";
import type {
  AttendanceBreakItem,
  AttendanceTodayData,
  ShiftAssignmentItem,
} from "@/types/hrms";

export function EmployeeAttendanceWorkspace({
  user,
}: {
  user: AuthenticatedUser;
}) {
  const [todayData, setTodayData] = React.useState<AttendanceTodayData | null>(
    null
  );
  const [shiftHistory, setShiftHistory] = React.useState<ShiftAssignmentItem[]>(
    []
  );
  const [breakHistory, setBreakHistory] = React.useState<AttendanceBreakItem[]>(
    []
  );
  const [notes, setNotes] = React.useState("");
  const [isLoading, setIsLoading] = React.useState(true);
  const [isActing, setIsActing] = React.useState(false);
  const [confirmCheckOutOpen, setConfirmCheckOutOpen] = React.useState(false);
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
        const [todayRes, shiftRes, breakRes] = await Promise.all([
          fetchTodayAttendance(),
          fetchEmployeeShift(),
          fetchBreakHistory(),
        ]);

        if (cancelled) return;
        if (!todayRes.success) {
          setError(
            todayRes.error.message ?? "Unable to load today's attendance."
          );
          return;
        }
        setTodayData(todayRes.data);
        setShiftHistory(shiftRes.success && shiftRes.data ? shiftRes.data.history : []);
        setBreakHistory(breakRes.success && breakRes.data ? breakRes.data : []);
        setError(null);
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Failed to load attendance data."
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

  async function handleCheckIn() {
    setIsActing(true);
    try {
      const res = await checkInAttendance(notes.trim() || undefined);
      if (!res.success) {
        toast.error(res.error?.message ?? "Check-in failed");
        return;
      }
      toast.success("Checked in successfully for today");
      setNotes("");
      triggerReload();
    } finally {
      setIsActing(false);
    }
  }

  async function handleCheckOut() {
    setIsActing(true);
    try {
      const res = await checkOutAttendance(notes.trim() || undefined);
      if (!res.success) {
        toast.error(res.error?.message ?? "Check-out failed");
        return;
      }
      toast.success("Checked out successfully. Work hours calculated.");
      setNotes("");
      setConfirmCheckOutOpen(false);
      triggerReload();
    } finally {
      setIsActing(false);
    }
  }

  async function handleStartBreak() {
    setIsActing(true);
    try {
      const res = await startAttendanceBreak(notes.trim() || undefined);
      if (!res.success) {
        toast.error(res.error?.message ?? "Could not start break");
        return;
      }
      toast.success("Break started");
      setNotes("");
      triggerReload();
    } finally {
      setIsActing(false);
    }
  }

  async function handleEndBreak() {
    setIsActing(true);
    try {
      const res = await endAttendanceBreak(notes.trim() || undefined);
      if (!res.success) {
        toast.error(res.error?.message ?? "Could not end break");
        return;
      }
      toast.success("Break ended");
      setNotes("");
      triggerReload();
    } finally {
      setIsActing(false);
    }
  }

  if (isLoading && !todayData) {
    return <LoadingState variant="cards" rows={4} />;
  }

  if (error) {
    return <ErrorState description={error} onRetry={triggerReload} />;
  }

  const attendance = todayData?.attendance ?? null;
  const shift = todayData?.shift ?? null;
  const activeBreak = todayData?.activeBreak ?? null;
  const tz = todayData?.timezone ?? "Asia/Kolkata";

  const hasCheckedIn = Boolean(attendance?.checkInTime);
  const hasCheckedOut = Boolean(attendance?.checkOutTime);
  const isOnBreak = Boolean(activeBreak);

  const currentStatusLabel = attendance
    ? attendance.status.replace("_", " ")
    : "NOT CHECKED IN";

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Attendance"
        description={`Track daily work punches, breaks, and your assigned shift schedule (${tz}).`}
        badge={
          <Badge variant="outline" className="font-mono text-xs">
            {todayData?.dateString ?? formatDateDisplay(new Date().toISOString())}
          </Badge>
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" asChild>
              <Link href="/attendance/history">
                <History className="size-4" />
                Attendance History
              </Link>
            </Button>
            <Button variant="outline" size="sm" asChild>
              <Link href="/regularizations">Request Correction</Link>
            </Button>
          </div>
        }
      />

      {todayData?.holiday ? (
        <div className="flex items-center gap-3 rounded-xl border border-sky-500/30 bg-sky-500/10 px-4 py-3 text-sm text-sky-900 dark:text-sky-200">
          <CalendarClock className="h-4 w-4 shrink-0" />
          <div>
            <span className="font-semibold">Company Holiday: </span>
            {todayData.holiday.name}
            {todayData.holiday.description
              ? ` — ${todayData.holiday.description}`
              : ""}
          </div>
        </div>
      ) : null}

      {/* Main Action + Shift Card */}
      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <CardTitle className="text-lg">Today&apos;s Time Tracker</CardTitle>
                <CardDescription>
                  Logged in as {user.name ?? user.email} • Server-verified timestamps
                </CardDescription>
              </div>
              <Badge
                variant={
                  attendance
                    ? getAttendanceBadgeVariant(attendance.status)
                    : "secondary"
                }
                className="px-3 py-1 text-xs"
              >
                {currentStatusLabel}
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-lg border border-border/70 bg-muted/25 p-3">
                <p className="text-xs text-muted-foreground">Check In</p>
                <p className="mt-1 text-base font-semibold">
                  {formatTimeDisplay(attendance?.checkInTime, tz)}
                </p>
                {attendance?.isLate ? (
                  <span className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-medium text-amber-600">
                    <AlertTriangle className="h-3 w-3" />
                    Late {attendance.lateByMinutes}m
                  </span>
                ) : null}
              </div>

              <div className="rounded-lg border border-border/70 bg-muted/25 p-3">
                <p className="text-xs text-muted-foreground">Check Out</p>
                <p className="mt-1 text-base font-semibold">
                  {formatTimeDisplay(attendance?.checkOutTime, tz)}
                </p>
                {attendance?.isEarlyDeparture ? (
                  <span className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-medium text-amber-600">
                    Early {attendance.earlyDepartureMinutes}m
                  </span>
                ) : null}
              </div>

              <div className="rounded-lg border border-border/70 bg-muted/25 p-3">
                <p className="text-xs text-muted-foreground">Working Hours</p>
                <p className="mt-1 text-base font-semibold">
                  {formatMinutes(attendance?.totalWorkingMinutes ?? 0)}
                </p>
              </div>

              <div className="rounded-lg border border-border/70 bg-muted/25 p-3">
                <p className="text-xs text-muted-foreground">Break Duration</p>
                <p className="mt-1 text-base font-semibold">
                  {formatMinutes(attendance?.totalBreakMinutes ?? 0)}
                </p>
              </div>
            </div>

            {!hasCheckedOut ? (
              <div className="space-y-3 rounded-xl border border-border/80 bg-card p-4">
                <div className="space-y-1.5">
                  <Label htmlFor="punch-note" className="text-xs text-muted-foreground">
                    Optional note for this punch
                  </Label>
                  <Input
                    id="punch-note"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="e.g. Working from HQ / Client standup..."
                    maxLength={250}
                    disabled={isActing}
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  {!hasCheckedIn ? (
                    <Button
                      onClick={() => void handleCheckIn()}
                      disabled={isActing}
                      className="min-w-36"
                    >
                      <LogIn className="size-4" />
                      {isActing ? "Checking In..." : "Check In"}
                    </Button>
                  ) : null}

                  {hasCheckedIn && !hasCheckedOut && !isOnBreak ? (
                    <>
                      <Button
                        variant="outline"
                        onClick={() => void handleStartBreak()}
                        disabled={isActing}
                      >
                        <Play className="size-4 text-amber-600" />
                        Start Break
                      </Button>
                      <Button
                        variant="destructive"
                        onClick={() => setConfirmCheckOutOpen(true)}
                        disabled={isActing}
                      >
                        <LogOut className="size-4" />
                        Check Out
                      </Button>
                    </>
                  ) : null}

                  {hasCheckedIn && !hasCheckedOut && isOnBreak ? (
                    <Button
                      onClick={() => void handleEndBreak()}
                      disabled={isActing}
                      className="bg-amber-600 text-white hover:bg-amber-700"
                    >
                      <Square className="size-4" />
                      {isActing ? "Ending Break..." : "End Break"}
                    </Button>
                  ) : null}
                </div>

              </div>
            ) : (
              <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-800 dark:text-emerald-300">
                <div className="flex items-center gap-2.5">
                  <CheckCircle2 className="h-5 w-5 shrink-0" />
                  <div>
                    <p className="font-semibold">Workday completed</p>
                    <p className="text-xs opacity-90">
                      Further punches for today are locked. Submit a regularization request if a correction is needed.
                    </p>
                  </div>
                </div>
                <Button variant="outline" size="sm" asChild>
                  <Link href="/regularizations">Regularize</Link>
                </Button>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Assigned Shift Card */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <Timer className="h-4 w-4 text-primary" />
              Assigned Shift
            </CardTitle>
            <CardDescription>Current active schedule & thresholds</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            {shift ? (
              <>
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-foreground">
                    {shift.name}
                  </span>
                  <Badge variant="outline">{formatShiftTypeLabel(shift.shiftType)}</Badge>
                </div>
                <div className="grid grid-cols-2 gap-2.5 rounded-lg border border-border/70 bg-muted/25 p-3 text-xs">
                  <div>
                    <span className="text-muted-foreground">Start Time</span>
                    <p className="mt-0.5 font-semibold">{shift.startTime}</p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">End Time</span>
                    <p className="mt-0.5 font-semibold">{shift.endTime}</p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Grace Period</span>
                    <p className="mt-0.5 font-semibold">
                      {shift.gracePeriodMinutes} min
                    </p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Expected Work</span>
                    <p className="mt-0.5 font-semibold">
                      {formatMinutes(shift.expectedWorkingMinutes)}
                    </p>
                  </div>
                </div>
                <div className="text-xs text-muted-foreground">
                  <span className="font-medium text-foreground">Weekly Off: </span>
                  {formatWeeklyOffDays(shift.weeklyOffDays)}
                </div>
              </>
            ) : (
              <div className="rounded-lg border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
                No explicit shift assigned yet. Company default policy (
                {formatMinutes(todayData?.policy.fullDayThresholdMinutes ?? 480)}) applies.
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <DashboardCard
          title="Overtime (Calculated)"
          value={formatMinutes(attendance?.calculatedOvertimeMinutes ?? 0)}
          subtitle="Auto-computed after checkout"
          icon={TrendingUp}
          iconTone="indigo"
        />
        <DashboardCard
          title="Overtime (Approved)"
          value={formatMinutes(attendance?.approvedOvertimeMinutes ?? 0)}
          subtitle="Manager/Admin approved"
          icon={CheckCircle2}
          iconTone="emerald"
        />
        <DashboardCard
          title="Late Indicator"
          value={
            attendance?.isLate
              ? `${attendance.lateByMinutes} min late`
              : hasCheckedIn
                ? "On Time"
                : "Pending"
          }
          subtitle={shift ? `Grace: ${shift.gracePeriodMinutes}m` : "Standard"}
          icon={Clock}
          iconTone={attendance?.isLate ? "amber" : "sky"}
        />
        <DashboardCard
          title="Break Sessions Today"
          value={attendance?.breaks.length ?? 0}
          subtitle={
            activeBreak ? "Active break in progress" : "No active break"
          }
          icon={Coffee}
          iconTone="slate"
        />
      </div>

      {/* Break History & Shift Assignment History */}
      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Recent Break History</CardTitle>
            <CardDescription>Latest recorded breaks across workdays</CardDescription>
          </CardHeader>
          <CardContent>
            {breakHistory.length === 0 ? (
              <p className="py-6 text-center text-xs text-muted-foreground">
                No break sessions recorded yet.
              </p>
            ) : (
              <div className="space-y-2">
                {breakHistory.slice(0, 8).map((brk) => (
                  <div
                    key={brk.id}
                    className="flex items-center justify-between rounded-lg border border-border/70 px-3 py-2 text-xs"
                  >
                    <div>
                      <p className="font-medium text-foreground">
                        {formatDateDisplay(brk.attendance?.attendanceDate)}
                      </p>
                      <p className="text-muted-foreground">
                        {formatTimeDisplay(brk.breakStartTime, tz)} →{" "}
                        {brk.breakEndTime
                          ? formatTimeDisplay(brk.breakEndTime, tz)
                          : "Ongoing"}
                      </p>
                    </div>
                    <Badge
                      variant={brk.status === "ACTIVE" ? "warning" : "secondary"}
                    >
                      {brk.status === "ACTIVE"
                        ? "Active"
                        : `${brk.durationMinutes} min`}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Shift Assignment History</CardTitle>
            <CardDescription>Preserved timeline of your shift assignments</CardDescription>
          </CardHeader>
          <CardContent>
            {shiftHistory.length === 0 ? (
              <p className="py-6 text-center text-xs text-muted-foreground">
                No shift assignment records found.
              </p>
            ) : (
              <div className="space-y-2">
                {shiftHistory.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between rounded-lg border border-border/70 px-3 py-2 text-xs"
                  >
                    <div>
                      <p className="font-medium text-foreground">
                        {item.shift.name} ({item.shift.startTime} -{" "}
                        {item.shift.endTime})
                      </p>
                      <p className="text-muted-foreground">
                        Effective {formatDateDisplay(item.effectiveFrom)}
                        {item.effectiveTo
                          ? ` → ${formatDateDisplay(item.effectiveTo)}`
                          : " → Present"}
                      </p>
                    </div>
                    <Badge variant={item.isActive ? "success" : "secondary"}>
                      {item.isActive ? "Current" : "Historical"}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <ConfirmDialog
        open={confirmCheckOutOpen}
        onOpenChange={setConfirmCheckOutOpen}
        title="Confirm Check Out"
        description="Once you check out for today, further attendance punches for this workday will be locked. Do you want to proceed?"
        confirmLabel="Check Out Now"
        isLoading={isActing}
        onConfirm={handleCheckOut}
      />
    </div>
  );
}
