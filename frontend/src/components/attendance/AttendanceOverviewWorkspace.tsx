"use client";
import { isFullAccessRole } from "@/types/auth";

import * as React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Coffee,
  Eye,
  LogOut,
  Plus,
  Settings2,
  Trash2,
  TrendingUp,
  UserX,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { GlobalExportButtons } from "@/components/shared/GlobalExportButtons";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DashboardCard } from "@/components/shared/DashboardCard";
import { DataTable, type DataTableColumn } from "@/components/shared/DataTable";
import { ErrorState } from "@/components/shared/ErrorState";
import { FilterBar } from "@/components/shared/FilterBar";
import { FormDialog } from "@/components/shared/FormDialog";
import { AttendanceDetailDialog } from "@/components/attendance/AttendanceDetailDialog";
import {
  WEEKDAY_NAMES,
  formatDateDisplay,
  formatMinutes,
  formatTimeDisplay,
  getAttendanceBadgeVariant,
} from "@/components/attendance/attendance-formatters";
import { PageHeader } from "@/layouts/PageHeader";
import {
  attendancePolicyFormSchema,
  holidayFormSchema,
  manualAttendanceFormSchema,
} from "@/lib/validators";
import {
  createHoliday,
  createManualAttendance,
  deleteHoliday,
  fetchAttendanceOverview,
  fetchAttendancePolicyAndHolidays,
  fetchEmployees,
  fetchShifts,
  updateAttendancePolicy,
} from "@/services/hrms.service";
import type { AuthenticatedUser } from "@/types/auth";
import type {
  AttendanceOverviewData,
  AttendanceRecord,
  AttendanceStatus,
  EmployeeSummary,
  HolidayItem,
  ShiftItem,
} from "@/types/hrms";

const SELECT_CLS =
  "flex h-9 w-full rounded-lg border border-input bg-card px-3 py-1.5 text-sm text-foreground outline-none focus-visible:border-ring";

export function AttendanceOverviewWorkspace({
  user,
}: {
  user: AuthenticatedUser;
}) {
  const isAdmin = isFullAccessRole(user.role);
  const [date, setDate] = React.useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [overview, setOverview] = React.useState<AttendanceOverviewData | null>(
    null
  );
  const [statusFilter, setStatusFilter] = React.useState("");
  const [search, setSearch] = React.useState("");
  const [selectedRecord, setSelectedRecord] =
    React.useState<AttendanceRecord | null>(null);

  const [employees, setEmployees] = React.useState<EmployeeSummary[]>([]);
  const [shifts, setShifts] = React.useState<ShiftItem[]>([]);
  const [holidays, setHolidays] = React.useState<HolidayItem[]>([]);

  // Manual attendance dialog state
  const [manualOpen, setManualOpen] = React.useState(false);
  const [manualSaving, setManualSaving] = React.useState(false);
  const [manualForm, setManualForm] = React.useState({
    employeeId: "",
    attendanceDate: new Date().toISOString().slice(0, 10),
    shiftId: "",
    checkInTime: "09:00",
    checkOutTime: "18:00",
    status: "PRESENT" as AttendanceStatus,
    totalBreakMinutes: 60,
    reason: "",
  });

  // Policy & Holidays dialog state
  const [policyOpen, setPolicyOpen] = React.useState(false);
  const [policySaving, setPolicySaving] = React.useState(false);
  const [policyForm, setPolicyForm] = React.useState({
    timezone: "UTC",
    defaultGracePeriodMinutes: 15,
    halfDayThresholdMinutes: 240,
    fullDayThresholdMinutes: 480,
    overtimeMinMinutes: 30,
    maxDailyBreakMinutes: 60,
    weeklyOffDays: [0, 6] as number[],
  });
  const [holidayForm, setHolidayForm] = React.useState({
    name: "",
    date: "",
    isOptional: false,
    description: "",
  });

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
        const res = await fetchAttendanceOverview(date);
        if (cancelled) return;
        if (!res.success) {
          setError(res.error.message ?? "Unable to load attendance overview");
          return;
        }
        setOverview(res.data);
        setError(null);

        if (isAdmin) {
          const [empRes, shiftRes, polRes] = await Promise.all([
            fetchEmployees({ pageSize: 100 }),
            fetchShifts({ pageSize: 50, isActive: "true" }),
            fetchAttendancePolicyAndHolidays(),
          ]);
          if (cancelled) return;
          if (empRes.success && empRes.data) setEmployees(empRes.data);
          if (shiftRes.success && shiftRes.data) setShifts(shiftRes.data);
          if (polRes.success && polRes.data) {
            const p = polRes.data.policy;
            setPolicyForm({
              timezone: p.timezone,
              defaultGracePeriodMinutes: p.defaultGracePeriodMinutes,
              halfDayThresholdMinutes: p.halfDayThresholdMinutes,
              fullDayThresholdMinutes: p.fullDayThresholdMinutes,
              overtimeMinMinutes: p.overtimeMinMinutes,
              maxDailyBreakMinutes: p.maxDailyBreakMinutes,
              weeklyOffDays: p.weeklyOffDays,
            });
            setHolidays(polRes.data.holidays);
          }
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Failed to load attendance overview"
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
  }, [date, isAdmin, reloadKey]);

  function openManualForRecord(record?: AttendanceRecord) {
    if (record) {
      setManualForm({
        employeeId: record.employeeId,
        attendanceDate: record.attendanceDate.slice(0, 10),
        shiftId: record.shiftId ?? "",
        checkInTime: record.checkInTime
          ? new Date(record.checkInTime).toISOString().slice(11, 16)
          : "09:00",
        checkOutTime: record.checkOutTime
          ? new Date(record.checkOutTime).toISOString().slice(11, 16)
          : "18:00",
        status: record.status,
        totalBreakMinutes: record.totalBreakMinutes,
        reason: "",
      });
    } else {
      setManualForm({
        employeeId: employees[0]?.id ?? "",
        attendanceDate: date,
        shiftId: "",
        checkInTime: "09:00",
        checkOutTime: "18:00",
        status: "PRESENT",
        totalBreakMinutes: 60,
        reason: "",
      });
    }
    setManualOpen(true);
  }

  async function handleSaveManual(e: React.FormEvent) {
    e.preventDefault();
    const parsed = manualAttendanceFormSchema.safeParse(manualForm);
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Invalid input");
      return;
    }

    setManualSaving(true);
    try {
      const toIso = (d: string, hhmm?: string) => {
        if (!hhmm || !hhmm.trim()) return null;
        return hhmm.includes("T") ? hhmm : `${d}T${hhmm.trim()}:00.000Z`;
      };

      const res = await createManualAttendance({
        employeeId: parsed.data.employeeId,
        attendanceDate: parsed.data.attendanceDate,
        shiftId: parsed.data.shiftId ? parsed.data.shiftId : null,
        checkInTime: toIso(parsed.data.attendanceDate, parsed.data.checkInTime),
        checkOutTime: toIso(
          parsed.data.attendanceDate,
          parsed.data.checkOutTime
        ),
        status: parsed.data.status,
        totalBreakMinutes: parsed.data.totalBreakMinutes,
        reason: parsed.data.reason,
      });

      if (!res.success) {
        toast.error(res.error?.message ?? "Failed to record manual attendance");
        return;
      }
      toast.success("Manual attendance entry saved & audited");
      setManualOpen(false);
      triggerReload();
    } finally {
      setManualSaving(false);
    }
  }

  async function handleSavePolicy(e: React.FormEvent) {
    e.preventDefault();
    const parsed = attendancePolicyFormSchema.safeParse(policyForm);
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Invalid policy values");
      return;
    }
    setPolicySaving(true);
    try {
      const res = await updateAttendancePolicy(parsed.data);
      if (!res.success) {
        toast.error(res.error?.message ?? "Could not update policy");
        return;
      }
      toast.success("Company attendance policy updated");
      triggerReload();
    } finally {
      setPolicySaving(false);
    }
  }

  async function handleAddHoliday(e: React.FormEvent) {
    e.preventDefault();
    const parsed = holidayFormSchema.safeParse(holidayForm);
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Invalid holiday details");
      return;
    }
    const res = await createHoliday(parsed.data);
    if (!res.success) {
      toast.error(res.error?.message ?? "Could not add holiday");
      return;
    }
    toast.success(`Holiday "${parsed.data.name}" added`);
    setHolidayForm({ name: "", date: "", isOptional: false, description: "" });
    triggerReload();
  }

  async function handleDeleteHoliday(id: string) {
    const res = await deleteHoliday(id);
    if (!res.success) {
      toast.error(res.error?.message ?? "Could not remove holiday");
      return;
    }
    toast.success("Holiday removed");
    triggerReload();
  }

  const filteredRecords = React.useMemo(() => {
    const list = overview?.records ?? [];
    return list.filter((r) => {
      if (statusFilter && r.status !== statusFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const hay =
          `${r.employee.firstName} ${r.employee.lastName} ${r.employee.employeeCode}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [overview, statusFilter, search]);

  const columns: DataTableColumn<AttendanceRecord>[] = [
    {
      key: "employee",
      header: "Employee",
      cell: (r) => (
        <div>
          <p className="font-medium text-foreground">
            {r.employee.firstName} {r.employee.lastName}
          </p>
          <p className="text-xs text-muted-foreground">
            {r.employee.employeeCode} •{" "}
            {r.employee.department?.name ?? "Unassigned"}
          </p>
        </div>
      ),
    },
    {
      key: "shift",
      header: "Shift",
      cell: (r) => (
        <span className="text-xs text-muted-foreground">
          {r.shift ? `${r.shift.name} (${r.shift.startTime})` : "Default"}
        </span>
      ),
    },
    {
      key: "checkInTime",
      header: "Check In",
      cell: (r) => (
        <div>
          <span>{formatTimeDisplay(r.checkInTime, overview?.timezone)}</span>
          {r.isLate ? (
            <p className="text-[11px] text-amber-600">
              +{r.lateByMinutes}m late
            </p>
          ) : null}
        </div>
      ),
    },
    {
      key: "checkOutTime",
      header: "Check Out",
      cell: (r) => (
        <div>
          <span>{formatTimeDisplay(r.checkOutTime, overview?.timezone)}</span>
          {r.isEarlyDeparture ? (
            <p className="text-[11px] text-amber-600">
              -{r.earlyDepartureMinutes}m early
            </p>
          ) : null}
        </div>
      ),
    },
    {
      key: "working",
      header: "Work / Break",
      cell: (r) => (
        <span className="text-xs">
          {formatMinutes(r.totalWorkingMinutes)} /{" "}
          <span className="text-muted-foreground">
            {formatMinutes(r.totalBreakMinutes)}
          </span>
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      cell: (r) => (
        <div className="flex flex-wrap items-center gap-1">
          <Badge variant={getAttendanceBadgeVariant(r.status)}>
            {r.status.replace("_", " ")}
          </Badge>
          {r.breaks.some((b) => b.status === "ACTIVE") ? (
            <Badge variant="warning" className="text-[10px]">
              On Break
            </Badge>
          ) : null}
          {r.isManualEntry ? (
            <Badge variant="outline" className="text-[10px]">
              Manual
            </Badge>
          ) : null}
        </div>
      ),
    },
    {
      key: "actions",
      header: "",
      className: "text-right",
      cell: (r) => (
        <div className="flex justify-end gap-1">
          <Button
            variant="ghost"
            size="sm"
            onClick={(e) => {
              e.stopPropagation();
              setSelectedRecord(r);
            }}
          >
            <Eye className="size-4" />
          </Button>
          {isAdmin ? (
            <Button
              variant="outline"
              size="sm"
              onClick={(e) => {
                e.stopPropagation();
                openManualForRecord(r);
              }}
            >
              Adjust
            </Button>
          ) : null}
          {isAdmin ? (
            <Button
              size="sm"
              variant="ghost"
              className="text-destructive hover:text-destructive"
              title="Delete attendance record"
              onClick={async (e) => {
                e.stopPropagation();
                const res = await fetch(`/api/attendance/${r.id}`, {
                  method: "DELETE",
                  credentials: "include",
                });
                if (res.ok) window.location.reload();
              }}
            >
              Delete
            </Button>
          ) : null}
        </div>
      ),
    },
  ];

  const sum = overview?.summary;

  return (
    <div className="space-y-6">
      <PageHeader
        title={isAdmin ? "Attendance Management" : "Team Attendance Overview"}
        description={
          isAdmin
            ? `Monitor company-wide attendance, manual overrides, and policies (${overview?.timezone ?? "UTC"}).`
            : "Monitor daily attendance, active breaks, and pending approvals for your assigned team."
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" asChild>
              <Link href="/regularizations">
                <ClipboardCheck className="size-4" />
                Approvals ({sum?.pendingRegularizations ?? 0})
              </Link>
            </Button>
            {isAdmin ? (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPolicyOpen(true)}
                >
                  <Settings2 className="size-4" />
                  Policy & Holidays
                </Button>
                <GlobalExportButtons filename="attendance-overview" />
                <Button size="sm" onClick={() => openManualForRecord()}>
                  <Plus className="size-4" />
                  Manual Entry
                </Button>
              </>
            ) : null}
          </div>
        }
      />

      {error ? (
        <ErrorState description={error} onRetry={triggerReload} />
      ) : (
        <>
          {sum ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-6">
              <DashboardCard
                title="Headcount"
                value={sum.totalEmployees}
                subtitle="Active roster"
                icon={Users}
                iconTone="slate"
              />
              <DashboardCard
                title="Present Today"
                value={sum.presentToday}
                subtitle={`Checked out: ${sum.checkedOut}`}
                icon={CheckCircle2}
                iconTone="emerald"
              />
              <DashboardCard
                title="Absent / Unpunched"
                value={sum.absentToday}
                subtitle={formatDateDisplay(overview?.date)}
                icon={UserX}
                iconTone="amber"
              />
              <DashboardCard
                title="Late Arrivals"
                value={sum.lateArrivals}
                subtitle="Past grace window"
                icon={AlertTriangle}
                iconTone="amber"
              />
              <DashboardCard
                title="On Break"
                value={sum.onBreak}
                subtitle={`Pending Reg: ${sum.pendingRegularizations}`}
                icon={Coffee}
                iconTone="sky"
              />
              <DashboardCard
                title="Overtime (Appr)"
                value={formatMinutes(sum.totalApprovedOvertimeMinutes)}
                subtitle={`Pending OT: ${sum.pendingOvertime}`}
                icon={TrendingUp}
                iconTone="indigo"
              />
            </div>
          ) : null}

          <FilterBar
            search={search}
            onSearchChange={setSearch}
            searchPlaceholder="Search employee name or code..."
            hasActiveFilters={Boolean(statusFilter || search)}
            onReset={() => {
              setStatusFilter("");
              setSearch("");
            }}
          >
            <div className="flex items-center gap-1.5">
              <CalendarClock className="h-3.5 w-3.5 text-muted-foreground" />
              <Input
                type="date"
                value={date}
                onChange={(e) => {
                  setIsLoading(true);
                  setDate(e.target.value);
                }}
                className="h-9 w-40 text-xs"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-9 rounded-lg border border-input bg-card px-2.5 text-xs text-foreground outline-none focus-visible:border-ring"
            >
              <option value="">All statuses</option>
              <option value="PRESENT">Present</option>
              <option value="LATE">Late</option>
              <option value="HALF_DAY">Half Day</option>
              <option value="ABSENT">Absent</option>
              <option value="ON_LEAVE">On Leave</option>
              <option value="HOLIDAY">Holiday</option>
            </select>
          </FilterBar>

          <DataTable
            columns={columns}
            data={filteredRecords}
            keyExtractor={(r) => r.id}
            isLoading={isLoading}
            onRowClick={(r) => setSelectedRecord(r)}
            emptyTitle="No attendance punches recorded for this date"
            emptyDescription="Records appear here once employees check in or manual attendance entries are recorded."
            emptyAction={
              isAdmin ? (
                <Button size="sm" onClick={() => openManualForRecord()}>
                  <LogOut className="size-4" />
                  Record Manual Attendance
                </Button>
              ) : undefined
            }
          />
        </>
      )}

      <AttendanceDetailDialog
        record={selectedRecord}
        open={Boolean(selectedRecord)}
        onOpenChange={(open) => {
          if (!open) setSelectedRecord(null);
        }}
        timezone={overview?.timezone}
      />

      {/* Admin Manual Entry / Adjustment Modal */}
      {isAdmin ? (
        <FormDialog
          open={manualOpen}
          onOpenChange={setManualOpen}
          title="Manual Attendance / Adjustment"
          description="Record or adjust an employee's attendance record. Reason is mandatory and written to the audit log."
          submitLabel="Save Entry"
          isSubmitting={manualSaving}
          onSubmit={handleSaveManual}
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label>Employee</Label>
              <select
                className={SELECT_CLS}
                value={manualForm.employeeId}
                onChange={(e) =>
                  setManualForm((f) => ({ ...f, employeeId: e.target.value }))
                }
                required
              >
                <option value="">Select employee...</option>
                {employees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.employeeCode} — {emp.firstName} {emp.lastName}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label>Date</Label>
              <Input
                type="date"
                value={manualForm.attendanceDate}
                onChange={(e) =>
                  setManualForm((f) => ({
                    ...f,
                    attendanceDate: e.target.value,
                  }))
                }
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label>Status</Label>
              <select
                className={SELECT_CLS}
                value={manualForm.status}
                onChange={(e) =>
                  setManualForm((f) => ({
                    ...f,
                    status: e.target.value as AttendanceStatus,
                  }))
                }
              >
                <option value="PRESENT">Present</option>
                <option value="LATE">Late</option>
                <option value="HALF_DAY">Half Day</option>
                <option value="ABSENT">Absent</option>
                <option value="ON_LEAVE">On Leave</option>
                <option value="WEEKLY_OFF">Weekly Off</option>
                <option value="HOLIDAY">Holiday</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <Label>Check-In (HH:mm UTC)</Label>
              <Input
                type="time"
                value={manualForm.checkInTime}
                onChange={(e) =>
                  setManualForm((f) => ({ ...f, checkInTime: e.target.value }))
                }
              />
            </div>

            <div className="space-y-1.5">
              <Label>Check-Out (HH:mm UTC)</Label>
              <Input
                type="time"
                value={manualForm.checkOutTime}
                onChange={(e) =>
                  setManualForm((f) => ({
                    ...f,
                    checkOutTime: e.target.value,
                  }))
                }
              />
            </div>

            <div className="space-y-1.5">
              <Label>Shift (optional)</Label>
              <select
                className={SELECT_CLS}
                value={manualForm.shiftId}
                onChange={(e) =>
                  setManualForm((f) => ({ ...f, shiftId: e.target.value }))
                }
              >
                <option value="">Use active shift</option>
                {shifts.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.startTime} - {s.endTime})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label>Break Minutes</Label>
              <Input
                type="number"
                min={0}
                max={480}
                value={manualForm.totalBreakMinutes}
                onChange={(e) =>
                  setManualForm((f) => ({
                    ...f,
                    totalBreakMinutes: Number(e.target.value),
                  }))
                }
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <Label>Mandatory Reason</Label>
              <Input
                value={manualForm.reason}
                onChange={(e) =>
                  setManualForm((f) => ({ ...f, reason: e.target.value }))
                }
                placeholder="Explain why this manual entry/correction is needed..."
                required
              />
            </div>
          </div>
        </FormDialog>
      ) : null}

      {/* Admin Policy & Holidays Modal */}
      {isAdmin ? (
        <FormDialog
          open={policyOpen}
          onOpenChange={setPolicyOpen}
          title="Attendance Policy & Holidays"
          description="Configure company timezone, working hour thresholds, weekly offs, and holidays."
          submitLabel="Save Policy"
          isSubmitting={policySaving}
          onSubmit={handleSavePolicy}
          maxWidthClassName="sm:max-w-2xl"
        >
          <Tabs defaultValue="policy">
            <TabsList className="mb-3 grid w-full grid-cols-2">
              <TabsTrigger value="policy">Policy Settings</TabsTrigger>
              <TabsTrigger value="holidays">
                Holidays ({holidays.length})
              </TabsTrigger>
            </TabsList>

            <TabsContent value="policy" className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Company Timezone (IANA)</Label>
                  <Input
                    value={policyForm.timezone}
                    onChange={(e) =>
                      setPolicyForm((p) => ({
                        ...p,
                        timezone: e.target.value,
                      }))
                    }
                    placeholder="UTC or Asia/Kolkata"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Full-Day Threshold (min)</Label>
                  <Input
                    type="number"
                    value={policyForm.fullDayThresholdMinutes}
                    onChange={(e) =>
                      setPolicyForm((p) => ({
                        ...p,
                        fullDayThresholdMinutes: Number(e.target.value),
                      }))
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Default Grace Period (min)</Label>
                  <Input
                    type="number"
                    value={policyForm.defaultGracePeriodMinutes}
                    onChange={(e) =>
                      setPolicyForm((p) => ({
                        ...p,
                        defaultGracePeriodMinutes: Number(e.target.value),
                      }))
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Half-Day Threshold (min)</Label>
                  <Input
                    type="number"
                    value={policyForm.halfDayThresholdMinutes}
                    onChange={(e) =>
                      setPolicyForm((p) => ({
                        ...p,
                        halfDayThresholdMinutes: Number(e.target.value),
                      }))
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Minimum Overtime (min)</Label>
                  <Input
                    type="number"
                    value={policyForm.overtimeMinMinutes}
                    onChange={(e) =>
                      setPolicyForm((p) => ({
                        ...p,
                        overtimeMinMinutes: Number(e.target.value),
                      }))
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Max Daily Break (min)</Label>
                  <Input
                    type="number"
                    value={policyForm.maxDailyBreakMinutes}
                    onChange={(e) =>
                      setPolicyForm((p) => ({
                        ...p,
                        maxDailyBreakMinutes: Number(e.target.value),
                      }))
                    }
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label>Weekly Off Days</Label>
                <div className="flex flex-wrap gap-2">
                  {WEEKDAY_NAMES.map((dayName, idx) => {
                    const active = policyForm.weeklyOffDays.includes(idx);
                    return (
                      <Button
                        key={dayName}
                        type="button"
                        size="sm"
                        variant={active ? "default" : "outline"}
                        onClick={() =>
                          setPolicyForm((p) => ({
                            ...p,
                            weeklyOffDays: active
                              ? p.weeklyOffDays.filter((d) => d !== idx)
                              : [...p.weeklyOffDays, idx].sort(),
                          }))
                        }
                      >
                        {dayName}
                      </Button>
                    );
                  })}
                </div>
              </div>
            </TabsContent>

            <TabsContent value="holidays" className="space-y-4">
              <div className="grid gap-2 rounded-lg border border-border/80 bg-muted/25 p-3 sm:grid-cols-3">
                <Input
                  placeholder="Holiday name"
                  value={holidayForm.name}
                  onChange={(e) =>
                    setHolidayForm((h) => ({ ...h, name: e.target.value }))
                  }
                />
                <Input
                  type="date"
                  value={holidayForm.date}
                  onChange={(e) =>
                    setHolidayForm((h) => ({ ...h, date: e.target.value }))
                  }
                />
                <Button
                  type="button"
                  size="sm"
                  onClick={(e) => void handleAddHoliday(e)}
                >
                  <Plus className="size-4" />
                  Add Holiday
                </Button>
              </div>

              <div className="max-h-56 space-y-2 overflow-y-auto">
                {holidays.length === 0 ? (
                  <p className="py-4 text-center text-xs text-muted-foreground">
                    No holidays configured yet.
                  </p>
                ) : (
                  holidays.map((h) => (
                    <div
                      key={h.id}
                      className="flex items-center justify-between rounded-lg border border-border/70 px-3 py-2 text-xs"
                    >
                      <div>
                        <p className="font-medium text-foreground">{h.name}</p>
                        <p className="text-muted-foreground">
                          {formatDateDisplay(h.date)}
                        </p>
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="text-destructive"
                        onClick={() => void handleDeleteHoliday(h.id)}
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </div>
                  ))
                )}
              </div>
            </TabsContent>
          </Tabs>
        </FormDialog>
      ) : null}
    </div>
  );
}
