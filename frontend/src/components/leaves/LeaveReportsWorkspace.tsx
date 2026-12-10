"use client";
import { isFullAccessRole } from "@/types/auth";

import * as React from "react";
import { BarChart3, FileSpreadsheet, FileText } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DataTable, type DataTableColumn } from "@/components/shared/DataTable";
import { ErrorState } from "@/components/shared/ErrorState";
import { FilterBar } from "@/components/shared/FilterBar";
import { PageHeader } from "@/layouts/PageHeader";
import {
  downloadLeaveReport,
  fetchDepartments,
  fetchLeaveReport,
  fetchLeaveTypes,
} from "@/services/hrms.service";
import type { AuthenticatedUser } from "@/types/auth";
import type {
  AttendanceReportData,
  DepartmentSummary,
  LeaveTypeItem,
} from "@/types/hrms";

const LEAVE_REPORT_TYPES = [
  { value: "employee", label: "Employee-wise Leave Report" },
  { value: "department", label: "Department-wise Leave Report" },
  { value: "leave_type", label: "Leave Type Report" },
  { value: "monthly", label: "Monthly Leave Report" },
  { value: "annual", label: "Annual Leave Report" },
  { value: "balance", label: "Leave Balance Report" },
  { value: "pending", label: "Pending Approval Report" },
  { value: "utilization", label: "Leave Utilization Report" },
];

const SELECT_CLS =
  "h-9 rounded-lg border border-input bg-card px-2.5 text-xs text-foreground outline-none focus-visible:border-ring";

export function LeaveReportsWorkspace({
  user,
}: {
  user: AuthenticatedUser;
}) {
  const [reportType, setReportType] = React.useState("employee");
  const [year, setYear] = React.useState(() => new Date().getUTCFullYear());
  const [month, setMonth] = React.useState("");
  const [departmentId, setDepartmentId] = React.useState("");
  const [leaveTypeId, setLeaveTypeId] = React.useState("");

  const [departments, setDepartments] = React.useState<DepartmentSummary[]>([]);
  const [leaveTypes, setLeaveTypes] = React.useState<LeaveTypeItem[]>([]);
  const [report, setReport] = React.useState<AttendanceReportData | null>(null);
  const [exporting, setExporting] = React.useState<"xlsx" | "pdf" | null>(null);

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
        const [repRes, deptRes, ltRes] = await Promise.all([
          fetchLeaveReport({
            reportType,
            year,
            month: month || undefined,
            departmentId: departmentId || undefined,
            leaveTypeId: leaveTypeId || undefined,
          }),
          fetchDepartments({ pageSize: 50 }),
          fetchLeaveTypes({ pageSize: 50 }),
        ]);
        if (cancelled) return;
        if (!repRes.success) {
          setError(repRes.error.message ?? "Failed to generate leave report");
          return;
        }
        setReport(repRes.data);
        if (deptRes.success) setDepartments(deptRes.data);
        if (ltRes.success) setLeaveTypes(ltRes.data);
        setError(null);
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Failed to load leave report"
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
  }, [reportType, year, month, departmentId, leaveTypeId, reloadKey]);

  async function handleExport(format: "xlsx" | "pdf") {
    setExporting(format);
    try {
      const res = await downloadLeaveReport({
        reportType,
        year,
        month: month || undefined,
        departmentId: departmentId || undefined,
        leaveTypeId: leaveTypeId || undefined,
        format,
      });
      if (!res.ok) {
        toast.error(res.error ?? "Export failed");
        return;
      }
      toast.success(`Downloaded ${res.filename}`);
    } finally {
      setExporting(null);
    }
  }

  const columns: DataTableColumn<Record<string, unknown>>[] = React.useMemo(
    () =>
      (report?.columns ?? []).map((c) => ({
        key: c.key,
        header: c.header,
        cell: (r: Record<string, unknown>) =>
          r[c.key] !== null && r[c.key] !== undefined && r[c.key] !== ""
            ? String(r[c.key])
            : "—",
      })),
    [report?.columns]
  );

  const rows = React.useMemo(
    () =>
      (report?.rows ?? []).map((r, i) => ({
        ...r,
        __k: `${i}-${String(r.employeeCode ?? r.department ?? r.leaveType ?? i)}`,
      })),
    [report?.rows]
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Leave Reports & Exports"
        description={
          isFullAccessRole(user.role)
            ? "Company-wide leave utilization, balances, pending requests, and department reports with Excel & PDF export."
            : "Assigned team leave reports with Excel & PDF export."
        }
        actions={
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={Boolean(exporting) || isLoading}
              onClick={() => void handleExport("xlsx")}
            >
              <FileSpreadsheet className="size-4 text-emerald-600" />
              {exporting === "xlsx" ? "Exporting..." : "Export Excel (.xlsx)"}
            </Button>
            <Button
              size="sm"
              disabled={Boolean(exporting) || isLoading}
              onClick={() => void handleExport("pdf")}
            >
              <FileText className="size-4" />
              {exporting === "pdf" ? "Generating..." : "Export PDF"}
            </Button>
          </div>
        }
      />

      <FilterBar
        hasActiveFilters={Boolean(month || departmentId || leaveTypeId)}
        onReset={() => {
          setIsLoading(true);
          setMonth("");
          setDepartmentId("");
          setLeaveTypeId("");
        }}
      >
        <BarChart3 className="h-4 w-4 text-muted-foreground" />
        <select
          value={reportType}
          onChange={(e) => {
            setIsLoading(true);
            setReportType(e.target.value);
          }}
          className={SELECT_CLS}
        >
          {LEAVE_REPORT_TYPES.map((rt) => (
            <option key={rt.value} value={rt.value}>
              {rt.label}
            </option>
          ))}
        </select>

        <Input
          type="number"
          min={2020}
          max={2100}
          value={year}
          onChange={(e) => {
            setIsLoading(true);
            setYear(Number(e.target.value));
          }}
          className="h-9 w-24 text-xs"
        />

        <Input
          type="month"
          value={month}
          onChange={(e) => {
            setIsLoading(true);
            setMonth(e.target.value);
          }}
          className="h-9 w-40 text-xs"
          title="Optional month filter"
        />

        <select
          value={departmentId}
          onChange={(e) => {
            setIsLoading(true);
            setDepartmentId(e.target.value);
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
      </FilterBar>

      {error ? (
        <ErrorState description={error} onRetry={triggerReload} />
      ) : (
        <DataTable
          columns={columns}
          data={rows}
          keyExtractor={(r) => String(r.__k)}
          isLoading={isLoading}
          emptyTitle="No leave report rows"
          emptyDescription="Adjust the report type or year/month filters."
        />
      )}
    </div>
  );
}
