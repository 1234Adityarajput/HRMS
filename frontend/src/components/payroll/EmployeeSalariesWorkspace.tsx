"use client";

import * as React from "react";
import { History, Plus, Shield, TrendingUp } from "lucide-react";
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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatInr, getStatusBadgeLabel } from "@/components/payroll/payroll-formatters";
import { PageHeader } from "@/layouts/PageHeader";
import {
  assignEmployeeSalary,
  fetchAdminEmployeeSalaries,
  fetchEmployees,
  fetchEmployeeSalaryHistory,
  fetchSalaryStructures,
  reviseEmployeeSalary,
  updateEmployeePayrollProfile,
} from "@/services/hrms.service";
import type {
  EmployeeSalaryAssignmentItem,
  EmployeeSalaryHistoryPayload,
  EmployeeSummary,
  SalaryStructureItem,
  TaxRegime,
} from "@/types/hrms";

export function EmployeeSalariesWorkspace() {
  const [assignments, setAssignments] = React.useState<
    EmployeeSalaryAssignmentItem[]
  >([]);
  const [employees, setEmployees] = React.useState<EmployeeSummary[]>([]);
  const [structures, setStructures] = React.useState<SalaryStructureItem[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [reloadKey, setReloadKey] = React.useState(0);

  // Assign modal
  const [assignOpen, setAssignOpen] = React.useState(false);
  const [empId, setEmpId] = React.useState("");
  const [structId, setStructId] = React.useState("");
  const [annualCtc, setAnnualCtc] = React.useState("1200000");
  const [effectiveFrom, setEffectiveFrom] = React.useState(
    new Date().toISOString().slice(0, 10)
  );
  const [remarks, setRemarks] = React.useState("");
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  // Revise modal
  const [reviseOpen, setReviseOpen] = React.useState(false);
  const [reviseTarget, setReviseTarget] =
    React.useState<EmployeeSalaryAssignmentItem | null>(null);
  const [newStructId, setNewStructId] = React.useState("");
  const [newCtc, setNewCtc] = React.useState("");
  const [revEffective, setRevEffective] = React.useState(
    new Date().toISOString().slice(0, 10)
  );
  const [revReason, setRevReason] = React.useState("");

  // Profile modal
  const [profileOpen, setProfileOpen] = React.useState(false);
  const [profileEmpId, setProfileEmpId] = React.useState("");
  const [bankName, setBankName] = React.useState("");
  const [bankBranch, setBankBranch] = React.useState("");
  const [accountHolder, setAccountHolder] = React.useState("");
  const [accountNum, setAccountNum] = React.useState("");
  const [ifsc, setIfsc] = React.useState("");
  const [pan, setPan] = React.useState("");
  const [uan, setUan] = React.useState("");
  const [esi, setEsi] = React.useState("");
  const [workState, setWorkState] = React.useState("KA");
  const [taxRegime, setTaxRegime] = React.useState<TaxRegime>("NEW_REGIME");
  const [pfApp, setPfApp] = React.useState(true);
  const [esiApp, setEsiApp] = React.useState(false);
  const [ptApp, setPtApp] = React.useState(true);
  const [tdsApp, setTdsApp] = React.useState(true);

  // History dialog
  const [historyOpen, setHistoryOpen] = React.useState(false);
  const [historyData, setHistoryData] =
    React.useState<EmployeeSalaryHistoryPayload | null>(null);

  const triggerReload = React.useCallback(() => {
    setIsLoading(true);
    setReloadKey((k) => k + 1);
  }, []);

  React.useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const [salRes, empRes, strRes] = await Promise.all([
          fetchAdminEmployeeSalaries(),
          fetchEmployees({ page: 1, pageSize: 200 }),
          fetchSalaryStructures(),
        ]);
        if (cancelled) return;
        if (!salRes.success) {
          setError(salRes.error.message);
          return;
        }
        setError(null);
        setAssignments(salRes.data ?? []);
        if (empRes.success && empRes.data) setEmployees(empRes.data);
        if (strRes.success && strRes.data) setStructures(strRes.data);
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Failed to load salaries"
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

  async function handleAssign(e: React.FormEvent) {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const res = await assignEmployeeSalary({
        employeeId: empId,
        salaryStructureId: structId,
        annualCtc: Number(annualCtc),
        effectiveFrom,
        notes: remarks || undefined,
      });
      if (!res.success) {
        toast.error(res.error.message);
        return;
      }
      toast.success("Salary structure assigned");
      setAssignOpen(false);
      triggerReload();
    } finally {
      setIsSubmitting(false);
    }
  }

  function openRevise(row: EmployeeSalaryAssignmentItem) {
    setReviseTarget(row);
    setNewStructId(row.salaryStructureId);
    setNewCtc(String(row.annualCtc));
    setRevReason("");
    setReviseOpen(true);
  }

  async function handleRevise(e: React.FormEvent) {
    e.preventDefault();
    if (!reviseTarget) return;
    setIsSubmitting(true);
    try {
      const res = await reviseEmployeeSalary({
        employeeId: reviseTarget.employeeId,
        salaryStructureId: newStructId,
        newAnnualCtc: Number(newCtc),
        effectiveFrom: revEffective,
        reason: revReason,
      });
      if (!res.success) {
        toast.error(res.error.message);
        return;
      }
      toast.success("Salary revision applied and history preserved");
      setReviseOpen(false);
      triggerReload();
    } finally {
      setIsSubmitting(false);
    }
  }

  async function openHistory(employeeId: string) {
    const res = await fetchEmployeeSalaryHistory(employeeId);
    if (!res.success) {
      toast.error(res.error.message);
      return;
    }
    setHistoryData(res.data);
    setHistoryOpen(true);
  }

  async function openProfileEditor(employeeId: string) {
    setProfileEmpId(employeeId);
    const res = await fetchEmployeeSalaryHistory(employeeId);
    const prof = res.success ? res.data?.payrollProfile : null;
    setBankName(prof?.bankName ?? "");
    setBankBranch(prof?.pfMemberId ?? "");
    setAccountHolder(prof?.bankAccountName ?? "");
    setAccountNum("");
    setIfsc(prof?.bankIfscCode ?? "");
    setPan(prof?.panNumber ?? "");
    setUan(prof?.uanNumber ?? "");
    setEsi(prof?.esiNumber ?? "");
    setWorkState(prof?.workState ?? "KA");
    setTaxRegime(prof?.taxRegime ?? "NEW_REGIME");
    setPfApp(prof?.pfApplicable ?? true);
    setEsiApp(prof?.esiApplicable ?? false);
    setPtApp(prof?.ptApplicable ?? true);
    setTdsApp(prof?.tdsApplicable ?? true);
    setProfileOpen(true);
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const res = await updateEmployeePayrollProfile(profileEmpId, {
        bankName: bankName || null,
        pfMemberId: bankBranch || null,
        bankAccountName: accountHolder || null,
        ...(accountNum ? { bankAccountNumber: accountNum } : {}),
        bankIfscCode: ifsc || null,
        panNumber: pan || null,
        uanNumber: uan || null,
        esiNumber: esi || null,
        workState: workState || null,
        taxRegime,
        pfApplicable: pfApp,
        esiApplicable: esiApp,
        ptApplicable: ptApp,
        tdsApplicable: tdsApp,
      });
      if (!res.success) {
        toast.error(res.error.message);
        return;
      }
      toast.success("Employee bank & statutory profile updated");
      setProfileOpen(false);
    } finally {
      setIsSubmitting(false);
    }
  }

  if (isLoading) return <LoadingState variant="page" />;
  if (error) return <ErrorState description={error} onRetry={triggerReload} />;

  const columns: DataTableColumn<EmployeeSalaryAssignmentItem>[] = [
    {
      key: "emp",
      header: "Employee",
      cell: (row) => (
        <div>
          <p className="font-medium text-foreground">
            {row.employee?.firstName} {row.employee?.lastName}
          </p>
          <p className="text-xs text-muted-foreground">
            {row.employee?.employeeCode} · {row.employee?.department?.name ?? "No Dept"}
          </p>
        </div>
      ),
    },
    {
      key: "structure",
      header: "Structure",
      cell: (row) => (
        <div>
          <p className="font-medium">{row.salaryStructure.name}</p>
          <p className="text-xs text-muted-foreground">
            {getStatusBadgeLabel(row.salaryStructure.calculationMethod)}
          </p>
        </div>
      ),
    },
    {
      key: "ctc",
      header: "Annual CTC",
      cell: (row) => (
        <span className="font-semibold">{formatInr(row.annualCtc)}</span>
      ),
    },
    {
      key: "gross",
      header: "Monthly Gross",
      cell: (row) => formatInr(row.monthlyGross),
    },
    {
      key: "effective",
      header: "Effective From",
      cell: (row) => new Date(row.effectiveFrom).toLocaleDateString("en-IN"),
    },
    {
      key: "actions",
      header: "",
      className: "text-right",
      cell: (row) => (
        <div className="flex justify-end gap-1.5">
          <Button
            size="sm"
            variant="outline"
            onClick={() => void openProfileEditor(row.employeeId)}
          >
            <Shield className="mr-1 h-3.5 w-3.5" />
            Bank/Tax
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => openRevise(row)}
          >
            <TrendingUp className="mr-1 h-3.5 w-3.5" />
            Revise
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => void openHistory(row.employeeId)}
          >
            <History className="mr-1 h-3.5 w-3.5" />
            History
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Employee Compensation & Revisions"
        description="Assign CTC structures, maintain confidential bank/PAN/UAN records, and track salary revision history."
        actions={
          <Button
            onClick={() => {
              setEmpId(employees[0]?.id ?? "");
              setStructId(structures[0]?.id ?? "");
              setAssignOpen(true);
            }}
          >
            <Plus className="mr-2 h-4 w-4" />
            Assign Salary Structure
          </Button>
        }
      />

      <DataTable
        columns={columns}
        data={assignments}
        keyExtractor={(a) => a.id}
        emptyTitle="No active salary assignments"
        emptyDescription="Assign a salary structure to employees before processing monthly payroll."
      />

      <FormDialog
        open={assignOpen}
        onOpenChange={setAssignOpen}
        title="Assign Salary Structure"
        onSubmit={handleAssign}
        isSubmitting={isSubmitting}
      >
        <div className="space-y-1.5">
          <Label>Employee</Label>
          <Select value={empId} onValueChange={setEmpId}>
            <SelectTrigger>
              <SelectValue placeholder="Select employee" />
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
        <div className="space-y-1.5">
          <Label>Salary Structure</Label>
          <Select value={structId} onValueChange={setStructId}>
            <SelectTrigger>
              <SelectValue placeholder="Select structure" />
            </SelectTrigger>
            <SelectContent>
              {structures.map((s) => (
                <SelectItem key={s.id} value={s.id}>
                  {s.name} ({s.code})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label>Annual CTC (₹)</Label>
            <Input
              type="number"
              min="0"
              required
              value={annualCtc}
              onChange={(e) => setAnnualCtc(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Effective From</Label>
            <Input
              type="date"
              required
              value={effectiveFrom}
              onChange={(e) => setEffectiveFrom(e.target.value)}
            />
          </div>
        </div>
        <div className="space-y-1.5">
          <Label>Remarks</Label>
          <Input
            value={remarks}
            onChange={(e) => setRemarks(e.target.value)}
            placeholder="Joining offer CTC / Role change"
          />
        </div>
      </FormDialog>

      <FormDialog
        open={reviseOpen}
        onOpenChange={setReviseOpen}
        title="Revise Employee Salary"
        description={
          reviseTarget
            ? `Previous CTC: ${formatInr(reviseTarget.annualCtc)}. Historical assignments remain immutable.`
            : undefined
        }
        onSubmit={handleRevise}
        isSubmitting={isSubmitting}
      >
        <div className="space-y-1.5">
          <Label>New Salary Structure</Label>
          <Select value={newStructId} onValueChange={setNewStructId}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {structures.map((s) => (
                <SelectItem key={s.id} value={s.id}>
                  {s.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label>Revised Annual CTC (₹)</Label>
            <Input
              type="number"
              min="0"
              required
              value={newCtc}
              onChange={(e) => setNewCtc(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Effective Date</Label>
            <Input
              type="date"
              required
              value={revEffective}
              onChange={(e) => setRevEffective(e.target.value)}
            />
          </div>
        </div>
        <div className="space-y-1.5">
          <Label>Revision Reason</Label>
          <Input
            required
            value={revReason}
            onChange={(e) => setRevReason(e.target.value)}
            placeholder="Annual Appraisal 2026"
          />
        </div>
      </FormDialog>

      <FormDialog
        open={profileOpen}
        onOpenChange={setProfileOpen}
        title="Bank & Statutory Applicability Profile"
        maxWidthClassName="sm:max-w-2xl"
        onSubmit={handleSaveProfile}
        isSubmitting={isSubmitting}
      >
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label>Bank Name</Label>
            <Input
              value={bankName}
              onChange={(e) => setBankName(e.target.value)}
              placeholder="HDFC Bank"
            />
          </div>
          <div className="space-y-1.5">
            <Label>Account Holder Name</Label>
            <Input
              value={accountHolder}
              onChange={(e) => setAccountHolder(e.target.value)}
            />
          </div>
        </div>
        <div className="grid grid-cols-3 gap-3">
          <div className="space-y-1.5">
            <Label>Account Number (blank keeps existing)</Label>
            <Input
              value={accountNum}
              onChange={(e) => setAccountNum(e.target.value)}
              placeholder="••••••••1234"
            />
          </div>
          <div className="space-y-1.5">
            <Label>IFSC Code</Label>
            <Input
              value={ifsc}
              onChange={(e) => setIfsc(e.target.value.toUpperCase())}
              placeholder="HDFC0001234"
            />
          </div>
          <div className="space-y-1.5">
            <Label>PF Member ID</Label>
            <Input
              value={bankBranch}
              onChange={(e) => setBankBranch(e.target.value)}
            />
          </div>
        </div>
        <div className="grid grid-cols-4 gap-3">
          <div className="space-y-1.5">
            <Label>PAN</Label>
            <Input
              value={pan}
              onChange={(e) => setPan(e.target.value.toUpperCase())}
              placeholder="ABCDE1234F"
            />
          </div>
          <div className="space-y-1.5">
            <Label>UAN</Label>
            <Input
              value={uan}
              onChange={(e) => setUan(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label>ESI No.</Label>
            <Input
              value={esi}
              onChange={(e) => setEsi(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Work State</Label>
            <Input
              value={workState}
              onChange={(e) => setWorkState(e.target.value.toUpperCase())}
              placeholder="KA"
            />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3 pt-1">
          <div className="space-y-1.5">
            <Label>Default Tax Regime</Label>
            <Select
              value={taxRegime}
              onValueChange={(v) => setTaxRegime(v as TaxRegime)}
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
          <div className="flex flex-wrap items-center gap-4 pt-6 text-xs">
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                className="h-4 w-4 rounded border-input accent-primary"
                checked={pfApp}
                onChange={(e) => setPfApp(e.target.checked)}
              />
              PF
            </label>
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                className="h-4 w-4 rounded border-input accent-primary"
                checked={esiApp}
                onChange={(e) => setEsiApp(e.target.checked)}
              />
              ESI
            </label>
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                className="h-4 w-4 rounded border-input accent-primary"
                checked={ptApp}
                onChange={(e) => setPtApp(e.target.checked)}
              />
              PT
            </label>
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                className="h-4 w-4 rounded border-input accent-primary"
                checked={tdsApp}
                onChange={(e) => setTdsApp(e.target.checked)}
              />
              TDS
            </label>
          </div>
        </div>
      </FormDialog>

      <Dialog open={historyOpen} onOpenChange={setHistoryOpen}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              Salary History — {historyData?.employee.firstName}{" "}
              {historyData?.employee.lastName}
            </DialogTitle>
            <DialogDescription>
              {historyData?.employee.employeeCode} · Complete CTC breakdown and revision timeline.
            </DialogDescription>
          </DialogHeader>
          {historyData ? (
            <div className="space-y-4">
              {historyData.activeBreakdown ? (
                <div className="rounded-lg border p-3">
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Active Monthly Breakdown (Annual CTC:{" "}
                    {formatInr(historyData.activeBreakdown.annualCtc)})
                  </p>
                  <div className="grid grid-cols-2 gap-x-6 gap-y-1 text-xs">
                    {historyData.activeBreakdown.lines.map((l) => (
                      <div key={l.code} className="flex justify-between py-0.5">
                        <span>{l.name}</span>
                        <span className="font-medium">
                          {formatInr(l.monthlyAmount)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}

              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Revision Timeline ({historyData.revisions.length})
                </p>
                {historyData.revisions.length === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    No salary revisions recorded yet.
                  </p>
                ) : (
                  historyData.revisions.map((rev) => (
                    <div
                      key={rev.id}
                      className="flex items-center justify-between rounded-md border px-3 py-2 text-xs"
                    >
                      <div>
                        <p className="font-medium">
                          {formatInr(rev.previousAnnualCtc)} →{" "}
                          {formatInr(rev.newAnnualCtc)}
                        </p>
                        <p className="text-muted-foreground">
                          {rev.reason || "Revision"} · Effective{" "}
                          {new Date(rev.effectiveFrom).toLocaleDateString("en-IN")}
                        </p>
                      </div>
                      <Badge variant="success">
                        +{Number(rev.revisionPercentage).toFixed(2)}%
                      </Badge>
                    </div>
                  ))
                )}
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
