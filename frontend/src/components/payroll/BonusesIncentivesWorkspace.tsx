"use client";

import * as React from "react";
import { Check, Plus, X } from "lucide-react";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
  createBonus,
  createIncentive,
  decideBonus,
  decideIncentive,
  fetchBonuses,
  fetchEmployees,
  fetchIncentives,
} from "@/services/hrms.service";
import type {
  BonusItem,
  BonusType,
  EmployeeSummary,
  IncentiveItem,
} from "@/types/hrms";

export function BonusesIncentivesWorkspace({
  isAdmin = false,
}: {
  isAdmin?: boolean;
}) {

  const [bonuses, setBonuses] = React.useState<BonusItem[]>([]);
  const [incentives, setIncentives] = React.useState<IncentiveItem[]>([]);
  const [employees, setEmployees] = React.useState<EmployeeSummary[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [reloadKey, setReloadKey] = React.useState(0);

  const [bonusOpen, setBonusOpen] = React.useState(false);
  const [incOpen, setIncOpen] = React.useState(false);
  const [empId, setEmpId] = React.useState("");
  const [title, setTitle] = React.useState("");
  const [bonusType, setBonusType] = React.useState<BonusType>("PERFORMANCE");
  const [amount, setAmount] = React.useState("");
  const [payMonth, setPayMonth] = React.useState(getCurrentMonthKey());
  const [isRecurring, setIsRecurring] = React.useState(false);
  const [reason, setReason] = React.useState("");
  const [isSaving, setIsSaving] = React.useState(false);

  const triggerReload = React.useCallback(() => {
    setIsLoading(true);
    setReloadKey((k) => k + 1);
  }, []);

  React.useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const [incRes, empRes, bonRes] = await Promise.all([
          fetchIncentives(),
          fetchEmployees({ page: 1, pageSize: 200 }),
          isAdmin
            ? fetchBonuses()
            : Promise.resolve({ success: true as const, data: [] as BonusItem[] }),
        ]);
        if (cancelled) return;
        if (!incRes.success) {
          setError(incRes.error.message);
          return;
        }
        setError(null);
        setIncentives(incRes.data ?? []);
        if (empRes.success && empRes.data) setEmployees(empRes.data);
        if (bonRes.success && bonRes.data) setBonuses(bonRes.data);
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Failed to load bonuses and incentives"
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
  }, [reloadKey, isAdmin]);

  async function handleCreateBonus(e: React.FormEvent) {
    e.preventDefault();
    setIsSaving(true);
    try {
      const res = await createBonus({
        employeeId: empId,
        title,
        bonusType,
        amount: Number(amount),
        payMonth,
        isRecurring,
        remarks: reason || undefined,
      });
      if (!res.success) {
        toast.error(res.error.message);
        return;
      }
      toast.success("Bonus entry created");
      setBonusOpen(false);
      triggerReload();
    } finally {
      setIsSaving(false);
    }
  }

  async function handleCreateIncentive(e: React.FormEvent) {
    e.preventDefault();
    setIsSaving(true);
    try {
      const res = await createIncentive({
        employeeId: empId,
        title,
        amount: Number(amount),
        payMonth,
        remarks: reason || undefined,
      });
      if (!res.success) {
        toast.error(res.error.message);
        return;
      }
      toast.success("Incentive proposal submitted");
      setIncOpen(false);
      triggerReload();
    } finally {
      setIsSaving(false);
    }
  }

  if (isLoading) return <LoadingState variant="page" />;
  if (error) return <ErrorState description={error} onRetry={triggerReload} />;

  const bonusCols: DataTableColumn<BonusItem>[] = [
    {
      key: "emp",
      header: "Employee",
      cell: (row) => `${row.employee.firstName} ${row.employee.lastName}`,
    },
    {
      key: "title",
      header: "Title & Type",
      cell: (row) => (
        <div>
          <p className="font-medium">{row.title}</p>
          <p className="text-xs text-muted-foreground">
            {getStatusBadgeLabel(row.bonusType)}
            {row.isRecurring ? " · Recurring" : ""}
          </p>
        </div>
      ),
    },
    {
      key: "month",
      header: "Pay Month",
      cell: (row) => formatMonthKey(row.payMonth),
    },
    {
      key: "amount",
      header: "Amount",
      cell: (row) => formatInr(row.amount),
    },
    {
      key: "status",
      header: "Status",
      cell: (row) => (
        <Badge variant={getPayrollBadgeVariant(row.status)}>
          {row.status}
        </Badge>
      ),
    },
    {
      key: "actions",
      header: "",
      className: "text-right",
      cell: (row) =>
        isAdmin && row.status === "PENDING" ? (
          <div className="flex justify-end gap-1">
            <Button
              size="sm"
              variant="outline"
              onClick={() =>
                void decideBonus(row.id, { decision: "approve" }).then(() =>
                  triggerReload()
                )
              }
            >
              <Check className="h-3.5 w-3.5 text-emerald-600" />
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() =>
                void decideBonus(row.id, { decision: "reject" }).then(() =>
                  triggerReload()
                )
              }
            >
              <X className="h-3.5 w-3.5 text-rose-600" />
            </Button>
          </div>
        ) : null,
    },
  ];

  const incCols: DataTableColumn<IncentiveItem>[] = [
    {
      key: "emp",
      header: "Employee",
      cell: (row) => `${row.employee.firstName} ${row.employee.lastName}`,
    },
    {
      key: "title",
      header: "Incentive",
      cell: (row) => row.title,
    },
    {
      key: "month",
      header: "Pay Month",
      cell: (row) => formatMonthKey(row.payMonth),
    },
    {
      key: "amount",
      header: "Amount",
      cell: (row) => formatInr(row.amount),
    },
    {
      key: "status",
      header: "Status",
      cell: (row) => (
        <Badge variant={getPayrollBadgeVariant(row.status)}>
          {row.status}
        </Badge>
      ),
    },
    {
      key: "actions",
      header: "",
      className: "text-right",
      cell: (row) =>
        isAdmin && row.status === "PENDING" ? (
          <div className="flex justify-end gap-1">
            <Button
              size="sm"
              variant="outline"
              onClick={() =>
                void decideIncentive(row.id, { decision: "approve" }).then(() =>
                  triggerReload()
                )
              }
            >
              <Check className="h-3.5 w-3.5 text-emerald-600" />
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() =>
                void decideIncentive(row.id, { decision: "reject" }).then(() =>
                  triggerReload()
                )
              }
            >
              <X className="h-3.5 w-3.5 text-rose-600" />
            </Button>
          </div>
        ) : null,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Bonuses & Performance Incentives"
        description={
          isAdmin
            ? "Manage recurring allowances, festival/performance bonuses, and manager-proposed team incentives."
            : "Propose performance incentives for your direct team members for payroll inclusion."
        }
        actions={
          <div className="flex gap-2">
            <Button
              variant="outline"
              onClick={() => {
                setEmpId(employees[0]?.id ?? "");
                setTitle("");
                setAmount("");
                setIncOpen(true);
              }}
            >
              <Plus className="mr-2 h-4 w-4" />
              Propose Incentive
            </Button>
            {isAdmin ? (
              <Button
                onClick={() => {
                  setEmpId(employees[0]?.id ?? "");
                  setTitle("");
                  setAmount("");
                  setBonusOpen(true);
                }}
              >
                <Plus className="mr-2 h-4 w-4" />
                Add Bonus / Allowance
              </Button>
            ) : null}
          </div>
        }
      />

      <Tabs defaultValue={isAdmin ? "bonuses" : "incentives"}>
        <TabsList>
          {isAdmin ? (
            <TabsTrigger value="bonuses">
              Bonuses & Allowances ({bonuses.length})
            </TabsTrigger>
          ) : null}
          <TabsTrigger value="incentives">
            Incentive Proposals ({incentives.length})
          </TabsTrigger>
        </TabsList>

        {isAdmin ? (
          <TabsContent value="bonuses" className="mt-4">
            <DataTable
              columns={bonusCols}
              data={bonuses}
              keyExtractor={(b) => b.id}
              emptyTitle="No bonuses recorded"
            />
          </TabsContent>
        ) : null}

        <TabsContent value="incentives" className="mt-4">
          <DataTable
            columns={incCols}
            data={incentives}
            keyExtractor={(i) => i.id}
            emptyTitle="No incentive proposals found"
          />
        </TabsContent>
      </Tabs>

      <FormDialog
        open={bonusOpen}
        onOpenChange={setBonusOpen}
        title="Add Employee Bonus / Recurring Allowance"
        onSubmit={handleCreateBonus}
        isSubmitting={isSaving}
      >
        <div className="space-y-1.5">
          <Label>Employee</Label>
          <Select value={empId} onValueChange={setEmpId}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {employees.map((e) => (
                <SelectItem key={e.id} value={e.id}>
                  {e.employeeCode} — {e.firstName} {e.lastName}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label>Title</Label>
            <Input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Diwali Bonus / Q4 Award"
            />
          </div>
          <div className="space-y-1.5">
            <Label>Bonus Type</Label>
            <Select
              value={bonusType}
              onValueChange={(v) => setBonusType(v as BonusType)}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="PERFORMANCE">Performance</SelectItem>
                <SelectItem value="FESTIVAL">Festival</SelectItem>
                <SelectItem value="MONTHLY">Monthly</SelectItem>
                <SelectItem value="QUARTERLY">Quarterly</SelectItem>
                <SelectItem value="ANNUAL">Annual</SelectItem>
                <SelectItem value="ONE_TIME">One-Time</SelectItem>
                <SelectItem value="RECURRING_ALLOWANCE">
                  Recurring Allowance
                </SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label>Amount (₹)</Label>
            <Input
              type="number"
              min="1"
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Pay Month</Label>
            <Input
              type="month"
              required
              value={payMonth}
              onChange={(e) => setPayMonth(e.target.value)}
            />
          </div>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            className="h-4 w-4 rounded border-input accent-primary"
            checked={isRecurring}
            onChange={(e) => setIsRecurring(e.target.checked)}
          />
          Recurring Monthly Allowance
        </label>
        <div className="space-y-1.5">
          <Label>Notes</Label>
          <Input value={reason} onChange={(e) => setReason(e.target.value)} />
        </div>
      </FormDialog>

      <FormDialog
        open={incOpen}
        onOpenChange={setIncOpen}
        title="Propose Team Incentive"
        onSubmit={handleCreateIncentive}
        isSubmitting={isSaving}
      >
        <div className="space-y-1.5">
          <Label>Employee</Label>
          <Select value={empId} onValueChange={setEmpId}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {employees.map((e) => (
                <SelectItem key={e.id} value={e.id}>
                  {e.employeeCode} — {e.firstName} {e.lastName}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="grid grid-cols-3 gap-3">
          <div className="col-span-2 space-y-1.5">
            <Label>Incentive Title</Label>
            <Input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Sprint Delivery Incentive"
            />
          </div>
          <div className="space-y-1.5">
            <Label>Amount (₹)</Label>
            <Input
              type="number"
              min="1"
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label>Pay Month</Label>
            <Input
              type="month"
              required
              value={payMonth}
              onChange={(e) => setPayMonth(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Justification</Label>
            <Input value={reason} onChange={(e) => setReason(e.target.value)} />
          </div>
        </div>
      </FormDialog>
    </div>
  );
}
