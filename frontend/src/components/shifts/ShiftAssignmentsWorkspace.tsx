"use client";
import { isFullAccessRole } from "@/types/auth";

import * as React from "react";
import { CalendarCheck, Edit, History, Plus } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
import { FilterBar } from "@/components/shared/FilterBar";
import { FormDialog } from "@/components/shared/FormDialog";
import {
  formatDateDisplay,
  formatShiftTypeLabel,
} from "@/components/attendance/attendance-formatters";
import { PageHeader } from "@/layouts/PageHeader";
import {
  assignShift,
  fetchDepartments,
  fetchEmployeeShift,
  fetchEmployees,
  fetchShifts,
  fetchTeamShifts,
  updateShiftAssignment,
} from "@/services/hrms.service";
import type { AuthenticatedUser } from "@/types/auth";
import type {
  DepartmentSummary,
  EmployeeSummary,
  ShiftAssignmentItem,
  ShiftItem,
} from "@/types/hrms";

const SELECT_CLS =
  "flex h-9 w-full rounded-lg border border-input bg-card px-3 py-1.5 text-sm text-foreground outline-none focus-visible:border-ring";

export function ShiftAssignmentsWorkspace({
  user,
}: {
  user: AuthenticatedUser;
}) {
  const isAdmin = isFullAccessRole(user.role);
  const [assignments, setAssignments] = React.useState<ShiftAssignmentItem[]>(
    []
  );
  const [shifts, setShifts] = React.useState<ShiftItem[]>([]);
  const [employees, setEmployees] = React.useState<EmployeeSummary[]>([]);
  const [departments, setDepartments] = React.useState<DepartmentSummary[]>([]);

  const [search, setSearch] = React.useState("");
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [reloadKey, setReloadKey] = React.useState(0);

  // Assign modal
  const [assignOpen, setAssignOpen] = React.useState(false);
  const [assignMode, setAssignMode] = React.useState<"employees" | "department">(
    "employees"
  );
  const [selectedEmployeeIds, setSelectedEmployeeIds] = React.useState<
    string[]
  >([]);
  const [selectedDeptId, setSelectedDeptId] = React.useState("");
  const [selectedShiftId, setSelectedShiftId] = React.useState("");
  const [effectiveFrom, setEffectiveFrom] = React.useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [notes, setNotes] = React.useState("");
  const [assignSaving, setAssignSaving] = React.useState(false);

  // Edit / Reassign modal
  const [editTarget, setEditTarget] =
    React.useState<ShiftAssignmentItem | null>(null);
  const [editShiftId, setEditShiftId] = React.useState("");
  const [editDate, setEditDate] = React.useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [editNotes, setEditNotes] = React.useState("");
  const [editSaving, setEditSaving] = React.useState(false);

  // History modal
  const [historyTitle, setHistoryTitle] = React.useState("");
  const [historyItems, setHistoryItems] = React.useState<
    ShiftAssignmentItem[] | null
  >(null);

  const triggerReload = React.useCallback(() => {
    setIsLoading(true);
    setReloadKey((k) => k + 1);
  }, []);

  React.useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const res = await fetchTeamShifts();
        if (cancelled) return;
        if (!res.success) {
          setError(res.error.message ?? "Failed to load shift assignments");
          return;
        }
        setAssignments(res.data);
        setError(null);

        if (isAdmin) {
          const [shiftRes, empRes, deptRes] = await Promise.all([
            fetchShifts({ pageSize: 50, isActive: "true" }),
            fetchEmployees({ pageSize: 100 }),
            fetchDepartments({ pageSize: 50, isActive: true }),
          ]);
          if (cancelled) return;
          if (shiftRes.success && shiftRes.data) {
            setShifts(shiftRes.data);
            setSelectedShiftId((cur) => cur || shiftRes.data?.[0]?.id || "");
          }
          if (empRes.success && empRes.data) setEmployees(empRes.data);
          if (deptRes.success && deptRes.data) setDepartments(deptRes.data);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Failed to load shift assignments"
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
  }, [isAdmin, reloadKey]);

  async function handleAssignSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedShiftId) {
      toast.error("Please select a shift");
      return;
    }
    if (assignMode === "employees" && selectedEmployeeIds.length === 0) {
      toast.error("Select at least one employee");
      return;
    }
    if (assignMode === "department" && !selectedDeptId) {
      toast.error("Select a department");
      return;
    }

    setAssignSaving(true);
    try {
      const res = await assignShift({
        shiftId: selectedShiftId,
        effectiveFrom,
        notes: notes.trim() || undefined,
        ...(assignMode === "employees"
          ? { employeeIds: selectedEmployeeIds }
          : { departmentId: selectedDeptId }),
      });

      if (!res.success) {
        toast.error(res.error?.message ?? "Failed to assign shift");
        return;
      }
      toast.success(
        `Assigned shift to ${res.data.assignedCount} employee(s)`
      );
      setAssignOpen(false);
      setSelectedEmployeeIds([]);
      setNotes("");
      triggerReload();
    } finally {
      setAssignSaving(false);
    }
  }

  async function handleUpdateSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!editTarget || !editShiftId) return;
    setEditSaving(true);
    try {
      const res = await updateShiftAssignment(editTarget.id, {
        shiftId: editShiftId,
        effectiveFrom: editDate,
        notes: editNotes.trim() || undefined,
      });
      if (!res.success) {
        toast.error(res.error?.message ?? "Failed to update assignment");
        return;
      }
      toast.success("Shift updated while preserving prior assignment history");
      setEditTarget(null);
      triggerReload();
    } finally {
      setEditSaving(false);
    }
  }

  async function openHistory(a: ShiftAssignmentItem) {
    if (!a.employee) return;
    const res = await fetchEmployeeShift(a.employee.id);
    if (res.success) {
      setHistoryTitle(
        `${a.employee.firstName} ${a.employee.lastName} (${a.employee.employeeCode})`
      );
      setHistoryItems(res.data.history);
    } else {
      toast.error(res.error.message ?? "Unable to load history");
    }
  }

  const filtered = React.useMemo(() => {
    if (!search.trim()) return assignments;
    const q = search.toLowerCase();
    return assignments.filter((a) => {
      const hay =
        `${a.employee?.firstName ?? ""} ${a.employee?.lastName ?? ""} ${a.employee?.employeeCode ?? ""} ${a.shift.name}`.toLowerCase();
      return hay.includes(q);
    });
  }, [assignments, search]);

  const columns: DataTableColumn<ShiftAssignmentItem>[] = [
    {
      key: "employee",
      header: "Employee",
      cell: (a) =>
        a.employee ? (
          <div>
            <p className="font-medium text-foreground">
              {a.employee.firstName} {a.employee.lastName}
            </p>
            <p className="text-xs text-muted-foreground">
              {a.employee.employeeCode} •{" "}
              {a.employee.department?.name ?? "Unassigned"}
            </p>
          </div>
        ) : (
          "—"
        ),
    },
    {
      key: "shift",
      header: "Assigned Shift",
      cell: (a) => (
        <div>
          <p className="font-medium text-foreground">{a.shift.name}</p>
          <p className="font-mono text-xs text-muted-foreground">
            {a.shift.startTime} – {a.shift.endTime} (
            {formatShiftTypeLabel(a.shift.shiftType)})
          </p>
        </div>
      ),
    },
    {
      key: "effectiveFrom",
      header: "Effective From",
      cell: (a) => formatDateDisplay(a.effectiveFrom),
    },
    {
      key: "status",
      header: "Status",
      cell: (a) => (
        <Badge variant={a.isActive ? "success" : "secondary"}>
          {a.isActive ? "Active" : "Ended"}
        </Badge>
      ),
    },
    {
      key: "actions",
      header: "",
      className: "text-right",
      cell: (a) => (
        <div className="flex justify-end gap-1">
          <Button
            variant="ghost"
            size="sm"
            title="View Shift History"
            onClick={() => void openHistory(a)}
          >
            <History className="size-4" />
          </Button>
          {isAdmin ? (
            <Button
              variant="ghost"
              size="sm"
              title="Reassign Shift"
              onClick={() => {
                setEditTarget(a);
                setEditShiftId(a.shiftId);
                setEditDate(new Date().toISOString().slice(0, 10));
                setEditNotes("");
              }}
            >
              <Edit className="size-4" />
            </Button>
          ) : null}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={isAdmin ? "Shift Assignments" : "Team Shift Schedule"}
        description={
          isAdmin
            ? "Assign shifts individually, in bulk, or across a department while preserving full history."
            : "View active shift schedules for your assigned team members."
        }
        actions={
          isAdmin ? (
            <Button size="sm" onClick={() => setAssignOpen(true)}>
              <Plus className="size-4" />
              Assign Shift
            </Button>
          ) : null
        }
      />

      <FilterBar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Filter by employee or shift name..."
        hasActiveFilters={Boolean(search)}
        onReset={() => setSearch("")}
      />

      {error ? (
        <ErrorState description={error} onRetry={triggerReload} />
      ) : (
        <DataTable
          columns={columns}
          data={filtered}
          keyExtractor={(a) => a.id}
          isLoading={isLoading}
          emptyTitle="No active shift assignments"
          emptyDescription="Assign employees or departments to configured shifts to activate attendance schedules."
          emptyAction={
            isAdmin ? (
              <Button size="sm" onClick={() => setAssignOpen(true)}>
                <CalendarCheck className="size-4" />
                Assign First Shift
              </Button>
            ) : undefined
          }
        />
      )}

      {/* Admin Assign Modal */}
      {isAdmin ? (
        <FormDialog
          open={assignOpen}
          onOpenChange={setAssignOpen}
          title="Assign Shift Schedule"
          description="Assign to selected employees or an entire department. Existing active schedules are archived automatically."
          submitLabel="Confirm Assignment"
          isSubmitting={assignSaving}
          onSubmit={handleAssignSubmit}
          maxWidthClassName="sm:max-w-2xl"
        >
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                variant={assignMode === "employees" ? "default" : "outline"}
                onClick={() => setAssignMode("employees")}
              >
                Select Employees
              </Button>
              <Button
                type="button"
                variant={assignMode === "department" ? "default" : "outline"}
                onClick={() => setAssignMode("department")}
              >
                By Department
              </Button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Target Shift</Label>
                <select
                  className={SELECT_CLS}
                  value={selectedShiftId}
                  onChange={(e) => setSelectedShiftId(e.target.value)}
                  required
                >
                  <option value="">Select shift...</option>
                  {shifts.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.startTime} - {s.endTime})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <Label>Effective Date</Label>
                <Input
                  type="date"
                  value={effectiveFrom}
                  onChange={(e) => setEffectiveFrom(e.target.value)}
                  required
                />
              </div>
            </div>

            {assignMode === "employees" ? (
              <div className="space-y-1.5">
                <Label>
                  Employees ({selectedEmployeeIds.length} selected)
                </Label>
                <div className="max-h-48 space-y-1 overflow-y-auto rounded-lg border border-border p-2">
                  {employees.map((emp) => {
                    const checked = selectedEmployeeIds.includes(emp.id);
                    return (
                      <label
                        key={emp.id}
                        className="flex cursor-pointer items-center justify-between rounded px-2 py-1.5 text-xs hover:bg-muted/50"
                      >
                        <span>
                          <span className="font-medium">
                            {emp.firstName} {emp.lastName}
                          </span>{" "}
                          <span className="text-muted-foreground">
                            ({emp.employeeCode})
                          </span>
                        </span>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) =>
                            setSelectedEmployeeIds((ids) =>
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
              </div>
            ) : (
              <div className="space-y-1.5">
                <Label>Department</Label>
                <select
                  className={SELECT_CLS}
                  value={selectedDeptId}
                  onChange={(e) => setSelectedDeptId(e.target.value)}
                  required
                >
                  <option value="">Select department...</option>
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} ({d.code})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="space-y-1.5">
              <Label>Notes (optional)</Label>
              <Input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Reason or rotation cycle notes..."
              />
            </div>
          </div>
        </FormDialog>
      ) : null}

      {/* Reassign / Change Shift Modal */}
      {isAdmin ? (
        <FormDialog
          open={Boolean(editTarget)}
          onOpenChange={(open) => {
            if (!open) setEditTarget(null);
          }}
          title="Change Employee Shift"
          description="Previous shift history is preserved with an automatic effective end date."
          submitLabel="Update Schedule"
          isSubmitting={editSaving}
          onSubmit={handleUpdateSubmit}
        >
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label>New Shift</Label>
              <select
                className={SELECT_CLS}
                value={editShiftId}
                onChange={(e) => setEditShiftId(e.target.value)}
                required
              >
                {shifts.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.startTime} - {s.endTime})
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label>Effective From</Label>
              <Input
                type="date"
                value={editDate}
                onChange={(e) => setEditDate(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label>Notes</Label>
              <Input
                value={editNotes}
                onChange={(e) => setEditNotes(e.target.value)}
                placeholder="Rotation update reason..."
              />
            </div>
          </div>
        </FormDialog>
      ) : null}

      {/* History Dialog */}
      <Dialog
        open={Boolean(historyItems)}
        onOpenChange={(open) => {
          if (!open) setHistoryItems(null);
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Shift Assignment History</DialogTitle>
            <DialogDescription>{historyTitle}</DialogDescription>
          </DialogHeader>
          <div className="max-h-72 space-y-2 overflow-y-auto">
            {(historyItems ?? []).map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between rounded-lg border border-border/70 px-3 py-2 text-xs"
              >
                <div>
                  <p className="font-medium text-foreground">
                    {item.shift.name} ({item.shift.startTime} -{" "}
                    {item.shift.endTime})
                  </p>
                  <p className="text-muted-foreground">
                    {formatDateDisplay(item.effectiveFrom)} →{" "}
                    {item.effectiveTo
                      ? formatDateDisplay(item.effectiveTo)
                      : "Present"}
                  </p>
                </div>
                <Badge variant={item.isActive ? "success" : "secondary"}>
                  {item.isActive ? "Current" : "Past"}
                </Badge>
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
