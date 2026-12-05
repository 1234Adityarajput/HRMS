"use client";

import * as React from "react";
import { Download, Eye, FileText } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { DataTable, type DataTableColumn } from "@/components/shared/DataTable";
import { ErrorState } from "@/components/shared/ErrorState";
import { LoadingState } from "@/components/shared/LoadingState";
import { formatInr, formatMonthKey } from "@/components/payroll/payroll-formatters";
import { PageHeader } from "@/layouts/PageHeader";
import {
  downloadPayslipPdf,
  fetchPayslipDetail,
  fetchPayslips,
} from "@/services/hrms.service";
import type { PayslipItem } from "@/types/hrms";

export function PayslipsWorkspace() {
  const [payslips, setPayslips] = React.useState<PayslipItem[]>([]);
  const [selected, setSelected] = React.useState<PayslipItem | null>(null);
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
        const res = await fetchPayslips();
        if (cancelled) return;
        if (!res.success) {
          setError(res.error.message);
          return;
        }
        setError(null);
        setPayslips(res.data ?? []);
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Failed to load payslips"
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

  async function openPayslip(id: string) {
    const res = await fetchPayslipDetail(id);
    if (!res.success) {
      toast.error(res.error.message);
      return;
    }
    setSelected(res.data);
  }

  async function handleDownload(p: PayslipItem) {
    try {
      await downloadPayslipPdf(p.id, p.payslipNumber);
      toast.success(`Downloaded ${p.payslipNumber}.pdf`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "PDF download failed");
    }
  }

  if (isLoading) return <LoadingState variant="page" />;
  if (error) return <ErrorState description={error} onRetry={triggerReload} />;

  const columns: DataTableColumn<PayslipItem>[] = [
    {
      key: "number",
      header: "Payslip #",
      cell: (row) => (
        <div className="flex items-center gap-2">
          <FileText className="h-4 w-4 text-primary" />
          <div>
            <p className="font-medium">{row.payslipNumber}</p>
            <p className="text-xs text-muted-foreground">FY {row.financialYear}</p>
          </div>
        </div>
      ),
    },
    {
      key: "emp",
      header: "Employee",
      cell: (row) =>
        row.employee
          ? `${row.employee.firstName} ${row.employee.lastName} (${row.employee.employeeCode})`
          : row.snapshotJson?.employee?.name ?? "—",
    },
    {
      key: "month",
      header: "Pay Month",
      cell: (row) => formatMonthKey(row.monthKey),
    },
    {
      key: "gross",
      header: "Gross",
      cell: (row) => formatInr(row.snapshotJson?.totals?.grossSalary ?? 0),
    },
    {
      key: "deductions",
      header: "Deductions",
      cell: (row) => formatInr(row.snapshotJson?.totals?.totalDeductions ?? 0),
    },
    {
      key: "net",
      header: "Net Pay",
      cell: (row) => (
        <span className="font-semibold text-emerald-600 dark:text-emerald-400">
          {formatInr(row.snapshotJson?.totals?.netSalary ?? 0)}
        </span>
      ),
    },
    {
      key: "actions",
      header: "",
      className: "text-right",
      cell: (row) => (
        <div className="flex justify-end gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={() => void openPayslip(row.id)}
          >
            <Eye className="mr-1.5 h-3.5 w-3.5" />
            View
          </Button>
          <Button size="sm" onClick={() => void handleDownload(row)}>
            <Download className="mr-1.5 h-3.5 w-3.5" />
            PDF
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Monthly Payslips"
        description="View itemized salary statements, statutory deductions, attendance summaries, and download signed PDF payslips."
      />

      <DataTable
        columns={columns}
        data={payslips}
        keyExtractor={(p) => p.id}
        emptyTitle="No payslips available"
        emptyDescription="Payslips are generated automatically upon payroll finalization."
      />

      <Dialog
        open={Boolean(selected)}
        onOpenChange={(o) => !o && setSelected(null)}
      >
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              {selected?.snapshotJson?.company?.name || "Official Payslip"} —{" "}
              {selected ? formatMonthKey(selected.monthKey) : ""}
            </DialogTitle>
            <DialogDescription>
              {selected?.payslipNumber} · {selected?.snapshotJson?.employee?.name} (
              {selected?.snapshotJson?.employee?.employeeCode})
            </DialogDescription>
          </DialogHeader>
          {selected ? (
            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-3 gap-3 rounded-lg bg-muted/40 p-3">
                <div>
                  <span className="text-muted-foreground">Department</span>
                  <p className="font-medium">
                    {selected.snapshotJson?.employee?.department || "—"}
                  </p>
                </div>
                <div>
                  <span className="text-muted-foreground">Payable Days</span>
                  <p className="font-medium">
                    {selected.snapshotJson?.attendance?.payableDays ?? 0} /{" "}
                    {selected.snapshotJson?.attendance?.calendarDays ?? 30}
                  </p>
                </div>
                <div>
                  <span className="text-muted-foreground">Bank Account</span>
                  <p className="font-medium">
                    {selected.snapshotJson?.employee?.bankName || "—"}{" "}
                    {selected.snapshotJson?.employee?.bankAccountMasked || ""}
                  </p>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-lg border p-3">
                  <p className="mb-2 font-semibold text-emerald-700">Earnings</p>
                  <div className="space-y-1">
                    {(selected.snapshotJson?.earnings ?? []).map((e, i) => (
                      <div key={`${e.code}-${i}`} className="flex justify-between">
                        <span>{e.name}</span>
                        <span className="font-medium">{formatInr(e.amount)}</span>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="rounded-lg border p-3">
                  <p className="mb-2 font-semibold text-rose-700">Deductions</p>
                  <div className="space-y-1">
                    {(selected.snapshotJson?.deductions ?? []).map((d, i) => (
                      <div key={`${d.code}-${i}`} className="flex justify-between">
                        <span>{d.name}</span>
                        <span className="font-medium">{formatInr(d.amount)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="rounded-lg border bg-emerald-50/70 p-3 dark:bg-emerald-500/10">
                <div className="flex items-center justify-between text-sm font-bold text-emerald-800 dark:text-emerald-300">
                  <span>Net Payable Salary</span>
                  <span>
                    {formatInr(selected.snapshotJson?.totals?.netSalary ?? 0)}
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-emerald-700 dark:text-emerald-400">
                  In Words:{" "}
                  {selected.snapshotJson?.totals?.netSalaryInWords ?? ""}
                </p>
              </div>

              <div className="flex justify-end">
                <Button onClick={() => void handleDownload(selected)}>
                  <Download className="mr-2 h-4 w-4" />
                  Download PDF Payslip
                </Button>
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
