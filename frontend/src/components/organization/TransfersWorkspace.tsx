"use client";

import * as React from "react";
import { ArrowLeftRight, Check, Plus, X } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DataTable, type DataTableColumn } from "@/components/shared/DataTable";
import { ErrorState } from "@/components/shared/ErrorState";
import { FormDialog } from "@/components/shared/FormDialog";
import { LoadingState } from "@/components/shared/LoadingState";
import { PageHeader } from "@/layouts/PageHeader";
import {
  createEmployeeTransfer,
  fetchBranches,
  fetchDepartments,
  fetchDesignations,
  fetchEmployees,
  fetchEmployeeTransfers,
  fetchTeams,
  reviewEmployeeTransfer,
} from "@/services/hrms.service";
import type {
  BranchItem,
  DepartmentSummary,
  DesignationSummary,
  EmployeeSummary,
  EmployeeTransferItem,
  TeamItem,
} from "@/types/hrms";

const SELECT_CLASS =
  "flex h-9 w-full rounded-lg border border-input bg-card px-3 py-1.5 text-sm text-foreground outline-none focus-visible:border-ring";

export function TransfersWorkspace({ isAdmin = false }: { isAdmin?: boolean }) {
  const [transfers, setTransfers] = React.useState<EmployeeTransferItem[]>([]);
  const [employees, setEmployees] = React.useState<EmployeeSummary[]>([]);
  const [branches, setBranches] = React.useState<BranchItem[]>([]);
  const [departments, setDepartments] = React.useState<DepartmentSummary[]>([]);
  const [teams, setTeams] = React.useState<TeamItem[]>([]);
  const [designations, setDesignations] = React.useState<DesignationSummary[]>(
    []
  );
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [reloadKey, setReloadKey] = React.useState(0);

  const [formOpen, setFormOpen] = React.useState(false);
  const [employeeId, setEmployeeId] = React.useState("");
  const [toBranchId, setToBranchId] = React.useState("");
  const [toDeptId, setToDeptId] = React.useState("");
  const [toTeamId, setToTeamId] = React.useState("");
  const [toDesigId, setToDesigId] = React.useState("");
  const [toMgrId, setToMgrId] = React.useState("");
  const [effectiveDate, setEffectiveDate] = React.useState(
    new Date().toISOString().slice(0, 10)
  );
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
        const [trRes, empRes, brRes, dpRes, tmRes, dsRes] = await Promise.all([
          fetchEmployeeTransfers({ pageSize: 50 }),
          isAdmin
            ? fetchEmployees({ pageSize: 100, isActive: true })
            : Promise.resolve({ success: true as const, data: [] as EmployeeSummary[] }),
          fetchBranches(),
          fetchDepartments({ pageSize: 100 }),
          fetchTeams({ pageSize: 100 }),
          fetchDesignations({ pageSize: 100 }),
        ]);
        if (cancelled) return;
        if (!trRes.success) {
          setError(trRes.error.message);
          return;
        }
        setError(null);
        setTransfers(trRes.data);
        if (empRes.success) setEmployees(empRes.data);
        if (brRes.success) setBranches(brRes.data);
        if (dpRes.success) setDepartments(dpRes.data);
        if (tmRes.success) setTeams(tmRes.data);
        if (dsRes.success) setDesignations(dsRes.data);
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Failed to load transfers"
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

  async function handleSubmitTransfer(e: React.FormEvent) {
    e.preventDefault();
    setIsSaving(true);
    try {
      const res = await createEmployeeTransfer({
        employeeId,
        toBranchId: toBranchId || null,
        toDepartmentId: toDeptId || null,
        toTeamId: toTeamId || null,
        toDesignationId: toDesigId || null,
        toManagerId: toMgrId || null,
        effectiveDate,
        reason,
      });
      if (!res.success) {
        toast.error(res.error.message);
        return;
      }
      toast.success("Organizational transfer recorded while preserving history");
      setFormOpen(false);
      triggerReload();
    } finally {
      setIsSaving(false);
    }
  }

  if (isLoading) return <LoadingState variant="page" />;
  if (error) return <ErrorState description={error} onRetry={triggerReload} />;

  const columns: DataTableColumn<EmployeeTransferItem>[] = [
    {
      key: "emp",
      header: "Employee",
      cell: (row) => (
        <div>
          <p className="font-semibold text-foreground">
            {row.employee.firstName} {row.employee.lastName}
          </p>
          <p className="text-xs text-muted-foreground">
            {row.employee.employeeCode} · Eff{" "}
            {new Date(row.effectiveDate).toLocaleDateString()}
          </p>
        </div>
      ),
    },
    {
      key: "changes",
      header: "Organizational Changes",
      cell: (row) => (
        <div className="space-y-0.5 text-xs">
          {row.toBranch ? (
            <p>
              Branch: {row.fromBranch?.name ?? "—"} →{" "}
              <strong>{row.toBranch.name}</strong>
            </p>
          ) : null}
          {row.toDepartment ? (
            <p>
              Department: {row.fromDepartment?.name ?? "—"} →{" "}
              <strong>{row.toDepartment.name}</strong>
            </p>
          ) : null}
          {row.toTeam ? (
            <p>
              Team: {row.fromTeam?.name ?? "—"} →{" "}
              <strong>{row.toTeam.name}</strong>
            </p>
          ) : null}
          {row.toDesignation ? (
            <p>
              Designation: {row.fromDesignation?.title ?? "—"} →{" "}
              <strong>{row.toDesignation.title}</strong>
            </p>
          ) : null}
          {row.toManager ? (
            <p>
              Manager: {row.fromManager?.firstName ?? "—"} →{" "}
              <strong>
                {row.toManager.firstName} {row.toManager.lastName}
              </strong>
            </p>
          ) : null}
        </div>
      ),
    },
    {
      key: "reason",
      header: "Reason",
      cell: (row) => (
        <span className="line-clamp-2 max-w-xs text-xs text-muted-foreground">
          {row.reason}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      cell: (row) => (
        <Badge
          variant={
            row.status === "APPLIED" || row.status === "APPROVED"
              ? "success"
              : row.status === "REJECTED"
                ? "destructive"
                : "warning"
          }
        >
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
                void reviewEmployeeTransfer(row.id, {
                  decision: "approve",
                }).then(() => triggerReload())
              }
            >
              <Check className="h-3.5 w-3.5 text-emerald-600" />
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() =>
                void reviewEmployeeTransfer(row.id, {
                  decision: "reject",
                }).then(() => triggerReload())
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
        title="Employee Organizational Transfers & History"
        description="Execute multi-step employee transfers across branches, departments, teams, designations & reporting managers without altering finalized payroll or historical attendance/leaves."
        actions={
          isAdmin ? (
            <Button
              onClick={() => {
                setEmployeeId(employees[0]?.id ?? "");
                setToBranchId("");
                setToDeptId("");
                setToTeamId("");
                setToDesigId("");
                setToMgrId("");
                setReason("");
                setFormOpen(true);
              }}
            >
              <Plus className="mr-2 h-4 w-4" />
              Initiate Transfer
            </Button>
          ) : undefined
        }
      />

      <DataTable
        columns={columns}
        data={transfers}
        keyExtractor={(t) => t.id}
        emptyTitle="No organizational transfers recorded yet"
        emptyDescription="Initiate a transfer to move an employee while preserving complete historical audit trail."
      />

      <FormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        title="Employee Organizational Transfer"
        description="Leave fields unchanged if you do not wish to modify that dimension."
        maxWidthClassName="sm:max-w-2xl"
        onSubmit={handleSubmitTransfer}
        isSubmitting={isSaving}
      >
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label>Employee *</Label>
            <select
              required
              className={SELECT_CLASS}
              value={employeeId}
              onChange={(e) => setEmployeeId(e.target.value)}
            >
              <option value="">Select employee</option>
              {employees.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.firstName} {e.lastName} ({e.employeeCode})
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label>Effective Date *</Label>
            <Input
              type="date"
              required
              value={effectiveDate}
              onChange={(e) => setEffectiveDate(e.target.value)}
            />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label>Target Branch</Label>
            <select
              className={SELECT_CLASS}
              value={toBranchId}
              onChange={(e) => setToBranchId(e.target.value)}
            >
              <option value="">No Change</option>
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label>Target Department</Label>
            <select
              className={SELECT_CLASS}
              value={toDeptId}
              onChange={(e) => setToDeptId(e.target.value)}
            >
              <option value="">No Change</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-3">
          <div className="space-y-1.5">
            <Label>Target Team</Label>
            <select
              className={SELECT_CLASS}
              value={toTeamId}
              onChange={(e) => setToTeamId(e.target.value)}
            >
              <option value="">No Change</option>
              {teams.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label>New Designation</Label>
            <select
              className={SELECT_CLASS}
              value={toDesigId}
              onChange={(e) => setToDesigId(e.target.value)}
            >
              <option value="">No Change</option>
              {designations.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.title}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label>New Primary Manager</Label>
            <select
              className={SELECT_CLASS}
              value={toMgrId}
              onChange={(e) => setToMgrId(e.target.value)}
            >
              <option value="">No Change</option>
              {employees
                .filter((e) => e.id !== employeeId)
                .map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.firstName} {e.lastName}
                  </option>
                ))}
            </select>
          </div>
        </div>
        <div className="space-y-1.5">
          <Label>Reason for Transfer *</Label>
          <Input
            required
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Promotion / Office relocation / Project realignment"
          />
        </div>
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <ArrowLeftRight className="h-3.5 w-3.5 text-primary" />
          Historical attendance, leaves, and finalized payslips are never modified by transfer.
        </p>
      </FormDialog>
    </div>
  );
}
