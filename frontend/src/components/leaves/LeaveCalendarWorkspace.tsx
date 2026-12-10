"use client";
import { isFullAccessRole } from "@/types/auth";

import * as React from "react";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { DataTable, type DataTableColumn } from "@/components/shared/DataTable";
import { ErrorState } from "@/components/shared/ErrorState";
import { FilterBar } from "@/components/shared/FilterBar";
import { formatDateDisplay } from "@/components/attendance/attendance-formatters";
import {
  formatLeaveDays,
  getLeaveStatusVariant,
} from "@/components/leaves/leave-formatters";
import { PageHeader } from "@/layouts/PageHeader";
import { fetchDepartments, fetchLeaveCalendar } from "@/services/hrms.service";
import type { AuthenticatedUser } from "@/types/auth";
import type { DepartmentSummary, LeaveCalendarData } from "@/types/hrms";

type CalendarViewMode = "month" | "week" | "list";

export function LeaveCalendarWorkspace({
  user,
}: {
  user: AuthenticatedUser;
}) {
  const defaultScope: "self" | "team" | "company" =
    isFullAccessRole(user.role) ? "company" : user.role === "MANAGER" ? "team" : "self";

  const [viewMode, setViewMode] = React.useState<CalendarViewMode>("month");
  const [scope, setScope] = React.useState<"self" | "team" | "company">(
    defaultScope
  );
  const [departmentId, setDepartmentId] = React.useState("");
  const [departments, setDepartments] = React.useState<DepartmentSummary[]>([]);

  const [cursorDate, setCursorDate] = React.useState(() => {
    const d = new Date();
    return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1));
  });

  const [calendar, setCalendar] = React.useState<LeaveCalendarData | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [reloadKey, setReloadKey] = React.useState(0);

  const rangeBounds = React.useMemo(() => {
    const y = cursorDate.getUTCFullYear();
    const m = cursorDate.getUTCMonth();
    if (viewMode === "week") {
      const start = new Date(cursorDate);
      const dow = start.getUTCDay();
      start.setUTCDate(start.getUTCDate() - dow);
      const end = new Date(start);
      end.setUTCDate(start.getUTCDate() + 6);
      return {
        startDate: start.toISOString().slice(0, 10),
        endDate: end.toISOString().slice(0, 10),
      };
    }
    const start = new Date(Date.UTC(y, m, 1));
    const end = new Date(Date.UTC(y, m + 1, 0));
    return {
      startDate: start.toISOString().slice(0, 10),
      endDate: end.toISOString().slice(0, 10),
    };
  }, [cursorDate, viewMode]);

  const triggerReload = React.useCallback(() => {
    setIsLoading(true);
    setReloadKey((k) => k + 1);
  }, []);

  React.useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const [calRes, deptRes] = await Promise.all([
          fetchLeaveCalendar({
            scope,
            startDate: rangeBounds.startDate,
            endDate: rangeBounds.endDate,
            departmentId: departmentId || undefined,
          }),
          isFullAccessRole(user.role)
            ? fetchDepartments({ pageSize: 50, isActive: true })
            : Promise.resolve(null),
        ]);
        if (cancelled) return;
        if (!calRes.success) {
          setError(calRes.error.message ?? "Failed to load leave calendar");
          return;
        }
        setCalendar(calRes.data);
        if (deptRes && deptRes.success) setDepartments(deptRes.data);
        setError(null);
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Failed to load leave calendar"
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
  }, [scope, rangeBounds, departmentId, user.role, reloadKey]);

  function stepPeriod(direction: -1 | 1) {
    setIsLoading(true);
    setCursorDate((prev) => {
      const next = new Date(prev);
      if (viewMode === "week") {
        next.setUTCDate(next.getUTCDate() + direction * 7);
      } else {
        next.setUTCMonth(next.getUTCMonth() + direction);
      }
      return next;
    });
  }

  const gridDays = React.useMemo(() => {
    const start = new Date(`${rangeBounds.startDate}T00:00:00.000Z`);
    const end = new Date(`${rangeBounds.endDate}T00:00:00.000Z`);
    const days: string[] = [];
    for (
      let cur = new Date(start);
      cur <= end;
      cur.setUTCDate(cur.getUTCDate() + 1)
    ) {
      days.push(cur.toISOString().slice(0, 10));
    }
    return days;
  }, [rangeBounds]);

  const listCols: DataTableColumn<LeaveCalendarData["events"][number]>[] = [
    {
      key: "employeeName",
      header: "Employee",
      cell: (ev) => (
        <div>
          <p className="font-medium">{ev.employeeName}</p>
          <p className="text-xs text-muted-foreground">
            {ev.employeeCode} • {ev.department}
          </p>
        </div>
      ),
    },
    {
      key: "leaveType",
      header: "Leave Type",
      cell: (ev) => (
        <Badge variant="outline">
          {ev.leaveType} ({ev.leaveCode})
        </Badge>
      ),
    },
    {
      key: "dates",
      header: "Dates",
      cell: (ev) => (
        <span className="text-xs">
          {formatDateDisplay(ev.startDate)} → {formatDateDisplay(ev.endDate)}
        </span>
      ),
    },
    {
      key: "totalDays",
      header: "Days",
      cell: (ev) => `${formatLeaveDays(ev.totalDays)} d`,
    },
    {
      key: "status",
      header: "Status",
      cell: (ev) => (
        <Badge variant={getLeaveStatusVariant(ev.status)}>{ev.status}</Badge>
      ),
    },
    {
      key: "reason",
      header: "Notes",
      cell: (ev) => (
        <span className="text-xs text-muted-foreground">
          {ev.reason ?? "Private"}
        </span>
      ),
    },
  ];

  const periodLabel = new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "long",
    timeZone: "UTC",
  }).format(cursorDate);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Leave Calendar"
        description="Monthly, weekly, and list views of scheduled leaves and company holidays."
        actions={
          <div className="flex items-center gap-1 rounded-lg border border-border bg-card p-1">
            {(["month", "week", "list"] as const).map((mode) => (
              <Button
                key={mode}
                size="sm"
                variant={viewMode === mode ? "default" : "ghost"}
                className="h-7 px-2.5 text-xs capitalize"
                onClick={() => {
                  setIsLoading(true);
                  setViewMode(mode);
                }}
              >
                {mode}
              </Button>
            ))}
          </div>
        }
      />

      <FilterBar
        actions={
          <div className="flex items-center gap-1.5">
            <Button
              variant="outline"
              size="sm"
              onClick={() => stepPeriod(-1)}
            >
              <ChevronLeft className="size-4" />
            </Button>
            <span className="min-w-36 text-center text-xs font-semibold">
              {viewMode === "week"
                ? `${rangeBounds.startDate} – ${rangeBounds.endDate}`
                : periodLabel}
            </span>
            <Button variant="outline" size="sm" onClick={() => stepPeriod(1)}>
              <ChevronRight className="size-4" />
            </Button>
          </div>
        }
      >
        <CalendarDays className="h-4 w-4 text-muted-foreground" />
        <select
          value={scope}
          onChange={(e) => {
            setIsLoading(true);
            setScope(e.target.value as "self" | "team" | "company");
          }}
          className="h-9 rounded-lg border border-input bg-card px-2.5 text-xs"
        >
          <option value="self">My Leaves</option>
          <option value="team">
            {user.role === "EMPLOYEE"
              ? "Department Schedule (Approved)"
              : "Team Schedule"}
          </option>
          {isFullAccessRole(user.role) ? (
            <option value="company">Company-Wide</option>
          ) : null}
        </select>

        {isFullAccessRole(user.role) && scope === "company" ? (
          <select
            value={departmentId}
            onChange={(e) => {
              setIsLoading(true);
              setDepartmentId(e.target.value);
            }}
            className="h-9 rounded-lg border border-input bg-card px-2.5 text-xs"
          >
            <option value="">All departments</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        ) : null}
      </FilterBar>

      {error ? (
        <ErrorState description={error} onRetry={triggerReload} />
      ) : viewMode === "list" ? (
        <DataTable
          columns={listCols}
          data={calendar?.events ?? []}
          keyExtractor={(e) => e.id}
          isLoading={isLoading}
          emptyTitle="No leave events in this period"
          emptyDescription="Scheduled leaves and holidays appear here."
        />
      ) : (
        <Card>
          <CardContent className="p-4">
            <div className="grid grid-cols-7 gap-2 text-center text-xs font-semibold text-muted-foreground pb-2">
              {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
                <div key={d}>{d}</div>
              ))}
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-7">
              {viewMode === "month" &&
                Array.from({
                  length: new Date(`${gridDays[0]}T00:00:00.000Z`).getUTCDay(),
                }).map((_, idx) => (
                  <div
                    key={`pad-${idx}`}
                    className="hidden min-h-24 rounded-lg bg-muted/20 sm:block"
                  />
                ))}

              {gridDays.map((dateStr) => {
                const dayEvents = (calendar?.events ?? []).filter(
                  (ev) => ev.startDate <= dateStr && ev.endDate >= dateStr
                );
                const dayHoliday = (calendar?.holidays ?? []).find(
                  (h) => h.date.slice(0, 10) === dateStr
                );

                return (
                  <div
                    key={dateStr}
                    className={`min-h-24 rounded-lg border p-2 text-xs ${
                      dayHoliday
                        ? "border-sky-500/40 bg-sky-500/10"
                        : "border-border/70 bg-card"
                    }`}
                  >
                    <div className="mb-1 flex items-center justify-between font-medium">
                      <span>{Number(dateStr.slice(8, 10))}</span>
                      {dayHoliday ? (
                        <Badge variant="info" className="px-1.5 py-0 text-[9px]">
                          Holiday
                        </Badge>
                      ) : null}
                    </div>
                    {dayHoliday ? (
                      <p className="mb-1 truncate text-[10px] font-medium text-sky-700 dark:text-sky-300">
                        {dayHoliday.name}
                      </p>
                    ) : null}
                    <div className="space-y-1">
                      {dayEvents.slice(0, 3).map((ev) => (
                        <div
                          key={`${ev.id}-${dateStr}`}
                          className={`truncate rounded px-1.5 py-0.5 text-[10px] font-medium ${
                            ev.status === "APPROVED"
                              ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                              : "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                          }`}
                          title={`${ev.employeeName} — ${ev.leaveType} (${ev.status})`}
                        >
                          {ev.employeeName.split(" ")[0]} • {ev.leaveCode}
                        </div>
                      ))}
                      {dayEvents.length > 3 ? (
                        <p className="text-[10px] text-muted-foreground">
                          +{dayEvents.length - 3} more
                        </p>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
