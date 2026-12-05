"use client";

import * as React from "react";
import { Lock, History } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DataTable, type DataTableColumn } from "@/components/shared/DataTable";
import { ErrorState } from "@/components/shared/ErrorState";
import { LoadingState } from "@/components/shared/LoadingState";
import {
  formatInr,
  formatMonthKey,
  getPayrollBadgeVariant,
  getStatusBadgeLabel,
} from "@/components/payroll/payroll-formatters";
import { PageHeader } from "@/layouts/PageHeader";
import {
  fetchPayrollRunDetail,
  fetchPayrollRuns,
} from "@/services/hrms.service";
import type { PayrollRunItem } from "@/types/hrms";

export function PayrollHistoryWorkspace() {
  const [runs, setRuns] = React.useState<PayrollRunItem[]>([]);
  const [selected, setSelected] = React.useState<PayrollRunItem | null>(null);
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
        const res = await fetchPayrollRuns();
        if (cancelled) return;
        if (!res.success) {
          setError(res.error.message);
          return;
        }
        setError(null);
        setRuns(res.data ?? []);
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Failed to load payroll history"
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

  async function inspectRun(runId: string) {
    const res = await fetchPayrollRunDetail(runId);
    if (res.success && res.data) setSelected(res.data);
  }

  if (isLoading) return <LoadingState variant="page" />;
  if (error) return <ErrorState description={error} onRetry={triggerReload} />;

  const columns: DataTableColumn<PayrollRunItem>[] = [
    {
      key: "period",
      header: "Month & Run",
      cell: (row) => (
        <div>
          <p className="font-medium">
            {formatMonthKey(row.monthKey)} (Run #{row.runNumber})
          </p>
          <p className="text-xs text-muted-foreground">FY {row.financialYear}</p>
        </div>
      ),
    },
    {
      key: "employees",
      header: "Headcount",
      cell: (row) => row.totalEmployees,
    },
    {
      key: "gross",
      header: "Total Gross",
      cell: (row) => formatInr(row.totalGross),
    },
    {
      key: "ded",
      header: "Total Deductions",
      cell: (row) => formatInr(row.totalDeductions),
    },
    {
      key: "net",
      header: "Total Net",
      cell: (row) => <span className="font-semibold">{formatInr(row.totalNet)}</span>,
    },
    {
      key: "status",
      header: "Status",
      cell: (row) => (
        <Badge variant={getPayrollBadgeVariant(row.status)}>
          {row.status === "FINALIZED" || row.status === "PAID" ? (
            <Lock className="mr-1 h-3 w-3" />
          ) : null}
          {getStatusBadgeLabel(row.status)}
        </Badge>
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
          onClick={() => void inspectRun(row.id)}
        >
          <History className="mr-1.5 h-3.5 w-3.5" />
          Audit Trail
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Payroll History & Approval Trail"
        description="Immutable historical payroll runs, workflow approval decisions, and locked monthly records."
      />

      <DataTable
        columns={columns}
        data={runs}
        keyExtractor={(r) => r.id}
        emptyTitle="No historical payroll runs"
      />

      {selected ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Approval Audit Trail — {formatMonthKey(selected.monthKey)} (Run #
              {selected.runNumber})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            {(selected.approvals ?? []).length === 0 ? (
              <p className="text-muted-foreground">No approval steps recorded yet.</p>
            ) : (
              (selected.approvals ?? []).map((a) => (
                <div
                  key={a.id}
                  className="flex items-center justify-between rounded-md border px-3 py-2"
                >
                  <div>
                    <p className="font-semibold">
                      {a.action} ({a.actorRole})
                    </p>
                    {a.comment ? (
                      <p className="text-muted-foreground">{a.comment}</p>
                    ) : null}
                  </div>
                  <span className="text-muted-foreground">
                    {new Date(a.createdAt).toLocaleString("en-IN")}
                  </span>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
