"use client";

import * as React from "react";
import Link from "next/link";
import {
  Building2,
  Download,
  FileText,
  IndianRupee,
  Receipt,
  ShieldCheck,
  Wallet,
} from "lucide-react";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { DashboardCard } from "@/components/shared/DashboardCard";
import { DataTable, type DataTableColumn } from "@/components/shared/DataTable";
import { ErrorState } from "@/components/shared/ErrorState";
import { LoadingState } from "@/components/shared/LoadingState";
import {
  formatInr,
  formatMonthKey,
  getCurrentFinancialYear,
  getPayrollBadgeVariant,
  getStatusBadgeLabel,
} from "@/components/payroll/payroll-formatters";
import { PageHeader } from "@/layouts/PageHeader";
import {
  downloadPayslipPdf,
  fetchAdvancesAndLoans,
  fetchEmployeeSalaryHistory,
  fetchPayslips,
  fetchTaxDeclarations,
  upsertTaxDeclaration,
} from "@/services/hrms.service";
import type {
  EmployeeSalaryHistoryPayload,
  PayslipItem,
  SalaryAdvanceItem,
  EmployeeLoanItem,
  TaxDeclarationItem,
  TaxRegime,
} from "@/types/hrms";

export function EmployeePayrollDashboardWorkspace() {
  const [salaryData, setSalaryData] =
    React.useState<EmployeeSalaryHistoryPayload | null>(null);
  const [payslips, setPayslips] = React.useState<PayslipItem[]>([]);
  const [advances, setAdvances] = React.useState<SalaryAdvanceItem[]>([]);
  const [loans, setLoans] = React.useState<EmployeeLoanItem[]>([]);
  const [declarations, setDeclarations] = React.useState<TaxDeclarationItem[]>(
    []
  );
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [reloadKey, setReloadKey] = React.useState(0);

  const [financialYear, setFinancialYear] = React.useState(
    getCurrentFinancialYear()
  );
  const [regime, setRegime] = React.useState<TaxRegime>("NEW_REGIME");
  const [section80C, setSection80C] = React.useState("0");
  const [section80D, setSection80D] = React.useState("0");
  const [hraExemption, setHraExemption] = React.useState("0");
  const [otherExemptions, setOtherExemptions] = React.useState("0");
  const [remarks, setRemarks] = React.useState("");
  const [isSavingTax, setIsSavingTax] = React.useState(false);

  const triggerReload = React.useCallback(() => {
    setIsLoading(true);
    setReloadKey((k) => k + 1);
  }, []);

  React.useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const [salRes, slipRes, advRes, taxRes] = await Promise.all([
          fetchEmployeeSalaryHistory(),
          fetchPayslips(),
          fetchAdvancesAndLoans(),
          fetchTaxDeclarations({ financialYear }),
        ]);
        if (cancelled) return;
        if (!salRes.success) {
          setError(salRes.error.message);
          return;
        }
        setError(null);
        setSalaryData(salRes.data ?? null);
        if (slipRes.success && slipRes.data) setPayslips(slipRes.data);
        if (advRes.success && advRes.data) {
          setAdvances(advRes.data.advances);
          setLoans(advRes.data.loans);
        }
        if (taxRes.success && taxRes.data) {
          setDeclarations(taxRes.data);
          const cur = taxRes.data.find((d) => d.financialYear === financialYear);
          if (cur) {
            setRegime(cur.regime);
            setSection80C(String(cur.section80C));
            setSection80D(String(cur.section80D));
            setHraExemption(String(cur.hraExemption));
            setOtherExemptions(String(cur.otherExemptions));
            setRemarks(cur.remarks ?? "");
          }
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Failed to load compensation workspace"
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
  }, [reloadKey, financialYear]);

  async function handleSaveTaxDeclaration(e: React.FormEvent) {
    e.preventDefault();
    setIsSavingTax(true);
    try {
      const res = await upsertTaxDeclaration({
        financialYear,
        regime,
        section80C: Number(section80C || 0),
        section80D: Number(section80D || 0),
        hraExemption: Number(hraExemption || 0),
        otherExemptions: Number(otherExemptions || 0),
        remarks: remarks || undefined,
      });
      if (!res.success) {
        toast.error(res.error.message);
        return;
      }
      toast.success("Income tax declaration saved");
      triggerReload();
    } finally {
      setIsSavingTax(false);
    }
  }

  async function handleDownloadPayslip(p: PayslipItem) {
    try {
      await downloadPayslipPdf(p.id, p.payslipNumber);
      toast.success(`Downloaded ${p.payslipNumber}.pdf`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Download failed");
    }
  }

  if (isLoading) return <LoadingState variant="page" />;
  if (error) return <ErrorState description={error} onRetry={triggerReload} />;

  const activeBreakdown = salaryData?.activeBreakdown;
  const activeAssignment = salaryData?.activeAssignment;
  const latestPayslip = payslips[0];
  const latestNetSalary = latestPayslip?.snapshotJson?.totals?.netSalary ?? 0;
  const outstandingTotal =
    advances
      .filter((a) => ["APPROVED", "DISBURSED", "ACTIVE"].includes(a.status))
      .reduce((acc, a) => acc + Number(a.outstandingBalance), 0) +
    loans
      .filter((l) => ["APPROVED", "DISBURSED", "ACTIVE"].includes(l.status))
      .reduce((acc, l) => acc + Number(l.outstandingBalance), 0);

  const payslipColumns: DataTableColumn<PayslipItem>[] = [
    {
      key: "number",
      header: "Payslip #",
      cell: (row) => (
        <div>
          <p className="font-medium text-foreground">{row.payslipNumber}</p>
          <p className="text-xs text-muted-foreground">FY {row.financialYear}</p>
        </div>
      ),
    },
    {
      key: "month",
      header: "Pay Month",
      cell: (row) => formatMonthKey(row.monthKey),
    },
    {
      key: "gross",
      header: "Gross Earnings",
      cell: (row) => formatInr(row.snapshotJson?.totals?.grossSalary ?? 0),
    },
    {
      key: "deductions",
      header: "Deductions",
      cell: (row) => formatInr(row.snapshotJson?.totals?.totalDeductions ?? 0),
    },
    {
      key: "net",
      header: "Net Payable",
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
        <Button
          size="sm"
          variant="outline"
          className="h-8 gap-1.5"
          onClick={() => void handleDownloadPayslip(row)}
        >
          <Download className="h-3.5 w-3.5" />
          PDF
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Compensation & Payslips"
        description="View your active salary structure, statutory profile, monthly payslips, and tax regime declaration."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" asChild>
              <Link href="/payroll/advances">
                <Receipt className="mr-2 h-4 w-4" />
                Advances & Loans
              </Link>
            </Button>
            <Button asChild>
              <Link href="/payroll/payslips">
                <FileText className="mr-2 h-4 w-4" />
                All Payslips
              </Link>
            </Button>
          </div>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <DashboardCard
          title="Annual CTC"
          value={
            activeBreakdown ? formatInr(activeBreakdown.annualCtc) : "Not Assigned"
          }
          subtitle={
            activeAssignment
              ? activeAssignment.salaryStructure.name
              : "Contact HR for salary structure"
          }
          icon={IndianRupee}
          iconTone="indigo"
        />
        <DashboardCard
          title="Estimated Monthly Gross"
          value={activeBreakdown ? formatInr(activeBreakdown.monthlyGross) : "—"}
          subtitle={
            activeBreakdown
              ? `Employer Contrib: ${formatInr(activeBreakdown.monthlyEmployerContrib)}`
              : "Pending assignment"
          }
          icon={Wallet}
          iconTone="sky"
        />
        <DashboardCard
          title="Latest Net Salary"
          value={latestPayslip ? formatInr(latestNetSalary) : "No Payslip"}
          subtitle={
            latestPayslip
              ? `Month: ${formatMonthKey(latestPayslip.monthKey)}`
              : "Pending finalized payroll"
          }
          icon={ShieldCheck}
          iconTone="emerald"
        />
        <DashboardCard
          title="Active Advance / Loan"
          value={formatInr(outstandingTotal)}
          subtitle={`${advances.length} advances · ${loans.length} loans`}
          icon={Building2}
          iconTone="amber"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle className="text-base">Active Salary Breakdown</CardTitle>
            <CardDescription>
              {activeAssignment
                ? `Structure: ${activeAssignment.salaryStructure.name} (${activeAssignment.salaryStructure.calculationMethod.replace(/_/g, " ")})`
                : "No salary structure assigned yet."}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {activeBreakdown ? (
              <div className="divide-y divide-border rounded-lg border">
                {activeBreakdown.lines.map((line) => (
                  <div
                    key={line.code}
                    className="flex items-center justify-between px-4 py-2.5 text-sm"
                  >
                    <div>
                      <p className="font-medium text-foreground">{line.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {line.category.replace(/_/g, " ")} ·{" "}
                        {line.calculationType.replace(/_/g, " ")}
                      </p>
                    </div>
                    <span className="font-semibold tabular-nums">
                      {formatInr(line.monthlyAmount)}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                Your compensation structure will appear here once HR assigns a salary template.
              </p>
            )}

            {salaryData?.payrollProfile ? (
              <div className="grid gap-3 rounded-lg bg-muted/40 p-4 text-xs sm:grid-cols-3">
                <div>
                  <span className="text-muted-foreground">Bank Account</span>
                  <p className="font-medium text-foreground">
                    {salaryData.payrollProfile.bankName || "—"}{" "}
                    {salaryData.payrollProfile.bankAccountNumberMasked || ""}
                  </p>
                </div>
                <div>
                  <span className="text-muted-foreground">PAN / UAN</span>
                  <p className="font-medium text-foreground">
                    {salaryData.payrollProfile.panNumber || "—"} /{" "}
                    {salaryData.payrollProfile.uanNumber || "—"}
                  </p>
                </div>
                <div>
                  <span className="text-muted-foreground">Tax Regime & State</span>
                  <p className="font-medium text-foreground">
                    {getStatusBadgeLabel(salaryData.payrollProfile.taxRegime)} ·{" "}
                    {salaryData.payrollProfile.workState || "N/A"}
                  </p>
                </div>
              </div>
            ) : null}
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle className="text-base">Tax Regime & Declaration</CardTitle>
            <CardDescription>
              Configure Old vs New Regime and Section 80C / 80D exemptions for TDS calculation.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveTaxDeclaration} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="fy">Financial Year</Label>
                  <Input
                    id="fy"
                    value={financialYear}
                    onChange={(e) => setFinancialYear(e.target.value)}
                    placeholder="2025-2026"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Tax Regime</Label>
                  <Select
                    value={regime}
                    onValueChange={(v) => setRegime(v as TaxRegime)}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="NEW_REGIME">New Regime</SelectItem>
                      <SelectItem value="OLD_REGIME">Old Regime</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="s80c">Section 80C (₹)</Label>
                  <Input
                    id="s80c"
                    type="number"
                    min="0"
                    value={section80C}
                    onChange={(e) => setSection80C(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="s80d">Section 80D (₹)</Label>
                  <Input
                    id="s80d"
                    type="number"
                    min="0"
                    value={section80D}
                    onChange={(e) => setSection80D(e.target.value)}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="hra">HRA Exemption (₹)</Label>
                  <Input
                    id="hra"
                    type="number"
                    min="0"
                    value={hraExemption}
                    onChange={(e) => setHraExemption(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="otherEx">Other Exemptions (₹)</Label>
                  <Input
                    id="otherEx"
                    type="number"
                    min="0"
                    value={otherExemptions}
                    onChange={(e) => setOtherExemptions(e.target.value)}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="taxRemarks">Notes / Proof Reference</Label>
                <Input
                  id="taxRemarks"
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  placeholder="Optional declaration details"
                />
              </div>

              <Button type="submit" className="w-full" disabled={isSavingTax}>
                {isSavingTax ? "Saving Declaration..." : "Save Tax Declaration"}
              </Button>
            </form>

            {declarations.length > 0 ? (
              <div className="mt-4 space-y-1.5 border-t pt-3 text-xs">
                {declarations.slice(0, 2).map((d) => (
                  <div key={d.id} className="flex items-center justify-between">
                    <span>
                      FY {d.financialYear} ({getStatusBadgeLabel(d.regime)})
                    </span>
                    <Badge variant={getPayrollBadgeVariant("APPROVED")}>
                      Declared: {formatInr(d.declaredExemptions)}
                    </Badge>
                  </div>
                ))}
              </div>
            ) : null}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Recent Monthly Payslips</CardTitle>
          <CardDescription>
            Official salary statements generated after payroll finalization.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <DataTable
            columns={payslipColumns}
            data={payslips}
            keyExtractor={(p) => p.id}
            emptyTitle="No payslips generated yet"
            emptyDescription="Monthly payslips appear automatically once HR finalizes payroll."
          />
        </CardContent>
      </Card>
    </div>
  );
}
