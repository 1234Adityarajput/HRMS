"use client";
import { isFullAccessRole } from "@/types/auth";

import * as React from "react";
import { SlidersHorizontal } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DataTable, type DataTableColumn } from "@/components/shared/DataTable";
import { ErrorState } from "@/components/shared/ErrorState";
import { FilterBar } from "@/components/shared/FilterBar";
import { FormDialog } from "@/components/shared/FormDialog";
import { formatDateDisplay } from "@/components/attendance/attendance-formatters";
import {
  formatLeaveDays,
  formatTransactionLabel,
} from "@/components/leaves/leave-formatters";
import { PageHeader } from "@/layouts/PageHeader";
import { manualBalanceAdjustFormSchema } from "@/lib/validators";
import {
  adjustLeaveBalanceManually,
  fetchEmployees,
  fetchLeaveBalanceLedger,
  fetchLeaveBalances,
} from "@/services/hrms.service";
import type { AuthenticatedUser } from "@/types/auth";
import type {
  EmployeeSummary,
  LeaveBalanceItem,
  LeaveBalanceTransactionItem,
} from "@/types/hrms";

const SELECT_CLS =
  "h-9 rounded-lg border border-input bg-card px-2.5 text-xs text-foreground outline-none focus-visible:border-ring";

export function LeaveBalancesWorkspace({
  user,
}: {
  user: AuthenticatedUser;
}) {
  const isAdmin = isFullAccessRole(user.role);
  const canInspectTeam = isFullAccessRole(user.role) || user.role === "MANAGER";

  const [year, setYear] = React.useState(() => new Date().getUTCFullYear());
  const [selectedEmpId, setSelectedEmpId] = React.useState(
    user.employeeId ?? ""
  );
  const [employees, setEmployees] = React.useState<EmployeeSummary[]>([]);
  const [balances, setBalances] = React.useState<LeaveBalanceItem[]>([]);
  const [policyName, setPolicyName] = React.useState<string | null>(null);
  const [ledger, setLedger] = React.useState<LeaveBalanceTransactionItem[]>([]);

  // Manual adjustment dialog (Admin)
  const [adjustOpen, setAdjustOpen] = React.useState(false);
  const [adjustSaving, setAdjustSaving] = React.useState(false);
  const [adjustForm, setAdjustForm] = React.useState({
    employeeId: "",
    leaveTypeId: "",
    year: new Date().getUTCFullYear(),
    transactionType: "MANUAL_ADJUSTMENT",
    daysDelta: 1,
    reason: "",
  });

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
        if (canInspectTeam) {
          const empRes = await fetchEmployees({ pageSize: 100 });
          if (!cancelled && empRes.success) {
            setEmployees(empRes.data);
            if (!selectedEmpId && empRes.data.length > 0) {
              setSelectedEmpId(empRes.data[0]!.id);
              return;
            }
          }
        }

        if (!selectedEmpId) {
          setIsLoading(false);
          return;
        }

        const [balRes, ledRes] = await Promise.all([
          fetchLeaveBalances({ employeeId: selectedEmpId, year }),
          fetchLeaveBalanceLedger({ employeeId: selectedEmpId, year }),
        ]);
        if (cancelled) return;
        if (!balRes.success) {
          setError(balRes.error.message ?? "Failed to load leave balances");
          return;
        }
        setBalances(balRes.data.balances);
        setPolicyName(balRes.data.policy?.name ?? null);
        if (ledRes.success) setLedger(ledRes.data);
        setError(null);
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Failed to load leave balances"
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
  }, [canInspectTeam, selectedEmpId, year, reloadKey]);

  async function handleAdjustSubmit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = manualBalanceAdjustFormSchema.safeParse(adjustForm);
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Invalid adjustment values");
      return;
    }

    setAdjustSaving(true);
    try {
      const res = await adjustLeaveBalanceManually(parsed.data);
      if (!res.success) {
        toast.error(res.error.message ?? "Could not adjust leave balance");
        return;
      }
      toast.success("Leave balance adjusted and recorded in ledger");
      setAdjustOpen(false);
      triggerReload();
    } finally {
      setAdjustSaving(false);
    }
  }

  const balColumns: DataTableColumn<LeaveBalanceItem>[] = [
    {
      key: "leaveType",
      header: "Leave Type",
      cell: (b) => (
        <span className="font-medium">
          {b.leaveType.name} ({b.leaveType.code})
        </span>
      ),
    },
    {
      key: "openingBalance",
      header: "Opening",
      cell: (b) => formatLeaveDays(b.openingBalance),
    },
    {
      key: "annualAllocation",
      header: "Allocated",
      cell: (b) => formatLeaveDays(b.annualAllocation),
    },
    {
      key: "accruedBalance",
      header: "Accrued",
      cell: (b) => formatLeaveDays(b.accruedBalance),
    },
    {
      key: "carryForwardDays",
      header: "Carry Fwd",
      cell: (b) => formatLeaveDays(b.carryForwardDays),
    },
    {
      key: "manualAdjustmentDays",
      header: "Adjustments",
      cell: (b) => formatLeaveDays(b.manualAdjustmentDays),
    },
    {
      key: "usedDays",
      header: "Used",
      cell: (b) => formatLeaveDays(b.usedDays),
    },
    {
      key: "pendingDays",
      header: "Pending",
      cell: (b) => formatLeaveDays(b.pendingDays),
    },
    {
      key: "availableDays",
      header: "Closing / Available",
      cell: (b) => (
        <span className="font-bold text-emerald-600">
          {formatLeaveDays(b.availableDays)}
        </span>
      ),
    },
  ];

  const ledgerCols: DataTableColumn<LeaveBalanceTransactionItem>[] = [
    {
      key: "createdAt",
      header: "Date",
      cell: (t) => formatDateDisplay(t.createdAt),
    },
    {
      key: "leaveType",
      header: "Leave Type",
      cell: (t) => (
        <Badge variant="outline">{t.leaveType?.code ?? "—"}</Badge>
      ),
    },
    {
      key: "transactionType",
      header: "Transaction",
      cell: (t) => (
        <span className="text-xs font-medium">
          {formatTransactionLabel(t.transactionType)}
        </span>
      ),
    },
    {
      key: "days",
      header: "Delta",
      cell: (t) => {
        const val = Number(t.days);
        return (
          <span
            className={`font-semibold ${
              val >= 0 ? "text-emerald-600" : "text-rose-600"
            }`}
          >
            {val > 0 ? `+${formatLeaveDays(val)}` : formatLeaveDays(val)}
          </span>
        );
      },
    },
    {
      key: "balanceAfter",
      header: "Before → After",
      cell: (t) => (
        <span className="text-xs text-muted-foreground">
          {formatLeaveDays(t.balanceBefore)} →{" "}
          <span className="font-medium text-foreground">
            {formatLeaveDays(t.balanceAfter)}
          </span>
        </span>
      ),
    },
    {
      key: "reason",
      header: "Audit Reason",
      cell: (t) => <span className="text-xs">{t.reason}</span>,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Leave Balances & Ledger"
        description={
          policyName
            ? `Active Policy: ${policyName} • Historical immutable balance transactions`
            : "Detailed annual leave ledger with opening, allocations, accruals, deductions, and adjustments."
        }
        actions={
          isAdmin ? (
            <Button
              size="sm"
              onClick={() => {
                setAdjustForm({
                  employeeId: selectedEmpId || employees[0]?.id || "",
                  leaveTypeId: balances[0]?.leaveTypeId ?? "",
                  year,
                  transactionType: "MANUAL_ADJUSTMENT",
                  daysDelta: 1,
                  reason: "",
                });
                setAdjustOpen(true);
              }}
            >
              <SlidersHorizontal className="size-4" />
              Adjust Balance
            </Button>
          ) : null
        }
      />

      <FilterBar>
        {canInspectTeam ? (
          <select
            value={selectedEmpId}
            onChange={(e) => {
              setIsLoading(true);
              setSelectedEmpId(e.target.value);
            }}
            className={SELECT_CLS}
          >
            {employees.map((emp) => (
              <option key={emp.id} value={emp.id}>
                {emp.employeeCode} — {emp.firstName} {emp.lastName}
              </option>
            ))}
          </select>
        ) : null}

        <Input
          type="number"
          min={2020}
          max={2100}
          value={year}
          onChange={(e) => {
            setIsLoading(true);
            setYear(Number(e.target.value));
          }}
          className="h-9 w-28 text-xs"
        />
      </FilterBar>

      {error ? (
        <ErrorState description={error} onRetry={triggerReload} />
      ) : (
        <>
          <DataTable
            columns={balColumns}
            data={balances}
            keyExtractor={(b) => b.id}
            isLoading={isLoading}
            emptyTitle="No leave balances found"
            emptyDescription="Configure leave types or select an employee to view their annual balances."
          />

          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                Balance Transaction Ledger ({year})
              </CardTitle>
              <CardDescription>
                Every allocation, pending reservation, approval deduction, restoration, and manual adjustment
              </CardDescription>
            </CardHeader>
            <CardContent>
              <DataTable
                columns={ledgerCols}
                data={ledger}
                keyExtractor={(t) => t.id}
                isLoading={isLoading}
                emptyTitle="No ledger transactions yet"
                emptyDescription="Transactions appear automatically when balances are initialized, deducted, or adjusted."
              />
            </CardContent>
          </Card>
        </>
      )}

      {isAdmin ? (
        <FormDialog
          open={adjustOpen}
          onOpenChange={setAdjustOpen}
          title="Manual Leave Balance Adjustment"
          description="Every manual adjustment requires a mandatory audit reason and notifies the employee."
          submitLabel="Apply Adjustment"
          isSubmitting={adjustSaving}
          onSubmit={handleAdjustSubmit}
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label>Employee</Label>
              <select
                className="flex h-9 w-full rounded-lg border border-input bg-card px-3 py-1.5 text-sm"
                value={adjustForm.employeeId}
                onChange={(e) =>
                  setAdjustForm((f) => ({ ...f, employeeId: e.target.value }))
                }
                required
              >
                {employees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.employeeCode} — {emp.firstName} {emp.lastName}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label>Leave Type</Label>
              <select
                className="flex h-9 w-full rounded-lg border border-input bg-card px-3 py-1.5 text-sm"
                value={adjustForm.leaveTypeId}
                onChange={(e) =>
                  setAdjustForm((f) => ({ ...f, leaveTypeId: e.target.value }))
                }
                required
              >
                {balances.map((b) => (
                  <option key={b.leaveTypeId} value={b.leaveTypeId}>
                    {b.leaveType.name} ({b.leaveType.code}) — Avail:{" "}
                    {formatLeaveDays(b.availableDays)}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label>Transaction Type</Label>
              <select
                className="flex h-9 w-full rounded-lg border border-input bg-card px-3 py-1.5 text-sm"
                value={adjustForm.transactionType}
                onChange={(e) =>
                  setAdjustForm((f) => ({
                    ...f,
                    transactionType: e.target.value,
                  }))
                }
              >
                <option value="MANUAL_ADJUSTMENT">Manual Adjustment</option>
                <option value="ANNUAL_ALLOCATION">Annual Allocation</option>
                <option value="MONTHLY_ACCRUAL">Monthly Accrual</option>
                <option value="CARRY_FORWARD">Carry Forward</option>
                <option value="ENCASHMENT">Encashment (Deduct)</option>
                <option value="EXPIRED">Expired (Deduct)</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <Label>Days Delta (e.g. +2 or -1.5)</Label>
              <Input
                type="number"
                step="0.5"
                value={adjustForm.daysDelta}
                onChange={(e) =>
                  setAdjustForm((f) => ({
                    ...f,
                    daysDelta: Number(e.target.value),
                  }))
                }
                required
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label>Mandatory Audit Reason</Label>
              <Input
                value={adjustForm.reason}
                onChange={(e) =>
                  setAdjustForm((f) => ({ ...f, reason: e.target.value }))
                }
                placeholder="e.g. Comp-off credited for weekend production migration"
                required
              />
            </div>
          </div>
        </FormDialog>
      ) : null}
    </div>
  );
}
