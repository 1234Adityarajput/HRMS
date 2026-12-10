"use client";
import { isFullAccessRole } from "@/types/auth";

import * as React from "react";
import { BarChart3, Download, FileSpreadsheet, FileText } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DataTable, type DataTableColumn } from "@/components/shared/DataTable";
import { ErrorState } from "@/components/shared/ErrorState";
import { FilterBar } from "@/components/shared/FilterBar";
import { PageHeader } from "@/layouts/PageHeader";
import {
  downloadAttendanceReport,
  fetchAttendanceReport,
  fetchDepartments,
} from "@/services/hrms.service";
import type { AuthenticatedUser } from "@/types/auth";
import type { AttendanceReportData, DepartmentSummary } from "@/types/hrms";

const REPORT_TYPES = [
  { value: "daily", label: "Daily Attendance Report" },
  { value: "monthly", label: "Monthly Attendance Report" },
  { value: "employee", label: "Employee-wise Report" },
  { value: "department", label: "Department-wise Summary" },
  { value: "late", label: "Late Arrivals Report" },
  { value: "early_departure", label: "Early Departures Report" },
  { value: "overtime", label: "Overtime Report" },
  { value: "regularization", label: "Regularization Requests Report" },
];

const SELECT_CLS =
  "h-9 rounded-lg border border-input bg-card px-2.5 text-xs text-foreground outline-none focus-visible:border-ring";

export function AttendanceReportsWorkspace({
  user,
}: {
  user: AuthenticatedUser;
}) {
  const [reportType, setReportType] = React.useState("daily");
  const [month, setMonth] = React.useState(() =>
    new Date().toISOString().slice(0, 7)
  );
  const [departmentId, setDepartmentId] = React.useState("");
  const [departments, setDepartments] = React.useState<DepartmentSummary[]>([]);

  const [reportData, setReportData] =
    React.useState<AttendanceReportData | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  const [exportingFormat, setExportingFormat] = React.useState<
    "xlsx" | "pdf" | null
  >(null);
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
        const [repRes, deptRes] = await Promise.all([
          fetchAttendanceReport({
            reportType,
            month: month || undefined,
            departmentId: departmentId || undefined,
          }),
          fetchDepartments({ pageSize: 50, isActive: true }),
        ]);

        if (cancelled) return;
        if (!repRes.success) {
          setError(repRes.error.message ?? "Failed to load report");
          return;
        }
        setReportData(repRes.data);
        if (deptRes.success && deptRes.data) setDepartments(deptRes.data);
        setError(null);
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Failed to load report"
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
  }, [reportType, month, departmentId, reloadKey]);

  async function handleExport(format: "xlsx" | "pdf") {
    setExportingFormat(format);
    try {
      const result = await downloadAttendanceReport({
        reportType,
        month: month || undefined,
        departmentId: departmentId || undefined,
        format,
      });
      if (!result.ok) {
        toast.error(result.error ?? `Failed to export ${format.toUpperCase()}`);
        return;
      }
      toast.success(`Downloaded ${result.filename}`);
    } finally {
      setExportingFormat(null);
    }
  }

  const columns: DataTableColumn<Record<string, unknown>>[] = React.useMemo(
    () =>
      (reportData?.columns ?? []).map((col) => ({
        key: col.key,
        header: col.header,
        cell: (row: Record<string, unknown>) => {
          const val = row[col.key];
          return val !== null && val !== undefined && val !== ""
            ? String(val)
            : "—";
        },
      })),
    [reportData?.columns]
  );

  const rowsWithKey = React.useMemo(
    () =>
      (reportData?.rows ?? []).map((row, index) => ({
        ...row,
        __rowKey: `${index}-${String(row.employeeCode ?? row.department ?? row.date ?? index)}`,
      })),
    [reportData?.rows]
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Attendance Reports & Exports"
        description={
          isFullAccessRole(user.role)
            ? "Generate company-wide attendance, punctuality, overtime, and regularization reports with Excel & PDF export."
            : "Generate scoped attendance reports for your assigned team with Excel & PDF export."
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={Boolean(exportingFormat) || isLoading}
              onClick={() => void handleExport("xlsx")}
            >
              <FileSpreadsheet className="size-4 text-emerald-600" />
              {exportingFormat === "xlsx"
                ? "Exporting..."
                : "Export Excel (.xlsx)"}
            </Button>
            <Button
              size="sm"
              disabled={Boolean(exportingFormat) || isLoading}
              onClick={() => void handleExport("pdf")}
            >
              <FileText className="size-4" />
              {exportingFormat === "pdf" ? "Generating PDF..." : "Export PDF"}
            </Button>
          </div>
        }
      />

      <FilterBar
        hasActiveFilters={Boolean(departmentId || reportType !== "daily")}
        onReset={() => {
          setIsLoading(true);
          setReportType("daily");
          setDepartmentId("");
        }}
        actions={
          <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Download className="size-3.5" />
            {rowsWithKey.length} row(s)
          </span>
        }
      >
        <div className="flex items-center gap-1.5">
          <BarChart3 className="h-3.5 w-3.5 text-muted-foreground" />
          <select
            value={reportType}
            onChange={(e) => {
              setIsLoading(true);
              setReportType(e.target.value);
            }}
            className={SELECT_CLS}
          >
            {REPORT_TYPES.map((rt) => (
              <option key={rt.value} value={rt.value}>
                {rt.label}
              </option>
            ))}
          </select>
        </div>

        <Input
          type="month"
          value={month}
          onChange={(e) => {
            setIsLoading(true);
            setMonth(e.target.value);
          }}
          className="h-9 w-40 text-xs"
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
      </FilterBar>

      {error ? (
        <ErrorState description={error} onRetry={triggerReload} />
      ) : (
        <DataTable
          columns={columns}
          data={rowsWithKey}
          keyExtractor={(r) => String(r.__rowKey)}
          isLoading={isLoading}
          emptyTitle="No report data for selected filters"
          emptyDescription="Try selecting another month or report category."
        />
      )}
    </div>
  );
}
