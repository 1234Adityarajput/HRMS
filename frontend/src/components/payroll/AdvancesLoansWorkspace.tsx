"use client";

import * as React from "react";
import { Check, Plus, X, Banknote } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
  decideEmployeeLoan,
  decideSalaryAdvance,
  fetchAdvancesAndLoans,
  requestEmployeeLoan,
  requestSalaryAdvance,
} from "@/services/hrms.service";
import type {
  EmployeeLoanItem,
  LoanRepaymentItem,
  SalaryAdvanceItem,
} from "@/types/hrms";

export function AdvancesLoansWorkspace({
  isAdmin = false,
}: {
  isAdmin?: boolean;
}) {

  const [advances, setAdvances] = React.useState<SalaryAdvanceItem[]>([]);
  const [loans, setLoans] = React.useState<EmployeeLoanItem[]>([]);
  const [repayments, setRepayments] = React.useState<LoanRepaymentItem[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [reloadKey, setReloadKey] = React.useState(0);

  const [advOpen, setAdvOpen] = React.useState(false);
  const [advAmount, setAdvAmount] = React.useState("20000");
  const [advInstallments, setAdvInstallments] = React.useState("4");
  const [advStartMonth, setAdvStartMonth] = React.useState(getCurrentMonthKey());
  const [advReason, setAdvReason] = React.useState("");

  const [loanOpen, setLoanOpen] = React.useState(false);
  const [loanType, setLoanType] = React.useState("Personal Emergency Loan");
  const [principal, setPrincipal] = React.useState("100000");
  const [interestRate, setInterestRate] = React.useState("6");
  const [tenure, setTenure] = React.useState("12");
  const [loanStartMonth, setLoanStartMonth] = React.useState(
    getCurrentMonthKey()
  );
  const [loanReason, setLoanReason] = React.useState("");
  const [isSaving, setIsSaving] = React.useState(false);

  const triggerReload = React.useCallback(() => {
    setIsLoading(true);
    setReloadKey((k) => k + 1);
  }, []);

  React.useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const res = await fetchAdvancesAndLoans();
        if (cancelled) return;
        if (!res.success) {
          setError(res.error.message);
          return;
        }
        if (!res.data) {
          setError("Failed to load advances and loans");
          return;
        }
        setError(null);
        setAdvances(res.data.advances);
        setLoans(res.data.loans);
        setRepayments(res.data.repayments);
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Failed to load advances and loans"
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

  async function handleRequestAdvance(e: React.FormEvent) {
    e.preventDefault();
    setIsSaving(true);
    try {
      const amtNum = Number(advAmount);
      const instNum = Math.max(1, Number(advInstallments || 1));
      const res = await requestSalaryAdvance({
        amount: amtNum,
        monthlyRecovery: Math.ceil((amtNum / instNum) * 100) / 100,
        startMonth: advStartMonth,
        reason: advReason,
      });
      if (!res.success) {
        toast.error(res.error.message);
        return;
      }
      toast.success("Salary advance request submitted");
      setAdvOpen(false);
      triggerReload();
    } finally {
      setIsSaving(false);
    }
  }

  async function handleRequestLoan(e: React.FormEvent) {
    e.preventDefault();
    setIsSaving(true);
    try {
      const pNum = Number(principal);
      const rNum = Number(interestRate || 0);
      const tNum = Math.max(1, Number(tenure || 1));
      const totalWithInterest = pNum * (1 + (rNum / 100) * (tNum / 12));
      const res = await requestEmployeeLoan({
        loanType,
        principalAmount: pNum,
        interestRateAnnual: rNum,
        tenureMonths: tNum,
        monthlyEmi: Math.ceil((totalWithInterest / tNum) * 100) / 100,
        startMonth: loanStartMonth,
        reason: loanReason,
      });
      if (!res.success) {
        toast.error(res.error.message);
        return;
      }
      toast.success("Employee loan application submitted");
      setLoanOpen(false);
      triggerReload();
    } finally {
      setIsSaving(false);
    }
  }

  if (isLoading) return <LoadingState variant="page" />;
  if (error) return <ErrorState description={error} onRetry={triggerReload} />;

  const advColumns: DataTableColumn<SalaryAdvanceItem>[] = [
    {
      key: "emp",
      header: "Employee",
      cell: (row) =>
        row.employee
          ? `${row.employee.firstName} ${row.employee.lastName} (${row.employee.employeeCode})`
          : "Self",
    },
    {
      key: "amount",
      header: "Advance / Balance",
      cell: (row) => (
        <div>
          <p className="font-semibold">{formatInr(row.amount)}</p>
          <p className="text-xs text-muted-foreground">
            Outstanding: {formatInr(row.outstandingBalance)}
          </p>
        </div>
      ),
    },
    {
      key: "recovery",
      header: "Monthly EMI",
      cell: (row) =>
        `${formatInr(row.monthlyRecovery)}/mo (${formatMonthKey(row.startMonth)})`,
    },
    {
      key: "status",
      header: "Status",
      cell: (row) => (
        <Badge variant={getPayrollBadgeVariant(row.status)}>
          {getStatusBadgeLabel(row.status)}
        </Badge>
      ),
    },
    {
      key: "actions",
      header: "",
      className: "text-right",
      cell: (row) =>
        isAdmin ? (
          <div className="flex justify-end gap-1">
            {row.status === "PENDING" ? (
              <>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    void decideSalaryAdvance(row.id, { decision: "approve" }).then(
                      () => triggerReload()
                    )
                  }
                >
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    void decideSalaryAdvance(row.id, { decision: "reject" }).then(
                      () => triggerReload()
                    )
                  }
                >
                  <X className="h-3.5 w-3.5 text-rose-600" />
                </Button>
              </>
            ) : row.status === "APPROVED" ? (
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  void decideSalaryAdvance(row.id, { decision: "disburse" }).then(
                    () => triggerReload()
                  )
                }
              >
                <Banknote className="mr-1 h-3.5 w-3.5" />
                Disburse
              </Button>
            ) : null}
          </div>
        ) : null,
    },
  ];

  const loanColumns: DataTableColumn<EmployeeLoanItem>[] = [
    {
      key: "emp",
      header: "Employee",
      cell: (row) => (
        <div>
          <p className="font-medium">
            {row.employee
              ? `${row.employee.firstName} ${row.employee.lastName}`
              : "Self"}
          </p>
          <p className="text-xs text-muted-foreground">{row.loanType}</p>
        </div>
      ),
    },
    {
      key: "amount",
      header: "Principal / Outstanding",
      cell: (row) => (
        <div>
          <p className="font-semibold">{formatInr(row.principalAmount)}</p>
          <p className="text-xs text-muted-foreground">
            Bal: {formatInr(row.outstandingBalance)} ({row.interestRateAnnual}% p.a.)
          </p>
        </div>
      ),
    },
    {
      key: "emi",
      header: "Monthly EMI",
      cell: (row) =>
        `${formatInr(row.monthlyEmi)} × ${row.tenureMonths} mo (${formatMonthKey(row.startMonth)})`,
    },
    {
      key: "status",
      header: "Status",
      cell: (row) => (
        <Badge variant={getPayrollBadgeVariant(row.status)}>
          {getStatusBadgeLabel(row.status)}
        </Badge>
      ),
    },
    {
      key: "actions",
      header: "",
      className: "text-right",
      cell: (row) =>
        isAdmin ? (
          <div className="flex justify-end gap-1">
            {row.status === "PENDING" ? (
              <>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    void decideEmployeeLoan(row.id, { decision: "approve" }).then(
                      () => triggerReload()
                    )
                  }
                >
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    void decideEmployeeLoan(row.id, { decision: "reject" }).then(
                      () => triggerReload()
                    )
                  }
                >
                  <X className="h-3.5 w-3.5 text-rose-600" />
                </Button>
              </>
            ) : row.status === "APPROVED" ? (
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  void decideEmployeeLoan(row.id, { decision: "disburse" }).then(
                    () => triggerReload()
                  )
                }
              >
                <Banknote className="mr-1 h-3.5 w-3.5" />
                Disburse
              </Button>
            ) : null}
          </div>
        ) : null,
    },
  ];

  const repayCols: DataTableColumn<LoanRepaymentItem>[] = [
    {
      key: "month",
      header: "Pay Month",
      cell: (row) => formatMonthKey(row.repaymentMonth),
    },
    {
      key: "type",
      header: "Type",
      cell: (row) => (row.loanId ? "Employee Loan EMI" : "Salary Advance Recovery"),
    },
    {
      key: "before",
      header: "Balance Before",
      cell: (row) => formatInr(row.balanceBefore),
    },
    {
      key: "amount",
      header: "Recovered Amount",
      cell: (row) => (
        <span className="font-semibold text-emerald-600">
          {formatInr(row.amount)}
        </span>
      ),
    },
    {
      key: "after",
      header: "Balance After",
      cell: (row) => formatInr(row.balanceAfter),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Salary Advances & Employee Loans"
        description="Apply for advances or loans, manage approval & disbursement, and track automatic payroll EMI deductions."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => setAdvOpen(true)}>
              <Plus className="mr-2 h-4 w-4" />
              Request Salary Advance
            </Button>
            <Button onClick={() => setLoanOpen(true)}>
              <Plus className="mr-2 h-4 w-4" />
              Request Loan
            </Button>
          </div>
        }
      />

      <Tabs defaultValue="advances">
        <TabsList>
          <TabsTrigger value="advances">
            Salary Advances ({advances.length})
          </TabsTrigger>
          <TabsTrigger value="loans">Employee Loans ({loans.length})</TabsTrigger>
          <TabsTrigger value="repayments">
            Repayment Ledger ({repayments.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="advances" className="mt-4">
          <DataTable
            columns={advColumns}
            data={advances}
            keyExtractor={(a) => a.id}
            emptyTitle="No salary advances recorded"
          />
        </TabsContent>

        <TabsContent value="loans" className="mt-4">
          <DataTable
            columns={loanColumns}
            data={loans}
            keyExtractor={(l) => l.id}
            emptyTitle="No employee loans recorded"
          />
        </TabsContent>

        <TabsContent value="repayments" className="mt-4">
          <DataTable
            columns={repayCols}
            data={repayments}
            keyExtractor={(r) => r.id}
            emptyTitle="No automatic payroll repayments posted yet"
          />
        </TabsContent>
      </Tabs>

      <FormDialog
        open={advOpen}
        onOpenChange={setAdvOpen}
        title="Request Salary Advance"
        onSubmit={handleRequestAdvance}
        isSubmitting={isSaving}
      >
        <div className="grid grid-cols-3 gap-3">
          <div className="space-y-1.5">
            <Label>Amount (₹)</Label>
            <Input
              type="number"
              min="500"
              required
              value={advAmount}
              onChange={(e) => setAdvAmount(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Installments</Label>
            <Input
              type="number"
              min="1"
              max="24"
              required
              value={advInstallments}
              onChange={(e) => setAdvInstallments(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Recovery Start</Label>
            <Input
              type="month"
              required
              value={advStartMonth}
              onChange={(e) => setAdvStartMonth(e.target.value)}
            />
          </div>
        </div>
        <div className="space-y-1.5">
          <Label>Reason</Label>
          <Input
            required
            value={advReason}
            onChange={(e) => setAdvReason(e.target.value)}
            placeholder="Medical / family relocation requirement"
          />
        </div>
      </FormDialog>

      <FormDialog
        open={loanOpen}
        onOpenChange={setLoanOpen}
        title="Apply for Employee Loan"
        onSubmit={handleRequestLoan}
        isSubmitting={isSaving}
      >
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label>Loan Type</Label>
            <Input
              required
              value={loanType}
              onChange={(e) => setLoanType(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Principal Amount (₹)</Label>
            <Input
              type="number"
              min="1000"
              required
              value={principal}
              onChange={(e) => setPrincipal(e.target.value)}
            />
          </div>
        </div>
        <div className="grid grid-cols-3 gap-3">
          <div className="space-y-1.5">
            <Label>Interest % (p.a.)</Label>
            <Input
              type="number"
              min="0"
              max="36"
              step="0.5"
              required
              value={interestRate}
              onChange={(e) => setInterestRate(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Tenure (Months)</Label>
            <Input
              type="number"
              min="1"
              max="120"
              required
              value={tenure}
              onChange={(e) => setTenure(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Start Month</Label>
            <Input
              type="month"
              required
              value={loanStartMonth}
              onChange={(e) => setLoanStartMonth(e.target.value)}
            />
          </div>
        </div>
        <div className="space-y-1.5">
          <Label>Reason</Label>
          <Input
            required
            value={loanReason}
            onChange={(e) => setLoanReason(e.target.value)}
            placeholder="Housing deposit / emergency expense"
          />
        </div>
      </FormDialog>
    </div>
  );
}
