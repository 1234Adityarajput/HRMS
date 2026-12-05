"use client";

import * as React from "react";
import { Download, FileSpreadsheet, FileText } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ErrorState } from "@/components/shared/ErrorState";
import { LoadingState } from "@/components/shared/LoadingState";
import { PageHeader } from "@/layouts/PageHeader";
import {
  downloadOrgReport,
  fetchBranches,
  fetchDepartments,
  fetchOrgReport,
} from "@/services/hrms.service";
import type {
  BranchItem,
  DepartmentSummary,
  PayrollReportData,
} from "@/types/hrms";

const ORG_REPORTS = [
  { value: "branch_distribution", label: "1. Branch Distribution Report" },
  { value: "department_distribution", label: "2. Department Distribution & Budget Report" },
  { value: "team_distribution", label: "3. Team Roster & Leader Report" },
  { value: "transfer_history", label: "4. Employee Organizational Transfer History" },
  { value: "reporting_hierarchy", label: "5. Reporting Hierarchy Matrix" },
];

export function OrgReportsWorkspace() {
  const [reportType, setReportType] = React.useState("department_distribution");
  const [branchId, setBranchId] = React.useState("ALL");
  const [departmentId, setDepartmentId] = React.useState("ALL");
  const [branches, setBranches] = React.useState<BranchItem[]>([]);
  const [departments, setDepartments] = React.useState<DepartmentSummary[]>([]);
  const [report, setReport] = React.useState<PayrollReportData | null>(null);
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
        const [repRes, brRes, dpRes] = await Promise.all([
          fetchOrgReport({
            reportType,
            branchId: branchId === "ALL" ? undefined : branchId,
            departmentId: departmentId === "ALL" ? undefined : departmentId,
          }),
          fetchBranches(),
          fetchDepartments({ pageSize: 100 }),
        ]);
        if (cancelled) return;
        if (!repRes.success) {
          setError(repRes.error.message);
          return;
        }
        setError(null);
        setReport(repRes.data);
        if (brRes.success) setBranches(brRes.data);
        if (dpRes.success) setDepartments(dpRes.data);
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Failed to load org report"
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
  }, [reloadKey, reportType, branchId, departmentId]);

  async function handleExport(format: "xlsx" | "pdf" | "csv") {
    try {
      await downloadOrgReport({
        reportType,
        branchId: branchId === "ALL" ? undefined : branchId,
        departmentId: departmentId === "ALL" ? undefined : departmentId,
        format,
      });
      toast.success(`Exported ${reportType}.${format}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Export failed");
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Organization & Workforce Distribution Reports"
        description="Analyze headcount per branch, department budgets, team rosters, reporting hierarchy, and transfer history."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => void handleExport("csv")}>
              <Download className="mr-2 h-4 w-4" />
              CSV
            </Button>
            <Button variant="outline" onClick={() => void handleExport("pdf")}>
              <FileText className="mr-2 h-4 w-4" />
              PDF
            </Button>
            <Button onClick={() => void handleExport("xlsx")}>
              <FileSpreadsheet className="mr-2 h-4 w-4" />
              Excel (.xlsx)
            </Button>
          </div>
        }
      />

      <div className="flex flex-wrap items-center gap-3 rounded-xl border bg-card p-4">
        <div className="w-80">
          <Select
            value={reportType}
            onValueChange={(v) => {
              setIsLoading(true);
              setReportType(v);
            }}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {ORG_REPORTS.map((r) => (
                <SelectItem key={r.value} value={r.value}>
                  {r.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="w-48">
          <Select
            value={branchId}
            onValueChange={(v) => {
              setIsLoading(true);
              setBranchId(v);
            }}
          >
            <SelectTrigger>
              <SelectValue placeholder="All Branches" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Branches</SelectItem>
              {branches.map((b) => (
                <SelectItem key={b.id} value={b.id}>
                  {b.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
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
      </div>

      {isLoading ? (
        <LoadingState variant="table" rows={6} />
      ) : error ? (
        <ErrorState description={error} onRetry={triggerReload} />
      ) : report ? (
        <div className="overflow-hidden rounded-xl border border-border bg-card shadow-[var(--shadow-enterprise-sm)]">
          <Table>
            <TableHeader>
              <TableRow>
                {report.columns.map((c) => (
                  <TableHead key={c.key}>{c.header}</TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {report.rows.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={Math.max(1, report.columns.length)}
                    className="py-10 text-center text-sm text-muted-foreground"
                  >
                    No records matched the selected filters.
                  </TableCell>
                </TableRow>
              ) : (
                report.rows.map((row, idx) => (
                  <TableRow key={idx}>
                    {report.columns.map((col) => (
                      <TableCell key={col.key} className="text-xs">
                        {String(row[col.key] ?? "—")}
                      </TableCell>
                    ))}
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      ) : null}
    </div>
  );
}
