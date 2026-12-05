"use client";

import * as React from "react";
import {
  AlertTriangle,
  Calculator,
  CheckCircle2,
  Eye,
  Lock,
  Plus,
  Send,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DataTable, type DataTableColumn } from "@/components/shared/DataTable";
import { ErrorState } from "@/components/shared/ErrorState";
import { FormDialog } from "@/components/shared/FormDialog";
import { LoadingState } from "@/components/shared/LoadingState";
import {
  formatInr,
  formatMonthKey,
  getCurrentMonthKey,
  getPayrollBadgeVariant,
  getStatusBadgeLabel,
} from "@/components/payroll/payroll-formatters";
import { PageHeader } from "@/layouts/PageHeader";
import {
  approvePayrollRun,
  calculatePayrollRun,
  createPayrollPeriod,
  fetchEmployeePayrollDetail,
  fetchPayrollPeriods,
  fetchPayrollRunDetail,
  fetchPayrollRuns,
  finalizePayrollRun,
  rejectPayrollRun,
  submitPayrollRun,
} from "@/services/hrms.service";
import type {
  EmployeePayrollItem,
  PayrollPeriodItem,
  PayrollRunItem,
} from "@/types/hrms";

export function PayrollProcessingWorkspace() {
  const [periods, setPeriods] = React.useState<PayrollPeriodItem[]>([]);
  const [runs, setRuns] = React.useState<PayrollRunItem[]>([]);
  const [selectedRun, setSelectedRun] = React.useState<PayrollRunItem | null>(
    null
  );
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [reloadKey, setReloadKey] = React.useState(0);

  const [periodModalOpen, setPeriodModalOpen] = React.useState(false);
  const [monthInput, setMonthInput] = React.useState(getCurrentMonthKey());
  const [workingDaysInput, setWorkingDaysInput] = React.useState("22");
  const [isBusy, setIsBusy] = React.useState(false);

  const [detailEmp, setDetailEmp] = React.useState<EmployeePayrollItem | null>(
    null
  );

  const triggerReload = React.useCallback(() => {
    setIsLoading(true);
    setReloadKey((k) => k + 1);
  }, []);

  const loadRunDetails = React.useCallback(async (runId: string) => {
    const res = await fetchPayrollRunDetail(runId);
    if (res.success && res.data) {
      setSelectedRun(res.data);
    }
  }, []);

  React.useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const [perRes, runRes] = await Promise.all([
          fetchPayrollPeriods(),
          fetchPayrollRuns(),
        ]);
        if (cancelled) return;
        if (!perRes.success) {
          setError(perRes.error.message);
          return;
        }
        setError(null);
        setPeriods(perRes.data ?? []);
        const runList = runRes.success && runRes.data ? runRes.data : [];
        setRuns(runList);
        if (runList[0]) {
          const detRes = await fetchPayrollRunDetail(runList[0].id);
          if (!cancelled && detRes.success && detRes.data) {
            setSelectedRun(detRes.data);
          }
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Failed to load payroll runs"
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

  async function handleCreatePeriod(e: React.FormEvent) {
    e.preventDefault();
    const [yr, mo] = monthInput.split("-").map(Number);
    if (!yr || !mo) return;
    setIsBusy(true);
    try {
      const res = await createPayrollPeriod({
        year: yr,
        month: mo,
        standardWorkingDays: Number(workingDaysInput || 22),
      });
      if (!res.success) {
        toast.error(res.error.message);
        return;
      }
      toast.success(`Payroll period ${monthInput} created`);
      setPeriodModalOpen(false);
      triggerReload();
    } finally {
      setIsBusy(false);
    }
  }

  async function handleCalculate(periodId: string) {
    setIsBusy(true);
    try {
      const res = await calculatePayrollRun({
        payrollPeriodId: periodId,
        isSupplementary: false,
      });
      if (!res.success) {
        toast.error(res.error.message);
        return;
      }
      toast.success("Payroll calculation complete");
      setSelectedRun(res.data);
      const runsRes = await fetchPayrollRuns();
      if (runsRes.success && runsRes.data) setRuns(runsRes.data);
    } finally {
      setIsBusy(false);
    }
  }

  async function handleWorkflowAction(
    action: "submit" | "approve" | "reject" | "finalize"
  ) {
    if (!selectedRun) return;
    setIsBusy(true);
    try {
      const fn =
        action === "submit"
          ? submitPayrollRun
          : action === "approve"
            ? approvePayrollRun
            : action === "reject"
              ? rejectPayrollRun
              : finalizePayrollRun;
      const res = await fn(selectedRun.id);
      if (!res.success) {
        toast.error(res.error.message);
        return;
      }
      toast.success(
        action === "finalize"
          ? "Payroll finalized, payslips generated & payments queued"
          : `Payroll ${action} completed`
      );
      await loadRunDetails(selectedRun.id);
      const runsRes = await fetchPayrollRuns();
      if (runsRes.success && runsRes.data) setRuns(runsRes.data);
    } finally {
      setIsBusy(false);
    }
  }

  async function openEmployeeBreakdown(id: string) {
    const res = await fetchEmployeePayrollDetail(id);
    if (!res.success) {
      toast.error(res.error.message);
      return;
    }
    setDetailEmp(res.data);
  }

  if (isLoading) return <LoadingState variant="page" />;
  if (error) return <ErrorState description={error} onRetry={triggerReload} />;

  const empColumns: DataTableColumn<EmployeePayrollItem>[] = [
    {
      key: "emp",
      header: "Employee",
      cell: (row) => (
        <div>
          <p className="font-medium">
            {row.employee.firstName} {row.employee.lastName}
          </p>
          <p className="text-xs text-muted-foreground">
            {row.employee.employeeCode} · {row.employee.department?.name ?? "—"}
          </p>
        </div>
      ),
    },
    {
      key: "days",
      header: "Payable / LOP",
      cell: (row) => (
        <span className="text-xs">
          {Number(row.payableDays)}d / {Number(row.unpaidLeaveDays) + Number(row.absentDays)}d LOP
        </span>
      ),
    },
    {
      key: "gross",
      header: "Gross",
      cell: (row) => formatInr(row.grossSalary),
    },
    {
      key: "deductions",
      header: "Deductions",
      cell: (row) => formatInr(row.totalDeductions),
    },
    {
      key: "net",
      header: "Net Pay",
      cell: (row) => (
        <span className="font-semibold text-emerald-600 dark:text-emerald-400">
          {formatInr(row.netSalary)}
        </span>
      ),
    },
    {
      key: "validation",
      header: "Checks",
      cell: (row) =>
        row.hasErrors ? (
          <Badge variant="destructive">
            {row.errorMessages.length} Error(s)
          </Badge>
        ) : row.warningMessages.length > 0 ? (
          <Badge variant="warning">
            {row.warningMessages.length} Warning
          </Badge>
        ) : (
          <Badge variant="success">Ready</Badge>
        ),
    },
    {
      key: "actions",
      header: "",
      className: "text-right",
      cell: (row) => (
        <Button
          size="sm"
          variant="ghost"
          onClick={() => void openEmployeeBreakdown(row.id)}
        >
          <Eye className="mr-1 h-3.5 w-3.5" />
          Details
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Monthly Payroll Processing"
        description="Calculate salaries from Attendance, Overtime, Paid/Unpaid Leaves, Bonuses, Advances, Loans & DB Statutory rules."
        actions={
          <Button onClick={() => setPeriodModalOpen(true)}>
            <Plus className="mr-2 h-4 w-4" />
            Create Pay Period
          </Button>
        }
      />

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {periods.map((p) => (
          <Card key={p.id}>
            <CardContent className="flex items-center justify-between p-4">
              <div>
                <p className="font-semibold">{formatMonthKey(p.monthKey)}</p>
                <p className="text-xs text-muted-foreground">
                  {p.totalCalendarDays} cal days · {p.standardWorkingDays} working days
                </p>
              </div>
              {p.isLocked ? (
                <Badge variant="success">
                  <Lock className="mr-1 h-3 w-3" /> Locked
                </Badge>
              ) : (
                <Button
                  size="sm"
                  disabled={isBusy}
                  onClick={() => void handleCalculate(p.id)}
                >
                  <Calculator className="mr-1.5 h-3.5 w-3.5" />
                  Run Calculation
                </Button>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      {runs.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {runs.map((r) => (
            <Button
              key={r.id}
              size="sm"
              variant={selectedRun?.id === r.id ? "default" : "outline"}
              onClick={() => void loadRunDetails(r.id)}
            >
              {formatMonthKey(r.monthKey)} (#{r.runNumber}) ·{" "}
              {getStatusBadgeLabel(r.status)}
            </Button>
          ))}
        </div>
      ) : null}

      {selectedRun ? (
        <Card>
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex items-center gap-2">
                <CardTitle className="text-base">
                  {formatMonthKey(selectedRun.monthKey)} Payroll Preview (Run #
                  {selectedRun.runNumber})
                </CardTitle>
                <Badge variant={getPayrollBadgeVariant(selectedRun.status)}>
                  {getStatusBadgeLabel(selectedRun.status)}
                </Badge>
                {selectedRun.errorCount > 0 ? (
                  <Badge variant="destructive">
                    <AlertTriangle className="mr-1 h-3 w-3" />
                    {selectedRun.errorCount} Employee Error(s)
                  </Badge>
                ) : null}
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                Gross: {formatInr(selectedRun.totalGross)} · Deductions:{" "}
                {formatInr(selectedRun.totalDeductions)} · Net:{" "}
                {formatInr(selectedRun.totalNet)}
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              {["DRAFT", "CALCULATED", "REJECTED"].includes(
                selectedRun.status
              ) ? (
                <Button
                  size="sm"
                  disabled={isBusy}
                  onClick={() => void handleWorkflowAction("submit")}
                >
                  <Send className="mr-1.5 h-3.5 w-3.5" />
                  Submit for Approval
                </Button>
              ) : null}
              {selectedRun.status === "PENDING_APPROVAL" ? (
                <>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={isBusy}
                    onClick={() => void handleWorkflowAction("reject")}
                  >
                    <XCircle className="mr-1.5 h-3.5 w-3.5" />
                    Reject
                  </Button>
                  <Button
                    size="sm"
                    disabled={isBusy}
                    onClick={() => void handleWorkflowAction("approve")}
                  >
                    <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" />
                    Approve Run
                  </Button>
                </>
              ) : null}
              {selectedRun.status === "APPROVED" ? (
                <Button
                  size="sm"
                  disabled={isBusy || selectedRun.errorCount > 0}
                  onClick={() => void handleWorkflowAction("finalize")}
                >
                  <Lock className="mr-1.5 h-3.5 w-3.5" />
                  Finalize & Generate Payslips
                </Button>
              ) : null}
            </div>
          </CardHeader>
          <CardContent>
            <DataTable
              columns={empColumns}
              data={selectedRun.employeePayrolls ?? []}
              keyExtractor={(ep) => ep.id}
              emptyTitle="No employees in this payroll run"
              emptyDescription="Ensure active employees have salary structures assigned."
            />
          </CardContent>
        </Card>
      ) : null}

      <FormDialog
        open={periodModalOpen}
        onOpenChange={setPeriodModalOpen}
        title="Create Payroll Period"
        onSubmit={handleCreatePeriod}
        isSubmitting={isBusy}
      >
        <div className="space-y-1.5">
          <Label>Pay Month</Label>
          <Input
            type="month"
            required
            value={monthInput}
            onChange={(e) => setMonthInput(e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label>Standard Working Days</Label>
          <Input
            type="number"
            min="15"
            max="31"
            required
            value={workingDaysInput}
            onChange={(e) => setWorkingDaysInput(e.target.value)}
          />
        </div>
      </FormDialog>

      <Dialog
        open={Boolean(detailEmp)}
        onOpenChange={(o) => !o && setDetailEmp(null)}
      >
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              Payroll Breakdown — {detailEmp?.employee.firstName}{" "}
              {detailEmp?.employee.lastName}
            </DialogTitle>
            <DialogDescription>
              Payable: {Number(detailEmp?.payableDays ?? 0)} days · Present:{" "}
              {Number(detailEmp?.presentDays ?? 0)}d · Paid Leave:{" "}
              {Number(detailEmp?.paidLeaveDays ?? 0)}d · Unpaid/LOP:{" "}
              {Number(detailEmp?.unpaidLeaveDays ?? 0)}d
            </DialogDescription>
          </DialogHeader>
          {detailEmp ? (
            <div className="space-y-4 text-xs">
              {detailEmp.errorMessages.length > 0 ? (
                <div className="rounded-md border border-rose-200 bg-rose-50 p-3 text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
                  <p className="font-semibold">Blocking Errors:</p>
                  <ul className="list-disc pl-4">
                    {detailEmp.errorMessages.map((errMsg) => (
                      <li key={errMsg}>{errMsg}</li>
                    ))}
                  </ul>
                </div>
              ) : null}
              {detailEmp.warningMessages.length > 0 ? (
                <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">
                  <p className="font-semibold">Warnings:</p>
                  <ul className="list-disc pl-4">
                    {detailEmp.warningMessages.map((w) => (
                      <li key={w}>{w}</li>
                    ))}
                  </ul>
                </div>
              ) : null}

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-lg border p-3">
                  <p className="mb-2 font-semibold text-emerald-700 dark:text-emerald-400">
                    Earnings ({formatInr(detailEmp.grossSalary)})
                  </p>
                  <div className="space-y-1">
                    {(detailEmp.earnings ?? []).map((e) => (
                      <div key={e.id} className="flex justify-between">
                        <span>{e.componentName}</span>
                        <span className="font-medium">{formatInr(e.amount)}</span>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="rounded-lg border p-3">
                  <p className="mb-2 font-semibold text-rose-700 dark:text-rose-400">
                    Deductions ({formatInr(detailEmp.totalDeductions)})
                  </p>
                  <div className="space-y-1">
                    {(detailEmp.deductions ?? []).length === 0 ? (
                      <p className="text-muted-foreground">No deductions</p>
                    ) : (
                      (detailEmp.deductions ?? []).map((d) => (
                        <div key={d.id} className="flex justify-between">
                          <span>{d.componentName}</span>
                          <span className="font-medium">
                            {formatInr(d.amount)}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
              <div className="flex items-center justify-between rounded-lg bg-muted p-3 text-sm font-bold">
                <span>Net Payable Salary</span>
                <span>{formatInr(detailEmp.netSalary)}</span>
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
