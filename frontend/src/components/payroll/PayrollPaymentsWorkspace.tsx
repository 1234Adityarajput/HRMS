"use client";

import * as React from "react";
import { CheckCircle2, Download, FileSpreadsheet } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { DataTable, type DataTableColumn } from "@/components/shared/DataTable";
import { ErrorState } from "@/components/shared/ErrorState";
import { FormDialog } from "@/components/shared/FormDialog";
import { LoadingState } from "@/components/shared/LoadingState";
import {
  formatInr,
  formatMonthKey,
  getPayrollBadgeVariant,
  getStatusBadgeLabel,
} from "@/components/payroll/payroll-formatters";
import { PageHeader } from "@/layouts/PageHeader";
import {
  downloadBankTransferSheet,
  fetchPayrollPayments,
  fetchPayrollRuns,
  updatePayrollPaymentStatus,
} from "@/services/hrms.service";
import type {
  PaymentStatus,
  PayrollPaymentItem,
  PayrollRunItem,
} from "@/types/hrms";

export function PayrollPaymentsWorkspace() {
  const [payments, setPayments] = React.useState<PayrollPaymentItem[]>([]);
  const [runs, setRuns] = React.useState<PayrollRunItem[]>([]);
  const [selectedRunId, setSelectedRunId] = React.useState("ALL");
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [reloadKey, setReloadKey] = React.useState(0);

  const [editItem, setEditItem] = React.useState<PayrollPaymentItem | null>(
    null
  );
  const [payStatus, setPayStatus] = React.useState<PaymentStatus>("PAID");
  const [txRef, setTxRef] = React.useState("");
  const [remarks, setRemarks] = React.useState("");
  const [isSaving, setIsSaving] = React.useState(false);

  const triggerReload = React.useCallback(() => {
    setIsLoading(true);
    setReloadKey((k) => k + 1);
  }, []);

  React.useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const [payRes, runRes] = await Promise.all([
          fetchPayrollPayments(
            selectedRunId === "ALL" ? undefined : selectedRunId
          ),
          fetchPayrollRuns(),
        ]);
        if (cancelled) return;
        if (!payRes.success) {
          setError(payRes.error.message);
          return;
        }
        setError(null);
        setPayments(payRes.data ?? []);
        if (runRes.success && runRes.data) {
          setRuns(
            runRes.data.filter((r) =>
              ["FINALIZED", "PAID"].includes(r.status)
            )
          );
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Failed to load payments"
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
  }, [reloadKey, selectedRunId]);

  async function handleExport(format: "csv" | "xlsx") {
    const targetRun =
      selectedRunId !== "ALL"
        ? selectedRunId
        : runs[0]?.id ?? payments[0]?.payrollRunId;
    if (!targetRun) {
      toast.error("Select or finalize a payroll run before exporting");
      return;
    }
    try {
      await downloadBankTransferSheet(targetRun, format);
      toast.success(`Bank transfer sheet (.${format}) downloaded`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Export failed");
    }
  }

  async function handleUpdatePayment(e: React.FormEvent) {
    e.preventDefault();
    if (!editItem) return;
    setIsSaving(true);
    try {
      const res = await updatePayrollPaymentStatus(editItem.id, {
        status: payStatus,
        referenceNumber: txRef || undefined,
        remarks: remarks || undefined,
      });
      if (!res.success) {
        toast.error(res.error.message);
        return;
      }
      toast.success("Salary payout status updated");
      setEditItem(null);
      triggerReload();
    } finally {
      setIsSaving(false);
    }
  }

  if (isLoading) return <LoadingState variant="page" />;
  if (error) return <ErrorState description={error} onRetry={triggerReload} />;

  const columns: DataTableColumn<PayrollPaymentItem>[] = [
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
      key: "month",
      header: "Month",
      cell: (row) =>
        row.payrollRun ? formatMonthKey(row.payrollRun.monthKey) : "—",
    },
    {
      key: "bank",
      header: "Bank & Account",
      cell: (row) => {
        const acct = row.employee.payrollProfile?.bankAccountNumber;
        const masked = acct ? `••••${acct.slice(-4)}` : "—";
        return (
          <div className="text-xs">
            <p className="font-medium">
              {row.employee.payrollProfile?.bankName || "Missing Bank"}
            </p>
            <p className="text-muted-foreground">
              {masked} · {row.employee.payrollProfile?.bankIfscCode || "—"}
            </p>
          </div>
        );
      },
    },
    {
      key: "amount",
      header: "Net Transfer",
      cell: (row) => <span className="font-semibold">{formatInr(row.amount)}</span>,
    },
    {
      key: "status",
      header: "Status",
      cell: (row) => (
        <div>
          <Badge variant={getPayrollBadgeVariant(row.status)}>
            {getStatusBadgeLabel(row.status)}
          </Badge>
          {row.referenceNumber ? (
            <p className="mt-1 text-[11px] text-muted-foreground">
              UTR: {row.referenceNumber}
            </p>
          ) : null}
        </div>
      ),
    },
    {
      key: "actions",
      header: "",
      className: "text-right",
      cell: (row) => (
        <Button
          size="sm"
          variant="outline"
          onClick={() => {
            setEditItem(row);
            setPayStatus(row.status === "PENDING" ? "PAID" : row.status);
            setTxRef(row.referenceNumber ?? "");
            setRemarks(row.remarks ?? "");
          }}
        >
          <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" />
          Update Status
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Salary Disbursements & Bank Transfers"
        description="Track payout status per employee, record UTR bank references, and export NEFT/RTGS transfer sheets."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => void handleExport("csv")}>
              <Download className="mr-2 h-4 w-4" />
              Export Bank CSV
            </Button>
            <Button onClick={() => void handleExport("xlsx")}>
              <FileSpreadsheet className="mr-2 h-4 w-4" />
              Export Bank Excel
            </Button>
          </div>
        }
      />

      <div className="w-64">
        <Select
          value={selectedRunId}
          onValueChange={(v) => {
            setIsLoading(true);
            setSelectedRunId(v);
          }}
        >
          <SelectTrigger>
            <SelectValue placeholder="Filter by Payroll Run" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All Finalized Runs</SelectItem>
            {runs.map((r) => (
              <SelectItem key={r.id} value={r.id}>
                {formatMonthKey(r.monthKey)} (Run #{r.runNumber})
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <DataTable
        columns={columns}
        data={payments}
        keyExtractor={(p) => p.id}
        emptyTitle="No salary payments queued yet"
        emptyDescription="Finalize a payroll run first to populate bank payout entries."
      />

      <FormDialog
        open={Boolean(editItem)}
        onOpenChange={(o) => !o && setEditItem(null)}
        title="Update Salary Transfer Status"
        description={
          editItem
            ? `${editItem.employee.firstName} ${editItem.employee.lastName} · ${formatInr(editItem.amount)}`
            : undefined
        }
        onSubmit={handleUpdatePayment}
        isSubmitting={isSaving}
      >
        <div className="space-y-1.5">
          <Label>Payment Status</Label>
          <Select
            value={payStatus}
            onValueChange={(v) => setPayStatus(v as PaymentStatus)}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="PENDING">Pending</SelectItem>
              <SelectItem value="PROCESSING">Processing</SelectItem>
              <SelectItem value="PAID">Paid</SelectItem>
              <SelectItem value="FAILED">Failed</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label>Bank UTR / Transaction Reference</Label>
          <Input
            value={txRef}
            onChange={(e) => setTxRef(e.target.value)}
            placeholder="HDFCR520260401001"
          />
        </div>
        <div className="space-y-1.5">
          <Label>Remarks</Label>
          <Input
            value={remarks}
            onChange={(e) => setRemarks(e.target.value)}
            placeholder="Batch NEFT settlement"
          />
        </div>
      </FormDialog>
    </div>
  );
}
