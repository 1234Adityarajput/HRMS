"use client";

import * as React from "react";
import { Download, FileSpreadsheet, FileText } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
import { getCurrentMonthKey } from "@/components/payroll/payroll-formatters";
import { PageHeader } from "@/layouts/PageHeader";
import {
  downloadPayrollReport,
  fetchDepartments,
  fetchPayrollReport,
} from "@/services/hrms.service";
import type { DepartmentSummary, PayrollReportData } from "@/types/hrms";

const REPORT_TYPES = [
  { value: "monthly", label: "1. Monthly Payroll Summary" },
  { value: "annual", label: "2. Annual Payroll Register" },
  { value: "employee_salary", label: "3. Employee Salary Register" },
  { value: "department", label: "4. Department Salary Report" },
  { value: "earnings", label: "5. Earnings Breakdown Report" },
  { value: "deductions", label: "6. Deductions Breakdown Report" },
  { value: "net_salary", label: "7. Net Salary Payable Report" },
  { value: "pf", label: "8. PF Contribution Report" },
  { value: "esi", label: "9. ESI Contribution Report" },
  { value: "professional_tax", label: "10. Professional Tax Report" },
  { value: "tds", label: "11. TDS Deduction Report" },
  { value: "overtime", label: "12. Overtime Payout Report" },
  { value: "loan_advance", label: "13. Loan & Advance Recovery Report" },
  { value: "payment", label: "14. Bank Payment Disbursement Report" },
];

export function PayrollReportsWorkspace() {
  const [reportType, setReportType] = React.useState("monthly");
  const [monthKey, setMonthKey] = React.useState(getCurrentMonthKey());
  const [departmentId, setDepartmentId] = React.useState("ALL");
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
        const [repRes, deptRes] = await Promise.all([
          fetchPayrollReport({
            reportType,
            monthKey,
            departmentId: departmentId === "ALL" ? undefined : departmentId,
          }),
          fetchDepartments({ page: 1, pageSize: 100 }),
        ]);
        if (cancelled) return;
        if (!repRes.success) {
          setError(repRes.error.message);
          return;
        }
        setError(null);
        setReport(repRes.data ?? null);
        if (deptRes.success && deptRes.data) setDepartments(deptRes.data);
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
  }, [reloadKey, reportType, monthKey, departmentId]);

  async function handleDownload(format: "xlsx" | "pdf" | "csv") {
    try {
      await downloadPayrollReport({
        reportType,
        monthKey,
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
        title="Payroll & Statutory Reports"
        description="Generate and export all 14 Indian payroll, statutory compliance, overtime, loan/advance recovery, and disbursement reports."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => void handleDownload("csv")}>
              <Download className="mr-2 h-4 w-4" />
              CSV
            </Button>
            <Button variant="outline" onClick={() => void handleDownload("pdf")}>
              <FileText className="mr-2 h-4 w-4" />
              PDF
            </Button>
            <Button onClick={() => void handleDownload("xlsx")}>
              <FileSpreadsheet className="mr-2 h-4 w-4" />
              Excel (.xlsx)
            </Button>
          </div>
        }
      />

      <div className="flex flex-wrap items-center gap-3 rounded-xl border bg-card p-4">
        <div className="w-72">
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
              {REPORT_TYPES.map((r) => (
                <SelectItem key={r.value} value={r.value}>
                  {r.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="w-44">
          <Input
            type="month"
            value={monthKey}
            onChange={(e) => {
              setIsLoading(true);
              setMonthKey(e.target.value);
            }}
          />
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
                {report.columns.map((col) => (
                  <TableHead key={col.key}>{col.header}</TableHead>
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
                    No rows available for the selected filters.
                  </TableCell>
                </TableRow>
              ) : (
                report.rows.map((row, rIdx) => (
                  <TableRow key={rIdx}>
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
