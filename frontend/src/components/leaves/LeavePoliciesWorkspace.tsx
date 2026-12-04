"use client";

import * as React from "react";
import { Edit, Plus, ShieldCheck, UserPlus } from "lucide-react";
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
import { ErrorState } from "@/components/shared/ErrorState";
import { FormDialog } from "@/components/shared/FormDialog";
import { LoadingState } from "@/components/shared/LoadingState";
import { formatDateDisplay } from "@/components/attendance/attendance-formatters";
import { PageHeader } from "@/layouts/PageHeader";
import {
  assignLeavePolicy,
  createLeavePolicy,
  fetchDepartments,
  fetchEmployees,
  fetchLeavePolicies,
  fetchLeaveTypes,
  updateLeavePolicy,
} from "@/services/hrms.service";
import type {
  DepartmentSummary,
  EmployeeSummary,
  LeavePolicyItem,
  LeaveTypeItem,
} from "@/types/hrms";

export function LeavePoliciesWorkspace() {
  const [policies, setPolicies] = React.useState<LeavePolicyItem[]>([]);
  const [leaveTypes, setLeaveTypes] = React.useState<LeaveTypeItem[]>([]);
  const [employees, setEmployees] = React.useState<EmployeeSummary[]>([]);
  const [departments, setDepartments] = React.useState<DepartmentSummary[]>([]);

  const [formOpen, setFormOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<LeavePolicyItem | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [policyForm, setPolicyForm] = React.useState({
    name: "",
    code: "",
    description: "",
    effectiveFrom: new Date().toISOString().slice(0, 10),
    excludeWeeklyOffs: true,
    excludeHolidays: true,
    allowPastDateLeave: false,
    maxPastDateDays: 7,
    probationRestricted: false,
    joiningDateEligibilityDays: 0,
    requiresApproval: true,
    reservePendingBalance: true,
    allowApprovedCancellation: true,
    requireCancellationApproval: true,
    allowManagerSelfApproval: false,
    requireEmergencyContact: false,
    isDefault: false,
    rules: [] as Array<{
      leaveTypeId: string;
      annualAllocation: number;
      monthlyAccrual: number;
      carryForwardAllowed: boolean;
      maxCarryForward: number;
      maxAccumulation: number;
      probationAllowed: boolean;
      requiresApproval: boolean;
    }>,
  });

  // Assign modal
  const [assignPolicyTarget, setAssignPolicyTarget] =
    React.useState<LeavePolicyItem | null>(null);
  const [assignMode, setAssignMode] = React.useState<"employees" | "department">(
    "employees"
  );
  const [assignEmpIds, setAssignEmpIds] = React.useState<string[]>([]);
  const [assignDeptId, setAssignDeptId] = React.useState("");
  const [assignEffectiveFrom, setAssignEffectiveFrom] = React.useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [assignNotes, setAssignNotes] = React.useState("");
  const [assignSaving, setAssignSaving] = React.useState(false);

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
        const [polRes, ltRes, empRes, deptRes] = await Promise.all([
          fetchLeavePolicies(),
          fetchLeaveTypes({ pageSize: 50, isActive: "true" }),
          fetchEmployees({ pageSize: 100 }),
          fetchDepartments({ pageSize: 50, isActive: true }),
        ]);
        if (cancelled) return;
        if (!polRes.success) {
          setError(polRes.error.message ?? "Failed to load leave policies");
          return;
        }
        setPolicies(polRes.data);
        if (ltRes.success) setLeaveTypes(ltRes.data);
        if (empRes.success) setEmployees(empRes.data);
        if (deptRes.success) setDepartments(deptRes.data);
        setError(null);
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Failed to load leave policies"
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

  function openCreate() {
    setEditing(null);
    setPolicyForm({
      name: "",
      code: "",
      description: "",
      effectiveFrom: new Date().toISOString().slice(0, 10),
      excludeWeeklyOffs: true,
      excludeHolidays: true,
      allowPastDateLeave: false,
      maxPastDateDays: 7,
      probationRestricted: false,
      joiningDateEligibilityDays: 0,
      requiresApproval: true,
      reservePendingBalance: true,
      allowApprovedCancellation: true,
      requireCancellationApproval: true,
      allowManagerSelfApproval: false,
      requireEmergencyContact: false,
      isDefault: policies.length === 0,
      rules: leaveTypes.map((lt) => ({
        leaveTypeId: lt.id,
        annualAllocation: Number(lt.maxAnnualAllocation),
        monthlyAccrual: Number(lt.monthlyAccrualDays),
        carryForwardAllowed: lt.carryForwardAllowed,
        maxCarryForward: Number(lt.maxCarryForwardDays),
        maxAccumulation: 30,
        probationAllowed: true,
        requiresApproval: true,
      })),
    });
    setFormOpen(true);
  }

  function openEdit(p: LeavePolicyItem) {
    setEditing(p);
    setPolicyForm({
      name: p.name,
      code: p.code,
      description: p.description ?? "",
      effectiveFrom: p.effectiveFrom.slice(0, 10),
      excludeWeeklyOffs: p.excludeWeeklyOffs,
      excludeHolidays: p.excludeHolidays,
      allowPastDateLeave: p.allowPastDateLeave,
      maxPastDateDays: p.maxPastDateDays,
      probationRestricted: p.probationRestricted,
      joiningDateEligibilityDays: p.joiningDateEligibilityDays,
      requiresApproval: p.requiresApproval,
      reservePendingBalance: p.reservePendingBalance,
      allowApprovedCancellation: p.allowApprovedCancellation,
      requireCancellationApproval: p.requireCancellationApproval,
      allowManagerSelfApproval: p.allowManagerSelfApproval,
      requireEmergencyContact: p.requireEmergencyContact,
      isDefault: p.isDefault,
      rules: leaveTypes.map((lt) => {
        const existingRule = p.rules.find((r) => r.leaveTypeId === lt.id);
        return existingRule
          ? {
              leaveTypeId: lt.id,
              annualAllocation: Number(existingRule.annualAllocation),
              monthlyAccrual: Number(existingRule.monthlyAccrual),
              carryForwardAllowed: existingRule.carryForwardAllowed,
              maxCarryForward: Number(existingRule.maxCarryForward),
              maxAccumulation: Number(existingRule.maxAccumulation),
              probationAllowed: existingRule.probationAllowed,
              requiresApproval: existingRule.requiresApproval,
            }
          : {
              leaveTypeId: lt.id,
              annualAllocation: Number(lt.maxAnnualAllocation),
              monthlyAccrual: Number(lt.monthlyAccrualDays),
              carryForwardAllowed: lt.carryForwardAllowed,
              maxCarryForward: Number(lt.maxCarryForwardDays),
              maxAccumulation: 30,
              probationAllowed: true,
              requiresApproval: true,
            };
      }),
    });
    setFormOpen(true);
  }

  async function handleSavePolicy(e: React.FormEvent) {
    e.preventDefault();
    if (policyForm.rules.length === 0) {
      toast.error("Create at least one Leave Type before creating a policy.");
      return;
    }
    setSaving(true);
    try {
      const res = editing
        ? await updateLeavePolicy(editing.id, policyForm)
        : await createLeavePolicy(policyForm);
      if (!res.success) {
        toast.error(res.error.message ?? "Could not save leave policy");
        return;
      }
      toast.success(editing ? "Leave policy updated" : "Leave policy created");
      setFormOpen(false);
      triggerReload();
    } finally {
      setSaving(false);
    }
  }

  async function handleAssignSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!assignPolicyTarget) return;
    setAssignSaving(true);
    try {
      const res = await assignLeavePolicy({
        policyId: assignPolicyTarget.id,
        effectiveFrom: assignEffectiveFrom,
        notes: assignNotes.trim() || undefined,
        ...(assignMode === "employees"
          ? { employeeIds: assignEmpIds }
          : { departmentId: assignDeptId }),
      });
      if (!res.success) {
        toast.error(res.error.message ?? "Could not assign policy");
        return;
      }
      toast.success(
        `Policy assigned (${res.data.assignedCount} assignment(s)) & annual balances synced`
      );
      setAssignPolicyTarget(null);
      setAssignEmpIds([]);
      setAssignNotes("");
      triggerReload();
    } finally {
      setAssignSaving(false);
    }
  }

  if (isLoading && policies.length === 0) {
    return <LoadingState variant="cards" rows={3} />;
  }

  if (error) return <ErrorState description={error} onRetry={triggerReload} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Leave Policies & Assignments"
        description="Configure effective-dated entitlement rules and assign policies to employee groups or departments."
        actions={
          <Button
            size="sm"
            onClick={openCreate}
            disabled={leaveTypes.length === 0}
          >
            <Plus className="size-4" />
            New Leave Policy
          </Button>
        }
      />

      {policies.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            No leave policies configured yet. First ensure Leave Types exist, then click &ldquo;New Leave Policy&rdquo;.
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          {policies.map((p) => (
            <Card key={p.id}>
              <CardHeader>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <CardTitle className="flex items-center gap-2 text-base">
                      <ShieldCheck className="h-4 w-4 text-primary" />
                      {p.name}
                      {p.isDefault ? <Badge>Default</Badge> : null}
                    </CardTitle>
                    <CardDescription>
                      {p.code} • Effective {formatDateDisplay(p.effectiveFrom)}
                    </CardDescription>
                  </div>
                  <div className="flex gap-1.5">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setAssignPolicyTarget(p);
                        setAssignEmpIds([]);
                        setAssignDeptId(departments[0]?.id ?? "");
                      }}
                    >
                      <UserPlus className="size-3.5" />
                      Assign
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => openEdit(p)}
                    >
                      <Edit className="size-4" />
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-3 text-xs">
                <div className="flex flex-wrap gap-1.5">
                  <Badge variant="outline">
                    Weekly offs: {p.excludeWeeklyOffs ? "Excluded" : "Counted"}
                  </Badge>
                  <Badge variant="outline">
                    Holidays: {p.excludeHolidays ? "Excluded" : "Counted"}
                  </Badge>
                  <Badge variant="outline">
                    Cancel Approval:{" "}
                    {p.requireCancellationApproval ? "Required" : "Instant"}
                  </Badge>
                </div>
                <div className="space-y-1">
                  {p.rules.map((r) => (
                    <div
                      key={r.id}
                      className="flex items-center justify-between rounded border border-border/70 px-2.5 py-1.5"
                    >
                      <span className="font-medium">
                        {r.leaveType?.name ?? "Leave"} ({r.leaveType?.code})
                      </span>
                      <span className="text-muted-foreground">
                        {Number(r.annualAllocation)}d/yr • Max accum:{" "}
                        {Number(r.maxAccumulation)}d
                      </span>
                    </div>
                  ))}
                </div>
                <p className="text-muted-foreground">
                  Active assignments: {p.assignments?.length ?? 0}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Create/Edit Policy Dialog */}
      <FormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        title={editing ? `Edit Policy: ${editing.name}` : "Create Leave Policy"}
        description="Configure entitlements, probation/joining rules, and cancellation controls."
        submitLabel={editing ? "Update Policy" : "Create Policy"}
        isSubmitting={saving}
        onSubmit={handleSavePolicy}
        maxWidthClassName="sm:max-w-3xl"
      >
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label>Policy Name</Label>
              <Input
                value={policyForm.name}
                onChange={(e) =>
                  setPolicyForm((f) => ({ ...f, name: e.target.value }))
                }
                placeholder="Standard Full-Time 2026"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label>Policy Code</Label>
              <Input
                value={policyForm.code}
                onChange={(e) =>
                  setPolicyForm((f) => ({
                    ...f,
                    code: e.target.value.toUpperCase(),
                  }))
                }
                placeholder="STD_FT_2026"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label>Effective From</Label>
              <Input
                type="date"
                value={policyForm.effectiveFrom}
                onChange={(e) =>
                  setPolicyForm((f) => ({
                    ...f,
                    effectiveFrom: e.target.value,
                  }))
                }
                required
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Joining Eligibility Wait (days)</Label>
              <Input
                type="number"
                value={policyForm.joiningDateEligibilityDays}
                onChange={(e) =>
                  setPolicyForm((f) => ({
                    ...f,
                    joiningDateEligibilityDays: Number(e.target.value),
                  }))
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label>Max Past-Date Backdating (days)</Label>
              <Input
                type="number"
                disabled={!policyForm.allowPastDateLeave}
                value={policyForm.maxPastDateDays}
                onChange={(e) =>
                  setPolicyForm((f) => ({
                    ...f,
                    maxPastDateDays: Number(e.target.value),
                  }))
                }
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-4 text-xs">
            {[
              { key: "isDefault", label: "Company Default Policy" },
              { key: "excludeWeeklyOffs", label: "Exclude Weekly Offs" },
              { key: "excludeHolidays", label: "Exclude Holidays" },
              { key: "allowPastDateLeave", label: "Allow Past-Date Leave" },
              { key: "probationRestricted", label: "Restrict During Probation" },
              { key: "requiresApproval", label: "Require Approval" },
              { key: "reservePendingBalance", label: "Reserve Pending Balance" },
              { key: "allowApprovedCancellation", label: "Allow Cancellation" },
              { key: "requireCancellationApproval", label: "Cancel Needs Approval" },
              { key: "requireEmergencyContact", label: "Require Emergency Contact" },
            ].map((flag) => (
              <label key={flag.key} className="flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={Boolean(
                    policyForm[flag.key as keyof typeof policyForm]
                  )}
                  onChange={(e) =>
                    setPolicyForm((f) => ({
                      ...f,
                      [flag.key]: e.target.checked,
                    }))
                  }
                />
                {flag.label}
              </label>
            ))}
          </div>

          <div className="space-y-2">
            <Label className="text-xs font-semibold uppercase text-muted-foreground">
              Per-Leave-Type Entitlements
            </Label>
            <div className="max-h-56 space-y-2 overflow-y-auto rounded-lg border border-border p-2.5 text-xs">
              {policyForm.rules.map((rule, idx) => {
                const lt = leaveTypes.find((t) => t.id === rule.leaveTypeId);
                return (
                  <div
                    key={rule.leaveTypeId}
                    className="grid items-center gap-2 rounded border border-border/60 p-2 sm:grid-cols-5"
                  >
                    <span className="font-medium sm:col-span-2">
                      {lt?.name ?? "Leave"} ({lt?.code})
                    </span>
                    <div>
                      <span className="text-[10px] text-muted-foreground">
                        Annual (d)
                      </span>
                      <Input
                        type="number"
                        step="0.5"
                        className="h-7 text-xs"
                        value={rule.annualAllocation}
                        onChange={(e) =>
                          setPolicyForm((f) => ({
                            ...f,
                            rules: f.rules.map((r, i) =>
                              i === idx
                                ? {
                                    ...r,
                                    annualAllocation: Number(e.target.value),
                                  }
                                : r
                            ),
                          }))
                        }
                      />
                    </div>
                    <div>
                      <span className="text-[10px] text-muted-foreground">
                        Max Carry (d)
                      </span>
                      <Input
                        type="number"
                        step="0.5"
                        className="h-7 text-xs"
                        value={rule.maxCarryForward}
                        onChange={(e) =>
                          setPolicyForm((f) => ({
                            ...f,
                            rules: f.rules.map((r, i) =>
                              i === idx
                                ? {
                                    ...r,
                                    maxCarryForward: Number(e.target.value),
                                  }
                                : r
                            ),
                          }))
                        }
                      />
                    </div>
                    <label className="flex items-center gap-1 text-[11px]">
                      <input
                        type="checkbox"
                        checked={rule.probationAllowed}
                        onChange={(e) =>
                          setPolicyForm((f) => ({
                            ...f,
                            rules: f.rules.map((r, i) =>
                              i === idx
                                ? { ...r, probationAllowed: e.target.checked }
                                : r
                            ),
                          }))
                        }
                      />
                      Probation OK
                    </label>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </FormDialog>

      {/* Assign Policy Dialog */}
      <FormDialog
        open={Boolean(assignPolicyTarget)}
        onOpenChange={(open) => {
          if (!open) setAssignPolicyTarget(null);
        }}
        title={`Assign "${assignPolicyTarget?.name ?? ""}"`}
        description="Assign to selected employees or a department. Preserves prior policy assignment history."
        submitLabel="Assign Policy"
        isSubmitting={assignSaving}
        onSubmit={handleAssignSubmit}
      >
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <Button
              type="button"
              variant={assignMode === "employees" ? "default" : "outline"}
              onClick={() => setAssignMode("employees")}
            >
              Employees
            </Button>
            <Button
              type="button"
              variant={assignMode === "department" ? "default" : "outline"}
              onClick={() => setAssignMode("department")}
            >
              Department
            </Button>
          </div>
          <div className="space-y-1.5">
            <Label>Effective Date</Label>
            <Input
              type="date"
              value={assignEffectiveFrom}
              onChange={(e) => setAssignEffectiveFrom(e.target.value)}
              required
            />
          </div>
          {assignMode === "employees" ? (
            <div className="max-h-44 space-y-1 overflow-y-auto rounded border border-border p-2 text-xs">
              {employees.map((emp) => {
                const checked = assignEmpIds.includes(emp.id);
                return (
                  <label
                    key={emp.id}
                    className="flex cursor-pointer items-center justify-between rounded px-2 py-1 hover:bg-muted/50"
                  >
                    <span>
                      {emp.firstName} {emp.lastName} ({emp.employeeCode})
                    </span>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) =>
                        setAssignEmpIds((ids) =>
                          e.target.checked
                            ? [...ids, emp.id]
                            : ids.filter((id) => id !== emp.id)
                        )
                      }
                    />
                  </label>
                );
              })}
            </div>
          ) : (
            <select
              className="flex h-9 w-full rounded-lg border border-input bg-card px-3 py-1.5 text-sm"
              value={assignDeptId}
              onChange={(e) => setAssignDeptId(e.target.value)}
            >
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} ({d.code})
                </option>
              ))}
            </select>
          )}
          <div className="space-y-1.5">
            <Label>Notes (optional)</Label>
            <Input
              value={assignNotes}
              onChange={(e) => setAssignNotes(e.target.value)}
              placeholder="Assignment notes..."
            />
          </div>
        </div>
      </FormDialog>
    </div>
  );
}
