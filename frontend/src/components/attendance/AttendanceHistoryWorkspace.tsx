"use client";
import { isFullAccessRole } from "@/types/auth";

import * as React from "react";
import {
  ArrowUpDown,
  CalendarDays,
  CheckCircle2,
  Clock,
  Eye,
  Timer,
  TrendingUp,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DashboardCard } from "@/components/shared/DashboardCard";
import { DataTable, type DataTableColumn } from "@/components/shared/DataTable";
import { ErrorState } from "@/components/shared/ErrorState";
import { FilterBar } from "@/components/shared/FilterBar";
import { AttendanceDetailDialog } from "@/components/attendance/AttendanceDetailDialog";
import {
  formatDateDisplay,
  formatMinutes,
  formatTimeDisplay,
  getAttendanceBadgeVariant,
} from "@/components/attendance/attendance-formatters";
import { useDebounce } from "@/hooks/use-debounce";
import { PageHeader } from "@/layouts/PageHeader";
import {
  fetchAttendanceHistory,
  fetchAttendanceSummary,
} from "@/services/hrms.service";
import type { ApiPaginationMeta } from "@/types/api";
import type { AuthenticatedUser } from "@/types/auth";
import type { AttendanceRecord, AttendanceSummary } from "@/types/hrms";

const SELECT_CLS =
  "h-9 rounded-lg border border-input bg-card px-2.5 text-xs text-foreground outline-none focus-visible:border-ring";

export function AttendanceHistoryWorkspace({
  user,
}: {
  user: AuthenticatedUser;
}) {
  const currentMonth = new Date().toISOString().slice(0, 7);
  const [records, setRecords] = React.useState<AttendanceRecord[]>([]);
  const [pagination, setPagination] = React.useState<ApiPaginationMeta>();
  const [summary, setSummary] = React.useState<AttendanceSummary | null>(null);
  const [selectedRecord, setSelectedRecord] =
    React.useState<AttendanceRecord | null>(null);

  const [month, setMonth] = React.useState(currentMonth);
  const [status, setStatus] = React.useState("");
  const [search, setSearch] = React.useState("");
  const debouncedSearch = useDebounce(search, 300);
  const [page, setPage] = React.useState(1);
  const [sortBy, setSortBy] = React.useState("attendanceDate");
  const [sortOrder, setSortOrder] = React.useState<"asc" | "desc">("desc");
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [reloadKey, setReloadKey] = React.useState(0);

  const canSeeOthers = isFullAccessRole(user.role) || user.role === "MANAGER";

  const triggerReload = React.useCallback(() => {
    setIsLoading(true);
    setReloadKey((k) => k + 1);
  }, []);

  React.useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const [histRes, sumRes] = await Promise.all([
          fetchAttendanceHistory({
            page,
            pageSize: 15,
            month: month || undefined,
            status: status || undefined,
            search: debouncedSearch || undefined,
            sortBy,
            sortOrder,
          }),
          fetchAttendanceSummary({ month: month || undefined }),
        ]);
        if (cancelled) return;
        if (!histRes.success) {
          setError(histRes.error.message ?? "Failed to load attendance history");
          return;
        }
        setRecords(histRes.data);
        setPagination(histRes.meta?.pagination);
        setSummary(sumRes.success && sumRes.data ? sumRes.data : null);
        setError(null);
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Failed to load attendance history"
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
  }, [page, month, status, debouncedSearch, sortBy, sortOrder, reloadKey]);

  const columns: DataTableColumn<AttendanceRecord>[] = [
    {
      key: "attendanceDate",
      header: "Date",
      cell: (r) => (
        <span className="font-medium text-foreground">
          {formatDateDisplay(r.attendanceDate)}
        </span>
      ),
    },
    ...(canSeeOthers
      ? [
          {
            key: "employee",
            header: "Employee",
            cell: (r: AttendanceRecord) => (
              <div>
                <p className="font-medium">
                  {r.employee.firstName} {r.employee.lastName}
                </p>
                <p className="text-xs text-muted-foreground">
                  {r.employee.employeeCode}
                </p>
              </div>
            ),
          },
        ]
      : []),
    {
      key: "shift",
      header: "Shift",
      cell: (r) => (
        <span className="text-xs text-muted-foreground">
          {r.shift ? `${r.shift.name} (${r.shift.startTime})` : "Standard"}
        </span>
      ),
    },
    {
      key: "checkInTime",
      header: "Check In",
      cell: (r) => formatTimeDisplay(r.checkInTime),
    },
    {
      key: "checkOutTime",
      header: "Check Out",
      cell: (r) => formatTimeDisplay(r.checkOutTime),
    },
    {
      key: "totalWorkingMinutes",
      header: "Work Hrs",
      cell: (r) => (
        <span className="font-medium">
          {formatMinutes(r.totalWorkingMinutes)}
        </span>
      ),
    },
    {
      key: "overtime",
      header: "OT (Calc / Appr)",
      cell: (r) => (
        <span className="text-xs">
          {formatMinutes(r.calculatedOvertimeMinutes)} /{" "}
          <span className="font-medium text-emerald-600">
            {formatMinutes(r.approvedOvertimeMinutes)}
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
          {r.isRegularized ? (
            <Badge variant="outline" className="text-[10px]">
              Reg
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
        <div className="flex items-center justify-end gap-1">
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
          <Button
            variant="ghost"
            size="sm"
            className="text-destructive hover:text-destructive"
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
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Attendance History"
        description={
          isFullAccessRole(user.role)
            ? "Company-wide daily attendance records, filters, and monthly summaries."
            : user.role === "MANAGER"
              ? "Your personal and assigned team attendance records."
              : "Review your daily check-ins, working hours, late indicators, and monthly summary."
        }
      />

      {summary ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <DashboardCard
            title="Present Days"
            value={`${summary.presentDays} / ${summary.totalWorkingDays}`}
            subtitle={`Half days: ${summary.halfDays} • Absent: ${summary.absentDays}`}
            icon={CheckCircle2}
            iconTone="emerald"
          />
          <DashboardCard
            title="Total Hours Worked"
            value={formatMinutes(summary.totalWorkingMinutes)}
            subtitle={`Month: ${summary.month}`}
            icon={Timer}
            iconTone="indigo"
          />
          <DashboardCard
            title="Punctuality Flags"
            value={`${summary.lateArrivals} late`}
            subtitle={`Early departures: ${summary.earlyDepartures}`}
            icon={Clock}
            iconTone="amber"
          />
          <DashboardCard
            title="Approved Overtime"
            value={formatMinutes(summary.totalApprovedOvertimeMinutes)}
            subtitle={`Calculated: ${formatMinutes(summary.totalCalculatedOvertimeMinutes)}`}
            icon={TrendingUp}
            iconTone="sky"
          />
        </div>
      ) : null}

      <FilterBar
        search={canSeeOthers ? search : undefined}
        onSearchChange={
          canSeeOthers
            ? (v) => {
                setIsLoading(true);
                setSearch(v);
                setPage(1);
              }
            : undefined
        }
        searchPlaceholder="Search employee name or code..."
        hasActiveFilters={Boolean(status || search || month !== currentMonth)}
        onReset={() => {
          setIsLoading(true);
          setMonth(currentMonth);
          setStatus("");
          setSearch("");
          setPage(1);
        }}
      >
        <div className="flex items-center gap-1.5">
          <CalendarDays className="h-3.5 w-3.5 text-muted-foreground" />
          <Input
            type="month"
            value={month}
            onChange={(e) => {
              setIsLoading(true);
              setMonth(e.target.value);
              setPage(1);
            }}
            className="h-9 w-40 text-xs"
          />
        </div>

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
          <option value="PRESENT">Present</option>
          <option value="LATE">Late</option>
          <option value="HALF_DAY">Half Day</option>
          <option value="ABSENT">Absent</option>
          <option value="HOLIDAY">Holiday</option>
          <option value="WEEKLY_OFF">Weekly Off</option>
        </select>

        <select
          value={sortBy}
          onChange={(e) => {
            setIsLoading(true);
            setSortBy(e.target.value);
          }}
          className={SELECT_CLS}
        >
          <option value="attendanceDate">Sort: Date</option>
          <option value="totalWorkingMinutes">Sort: Working Hours</option>
          <option value="lateByMinutes">Sort: Late Minutes</option>
          <option value="status">Sort: Status</option>
        </select>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => {
            setIsLoading(true);
            setSortOrder((o) => (o === "asc" ? "desc" : "asc"));
          }}
        >
          <ArrowUpDown className="size-3.5" />
          {sortOrder.toUpperCase()}
        </Button>
      </FilterBar>

      {error ? (
        <ErrorState description={error} onRetry={triggerReload} />
      ) : (
        <DataTable
          columns={columns}
          data={records}
          keyExtractor={(r) => r.id}
          isLoading={isLoading}
          pagination={pagination}
          onPageChange={(nextPage) => {
            setIsLoading(true);
            setPage(nextPage);
          }}
          onRowClick={(r) => setSelectedRecord(r)}
          emptyTitle="No attendance records found"
          emptyDescription="No attendance logs match your selected month or status filter."
        />
      )}

      <AttendanceDetailDialog
        record={selectedRecord}
        open={Boolean(selectedRecord)}
        onOpenChange={(open) => {
          if (!open) setSelectedRecord(null);
        }}
      />
    </div>
  );
}
