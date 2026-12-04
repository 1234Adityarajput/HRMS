"use client";

import * as React from "react";
import { Edit, Eye, Plus, Power, Timer, Trash2, Users } from "lucide-react";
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
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { DataTable, type DataTableColumn } from "@/components/shared/DataTable";
import { ErrorState } from "@/components/shared/ErrorState";
import { FilterBar } from "@/components/shared/FilterBar";
import { FormDialog } from "@/components/shared/FormDialog";
import {
  WEEKDAY_NAMES,
  formatMinutes,
  formatShiftTypeLabel,
  formatWeeklyOffDays,
} from "@/components/attendance/attendance-formatters";
import { useDebounce } from "@/hooks/use-debounce";
import { PageHeader } from "@/layouts/PageHeader";
import { shiftFormSchema } from "@/lib/validators";
import {
  createShift,
  deleteShift,
  fetchShiftDetail,
  fetchShifts,
  toggleShiftStatus,
  updateShift,
} from "@/services/hrms.service";
import type { ApiPaginationMeta } from "@/types/api";
import type { ShiftItem, ShiftType } from "@/types/hrms";

const SELECT_CLS =
  "flex h-9 w-full rounded-lg border border-input bg-card px-3 py-1.5 text-sm text-foreground outline-none focus-visible:border-ring";

const DEFAULT_FORM = {
  name: "",
  code: "",
  shiftType: "GENERAL" as ShiftType,
  startTime: "09:00",
  endTime: "18:00",
  crossesMidnight: false,
  breakDurationMinutes: 60,
  expectedWorkingMinutes: 480,
  gracePeriodMinutes: 15,
  lateArrivalThresholdMinutes: 15,
  earlyDepartureThresholdMinutes: 15,
  overtimeEligible: true,
  weeklyOffDays: [0, 6] as number[],
  description: "",
};

export function ShiftsWorkspace() {
  const [shifts, setShifts] = React.useState<ShiftItem[]>([]);
  const [pagination, setPagination] = React.useState<ApiPaginationMeta>();
  const [search, setSearch] = React.useState("");
  const debouncedSearch = useDebounce(search, 300);
  const [shiftTypeFilter, setShiftTypeFilter] = React.useState<string>("");
  const [activeFilter, setActiveFilter] = React.useState<string>("");
  const [page, setPage] = React.useState(1);

  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [reloadKey, setReloadKey] = React.useState(0);

  const [formOpen, setFormOpen] = React.useState(false);
  const [editingShift, setEditingShift] = React.useState<ShiftItem | null>(
    null
  );
  const [formState, setFormState] = React.useState(DEFAULT_FORM);
  const [saving, setSaving] = React.useState(false);

  const [detailShift, setDetailShift] = React.useState<ShiftItem | null>(null);
  const [deleteTarget, setDeleteTarget] = React.useState<ShiftItem | null>(
    null
  );
  const [deleting, setDeleting] = React.useState(false);

  const triggerReload = React.useCallback(() => {
    setIsLoading(true);
    setReloadKey((k) => k + 1);
  }, []);

  React.useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const res = await fetchShifts({
          page,
          pageSize: 15,
          search: debouncedSearch || undefined,
          shiftType: (shiftTypeFilter as ShiftType) || undefined,
          isActive: activeFilter || undefined,
        });
        if (cancelled) return;
        if (!res.success) {
          setError(res.error.message ?? "Failed to load shifts");
          return;
        }
        setShifts(res.data);
        setPagination(res.meta?.pagination);
        setError(null);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load shifts");
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [page, debouncedSearch, shiftTypeFilter, activeFilter, reloadKey]);

  function openCreate() {
    setEditingShift(null);
    setFormState(DEFAULT_FORM);
    setFormOpen(true);
  }

  function openEdit(s: ShiftItem) {
    setEditingShift(s);
    setFormState({
      name: s.name,
      code: s.code,
      shiftType: s.shiftType,
      startTime: s.startTime,
      endTime: s.endTime,
      crossesMidnight: s.crossesMidnight,
      breakDurationMinutes: s.breakDurationMinutes,
      expectedWorkingMinutes: s.expectedWorkingMinutes,
      gracePeriodMinutes: s.gracePeriodMinutes,
      lateArrivalThresholdMinutes: s.lateArrivalThresholdMinutes,
      earlyDepartureThresholdMinutes: s.earlyDepartureThresholdMinutes,
      overtimeEligible: s.overtimeEligible,
      weeklyOffDays: s.weeklyOffDays,
      description: s.description ?? "",
    });
    setFormOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    const parsed = shiftFormSchema.safeParse(formState);
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Invalid shift values");
      return;
    }

    setSaving(true);
    try {
      const res = editingShift
        ? await updateShift(editingShift.id, parsed.data)
        : await createShift(parsed.data);

      if (!res.success) {
        toast.error(res.error?.message ?? "Failed to save shift");
        return;
      }
      toast.success(editingShift ? "Shift updated" : "Shift created");
      setFormOpen(false);
      triggerReload();
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleStatus(s: ShiftItem) {
    const res = await toggleShiftStatus(s.id, !s.isActive);
    if (!res.success) {
      toast.error(res.error?.message ?? "Could not change shift status");
      return;
    }
    toast.success(`Shift "${s.name}" ${s.isActive ? "deactivated" : "activated"}`);
    triggerReload();
  }

  async function handleOpenDetail(s: ShiftItem) {
    const res = await fetchShiftDetail(s.id);
    if (res.success) {
      setDetailShift(res.data);
    } else {
      toast.error(res.error.message ?? "Could not load shift details");
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await deleteShift(deleteTarget.id);
      if (!res.success) {
        toast.error(res.error?.message ?? "Cannot delete shift");
        return;
      }
      toast.success(`Shift "${deleteTarget.name}" deleted`);
      setDeleteTarget(null);
      triggerReload();
    } finally {
      setDeleting(false);
    }
  }

  const columns: DataTableColumn<ShiftItem>[] = [
    {
      key: "name",
      header: "Shift",
      cell: (s) => (
        <div>
          <p className="font-medium text-foreground">{s.name}</p>
          <p className="text-xs text-muted-foreground">
            {s.code} • {formatShiftTypeLabel(s.shiftType)}
          </p>
        </div>
      ),
    },
    {
      key: "timings",
      header: "Timings",
      cell: (s) => (
        <div>
          <p className="font-mono text-xs font-medium">
            {s.startTime} → {s.endTime}
          </p>
          {s.crossesMidnight ? (
            <Badge variant="info" className="mt-0.5 text-[10px]">
              Crosses Midnight
            </Badge>
          ) : null}
        </div>
      ),
    },
    {
      key: "rules",
      header: "Rules & Grace",
      cell: (s) => (
        <div className="text-xs text-muted-foreground">
          <p>
            Work {formatMinutes(s.expectedWorkingMinutes)} • Break{" "}
            {s.breakDurationMinutes}m
          </p>
          <p>
            Grace {s.gracePeriodMinutes}m • Weekly off:{" "}
            {formatWeeklyOffDays(s.weeklyOffDays)}
          </p>
        </div>
      ),
    },
    {
      key: "assigned",
      header: "Assigned",
      cell: (s) => (
        <Badge variant="outline" className="gap-1">
          <Users className="h-3 w-3" />
          {s._count?.assignments ?? 0}
        </Badge>
      ),
    },
    {
      key: "status",
      header: "Status",
      cell: (s) => (
        <Badge variant={s.isActive ? "success" : "secondary"}>
          {s.isActive ? "Active" : "Inactive"}
        </Badge>
      ),
    },
    {
      key: "actions",
      header: "",
      className: "text-right",
      cell: (s) => (
        <div className="flex justify-end gap-1">
          <Button
            variant="ghost"
            size="sm"
            title="View Assigned Employees"
            onClick={(e) => {
              e.stopPropagation();
              void handleOpenDetail(s);
            }}
          >
            <Eye className="size-4" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            title="Edit Shift"
            onClick={(e) => {
              e.stopPropagation();
              openEdit(s);
            }}
          >
            <Edit className="size-4" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            title={s.isActive ? "Deactivate" : "Activate"}
            onClick={(e) => {
              e.stopPropagation();
              void handleToggleStatus(s);
            }}
          >
            <Power className="size-4" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="text-destructive"
            title="Delete Shift"
            onClick={(e) => {
              e.stopPropagation();
              setDeleteTarget(s);
            }}
          >
            <Trash2 className="size-4" />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Shift Management"
        description="Configure standard, morning, evening, night, rotational, and flexible shift policies."
        actions={
          <Button size="sm" onClick={openCreate}>
            <Plus className="size-4" />
            New Shift
          </Button>
        }
      />

      <FilterBar
        search={search}
        onSearchChange={(v) => {
          setIsLoading(true);
          setSearch(v);
          setPage(1);
        }}
        searchPlaceholder="Search shift name or code..."
        hasActiveFilters={Boolean(search || shiftTypeFilter || activeFilter)}
        onReset={() => {
          setIsLoading(true);
          setSearch("");
          setShiftTypeFilter("");
          setActiveFilter("");
          setPage(1);
        }}
      >
        <select
          value={shiftTypeFilter}
          onChange={(e) => {
            setIsLoading(true);
            setShiftTypeFilter(e.target.value);
            setPage(1);
          }}
          className="h-9 rounded-lg border border-input bg-card px-2.5 text-xs text-foreground outline-none focus-visible:border-ring"
        >
          <option value="">All shift types</option>
          <option value="GENERAL">General</option>
          <option value="MORNING">Morning</option>
          <option value="EVENING">Evening</option>
          <option value="NIGHT">Night</option>
          <option value="ROTATIONAL">Rotational</option>
          <option value="FLEXIBLE">Flexible</option>
        </select>

        <select
          value={activeFilter}
          onChange={(e) => {
            setIsLoading(true);
            setActiveFilter(e.target.value);
            setPage(1);
          }}
          className="h-9 rounded-lg border border-input bg-card px-2.5 text-xs text-foreground outline-none focus-visible:border-ring"
        >
          <option value="">All statuses</option>
          <option value="true">Active only</option>
          <option value="false">Inactive only</option>
        </select>
      </FilterBar>

      {error ? (
        <ErrorState description={error} onRetry={triggerReload} />
      ) : (
        <DataTable
          columns={columns}
          data={shifts}
          keyExtractor={(s) => s.id}
          isLoading={isLoading}
          pagination={pagination}
          onPageChange={(nextPage) => {
            setIsLoading(true);
            setPage(nextPage);
          }}
          onRowClick={(s) => void handleOpenDetail(s)}
          emptyTitle="No shifts created yet"
          emptyDescription="Create your organization's work shifts to assign schedules and detect punctuality."
          emptyAction={
            <Button size="sm" onClick={openCreate}>
              <Timer className="size-4" />
              Create First Shift
            </Button>
          }
        />
      )}

      {/* Create / Edit Shift Dialog */}
      <FormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        title={editingShift ? `Edit Shift: ${editingShift.name}` : "Create Shift"}
        description="Define shift timings, break allowances, punctuality thresholds, and weekly off days."
        submitLabel={editingShift ? "Update Shift" : "Create Shift"}
        isSubmitting={saving}
        onSubmit={handleSave}
        maxWidthClassName="sm:max-w-2xl"
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label>Shift Name</Label>
            <Input
              value={formState.name}
              onChange={(e) =>
                setFormState((f) => ({ ...f, name: e.target.value }))
              }
              placeholder="e.g. General Day Shift"
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label>Shift Code</Label>
            <Input
              value={formState.code}
              onChange={(e) =>
                setFormState((f) => ({
                  ...f,
                  code: e.target.value.toUpperCase(),
                }))
              }
              placeholder="GEN_DAY"
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label>Shift Type</Label>
            <select
              className={SELECT_CLS}
              value={formState.shiftType}
              onChange={(e) =>
                setFormState((f) => ({
                  ...f,
                  shiftType: e.target.value as ShiftType,
                }))
              }
            >
              <option value="GENERAL">General</option>
              <option value="MORNING">Morning</option>
              <option value="EVENING">Evening</option>
              <option value="NIGHT">Night</option>
              <option value="ROTATIONAL">Rotational</option>
              <option value="FLEXIBLE">Flexible</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1.5">
              <Label>Start (HH:mm)</Label>
              <Input
                type="time"
                value={formState.startTime}
                onChange={(e) =>
                  setFormState((f) => ({ ...f, startTime: e.target.value }))
                }
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label>End (HH:mm)</Label>
              <Input
                type="time"
                value={formState.endTime}
                onChange={(e) =>
                  setFormState((f) => ({ ...f, endTime: e.target.value }))
                }
                required
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Expected Working Minutes</Label>
            <Input
              type="number"
              min={60}
              max={960}
              value={formState.expectedWorkingMinutes}
              onChange={(e) =>
                setFormState((f) => ({
                  ...f,
                  expectedWorkingMinutes: Number(e.target.value),
                }))
              }
            />
          </div>

          <div className="space-y-1.5">
            <Label>Break Allowance (min)</Label>
            <Input
              type="number"
              min={0}
              max={240}
              value={formState.breakDurationMinutes}
              onChange={(e) =>
                setFormState((f) => ({
                  ...f,
                  breakDurationMinutes: Number(e.target.value),
                }))
              }
            />
          </div>

          <div className="space-y-1.5">
            <Label>Grace Period (min)</Label>
            <Input
              type="number"
              min={0}
              max={120}
              value={formState.gracePeriodMinutes}
              onChange={(e) =>
                setFormState((f) => ({
                  ...f,
                  gracePeriodMinutes: Number(e.target.value),
                }))
              }
            />
          </div>

          <div className="space-y-1.5">
            <Label>Early Departure Threshold (min)</Label>
            <Input
              type="number"
              min={0}
              max={120}
              value={formState.earlyDepartureThresholdMinutes}
              onChange={(e) =>
                setFormState((f) => ({
                  ...f,
                  earlyDepartureThresholdMinutes: Number(e.target.value),
                }))
              }
            />
          </div>

          <div className="space-y-1.5 sm:col-span-2">
            <Label>Weekly Off Days</Label>
            <div className="flex flex-wrap gap-2">
              {WEEKDAY_NAMES.map((day, idx) => {
                const active = formState.weeklyOffDays.includes(idx);
                return (
                  <Button
                    key={day}
                    type="button"
                    size="sm"
                    variant={active ? "default" : "outline"}
                    onClick={() =>
                      setFormState((f) => ({
                        ...f,
                        weeklyOffDays: active
                          ? f.weeklyOffDays.filter((d) => d !== idx)
                          : [...f.weeklyOffDays, idx].sort(),
                      }))
                    }
                  >
                    {day}
                  </Button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap gap-5 sm:col-span-2">
            <label className="flex items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={formState.crossesMidnight}
                onChange={(e) =>
                  setFormState((f) => ({
                    ...f,
                    crossesMidnight: e.target.checked,
                  }))
                }
              />
              Shift crosses midnight (night shift)
            </label>
            <label className="flex items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={formState.overtimeEligible}
                onChange={(e) =>
                  setFormState((f) => ({
                    ...f,
                    overtimeEligible: e.target.checked,
                  }))
                }
              />
              Overtime eligible
            </label>
          </div>

          <div className="space-y-1.5 sm:col-span-2">
            <Label>Description (optional)</Label>
            <Input
              value={formState.description}
              onChange={(e) =>
                setFormState((f) => ({ ...f, description: e.target.value }))
              }
              placeholder="Shift guidelines..."
            />
          </div>
        </div>
      </FormDialog>

      {/* Shift Detail & Employee Roster Modal */}
      <Dialog
        open={Boolean(detailShift)}
        onOpenChange={(open) => {
          if (!open) setDetailShift(null);
        }}
      >
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {detailShift?.name} ({detailShift?.code})
            </DialogTitle>
            <DialogDescription>
              {detailShift?.startTime} – {detailShift?.endTime} •{" "}
              {formatMinutes(detailShift?.expectedWorkingMinutes)} expected
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 text-sm">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Currently Assigned Employees (
              {detailShift?.assignments?.length ?? 0})
            </p>
            {!detailShift?.assignments ||
            detailShift.assignments.length === 0 ? (
              <p className="py-6 text-center text-xs text-muted-foreground">
                No employees currently assigned to this shift.
              </p>
            ) : (
              <div className="max-h-64 space-y-2 overflow-y-auto">
                {detailShift.assignments.map((a) => (
                  <div
                    key={a.id}
                    className="flex items-center justify-between rounded-lg border border-border/70 px-3 py-2 text-xs"
                  >
                    <div>
                      <p className="font-medium text-foreground">
                        {a.employee.firstName} {a.employee.lastName}
                      </p>
                      <p className="text-muted-foreground">
                        {a.employee.employeeCode} •{" "}
                        {a.employee.department?.name ?? "No dept"}
                      </p>
                    </div>
                    <Badge variant="outline">
                      Since {a.effectiveFrom.slice(0, 10)}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title={`Delete Shift "${deleteTarget?.name ?? ""}"?`}
        description="Shifts with active assignments or attendance history cannot be deleted; deactivate them instead to preserve audit history."
        confirmLabel="Delete Shift"
        variant="destructive"
        isLoading={deleting}
        onConfirm={handleDelete}
      />
    </div>
  );
}
