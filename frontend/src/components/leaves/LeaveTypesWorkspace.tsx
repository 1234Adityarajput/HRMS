"use client";

import * as React from "react";
import { Edit, Plus, Power, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DataTable, type DataTableColumn } from "@/components/shared/DataTable";
import { ErrorState } from "@/components/shared/ErrorState";
import { FilterBar } from "@/components/shared/FilterBar";
import { FormDialog } from "@/components/shared/FormDialog";
import { useDebounce } from "@/hooks/use-debounce";
import { PageHeader } from "@/layouts/PageHeader";
import { leaveTypeFormSchema } from "@/lib/validators";
import {
  createLeaveType,
  fetchDepartments,
  fetchLeaveTypes,
  seedStandardLeaveTypes,
  toggleLeaveTypeStatus,
  updateLeaveType,
} from "@/services/hrms.service";
import type { ApiPaginationMeta } from "@/types/api";
import type {
  DepartmentSummary,
  EmploymentType,
  Gender,
  LeaveTypeItem,
} from "@/types/hrms";

const EMP_TYPES: EmploymentType[] = [
  "FULL_TIME",
  "PART_TIME",
  "CONTRACT",
  "INTERN",
  "CONSULTANT",
];
const GENDERS: Gender[] = [
  "MALE",
  "FEMALE",
  "NON_BINARY",
  "PREFER_NOT_TO_SAY",
];

const DEFAULT_FORM = {
  name: "",
  code: "",
  description: "",
  isPaid: true,
  maxAnnualAllocation: 12,
  monthlyAccrualDays: 0,
  carryForwardAllowed: false,
  maxCarryForwardDays: 0,
  encashmentAllowed: false,
  minNoticeDays: 0,
  maxConsecutiveDays: "" as string | number,
  halfDayAllowed: true,
  negativeBalanceAllowed: false,
  requiresDocument: false,
  applicableEmploymentTypes: [] as EmploymentType[],
  applicableDepartmentIds: [] as string[],
  applicableGenders: [] as Gender[],
};

export function LeaveTypesWorkspace() {
  const [items, setItems] = React.useState<LeaveTypeItem[]>([]);
  const [departments, setDepartments] = React.useState<DepartmentSummary[]>([]);
  const [pagination, setPagination] = React.useState<ApiPaginationMeta>();
  const [search, setSearch] = React.useState("");
  const debouncedSearch = useDebounce(search, 300);
  const [activeFilter, setActiveFilter] = React.useState("");
  const [page, setPage] = React.useState(1);

  const [formOpen, setFormOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<LeaveTypeItem | null>(null);
  const [formState, setFormState] = React.useState(DEFAULT_FORM);
  const [saving, setSaving] = React.useState(false);
  const [seeding, setSeeding] = React.useState(false);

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
        const [res, deptRes] = await Promise.all([
          fetchLeaveTypes({
            page,
            pageSize: 20,
            search: debouncedSearch || undefined,
            isActive: activeFilter || undefined,
          }),
          fetchDepartments({ pageSize: 50, isActive: true }),
        ]);
        if (cancelled) return;
        if (!res.success) {
          setError(res.error.message ?? "Failed to load leave types");
          return;
        }
        setItems(res.data);
        setPagination(res.meta?.pagination);
        if (deptRes.success) setDepartments(deptRes.data);
        setError(null);
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Failed to load leave types"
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
  }, [page, debouncedSearch, activeFilter, reloadKey]);

  function openCreate() {
    setEditing(null);
    setFormState(DEFAULT_FORM);
    setFormOpen(true);
  }

  function openEdit(lt: LeaveTypeItem) {
    setEditing(lt);
    setFormState({
      name: lt.name,
      code: lt.code,
      description: lt.description ?? "",
      isPaid: lt.isPaid,
      maxAnnualAllocation: Number(lt.maxAnnualAllocation),
      monthlyAccrualDays: Number(lt.monthlyAccrualDays),
      carryForwardAllowed: lt.carryForwardAllowed,
      maxCarryForwardDays: Number(lt.maxCarryForwardDays),
      encashmentAllowed: lt.encashmentAllowed,
      minNoticeDays: lt.minNoticeDays,
      maxConsecutiveDays: lt.maxConsecutiveDays ?? "",
      halfDayAllowed: lt.halfDayAllowed,
      negativeBalanceAllowed: lt.negativeBalanceAllowed,
      requiresDocument: lt.requiresDocument,
      applicableEmploymentTypes: lt.applicableEmploymentTypes,
      applicableDepartmentIds: lt.applicableDepartmentIds,
      applicableGenders: lt.applicableGenders,
    });
    setFormOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    const maxConsec =
      formState.maxConsecutiveDays === ""
        ? null
        : Number(formState.maxConsecutiveDays);

    const parsed = leaveTypeFormSchema.safeParse({
      ...formState,
      maxConsecutiveDays: maxConsec,
    });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Invalid leave type");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        ...parsed.data,
        applicableEmploymentTypes: formState.applicableEmploymentTypes,
        applicableDepartmentIds: formState.applicableDepartmentIds,
        applicableGenders: formState.applicableGenders,
      };
      const res = editing
        ? await updateLeaveType(editing.id, payload)
        : await createLeaveType(payload);

      if (!res.success) {
        toast.error(res.error.message ?? "Could not save leave type");
        return;
      }
      toast.success(editing ? "Leave type updated" : "Leave type created");
      setFormOpen(false);
      triggerReload();
    } finally {
      setSaving(false);
    }
  }

  async function handleToggle(lt: LeaveTypeItem) {
    const res = await toggleLeaveTypeStatus(lt.id, !lt.isActive);
    if (!res.success) {
      toast.error(res.error.message ?? "Could not change status");
      return;
    }
    toast.success(`${lt.name} ${lt.isActive ? "deactivated" : "activated"}`);
    triggerReload();
  }

  async function handleSeed() {
    setSeeding(true);
    try {
      const res = await seedStandardLeaveTypes();
      if (!res.success) {
        toast.error(res.error.message ?? "Could not add templates");
        return;
      }
      toast.success(
        `Added ${res.data.createdCount} standard configurable leave type(s)`
      );
      triggerReload();
    } finally {
      setSeeding(false);
    }
  }

  const columns: DataTableColumn<LeaveTypeItem>[] = [
    {
      key: "name",
      header: "Leave Type",
      cell: (lt) => (
        <div>
          <p className="font-medium text-foreground">{lt.name}</p>
          <p className="text-xs text-muted-foreground">{lt.code}</p>
        </div>
      ),
    },
    {
      key: "paid",
      header: "Paid / Allocation",
      cell: (lt) => (
        <div className="text-xs">
          <Badge variant={lt.isPaid ? "outline" : "secondary"}>
            {lt.isPaid ? "Paid" : "Unpaid (LWP)"}
          </Badge>
          <p className="mt-0.5 text-muted-foreground">
            {Number(lt.maxAnnualAllocation)}d/yr • Accrual{" "}
            {Number(lt.monthlyAccrualDays)}d/mo
          </p>
        </div>
      ),
    },
    {
      key: "rules",
      header: "Rules",
      cell: (lt) => (
        <div className="text-xs text-muted-foreground">
          <p>
            Notice: {lt.minNoticeDays}d • Half-day:{" "}
            {lt.halfDayAllowed ? "Yes" : "No"}
          </p>
          <p>
            Carry Fwd:{" "}
            {lt.carryForwardAllowed ? `${lt.maxCarryForwardDays}d` : "No"} •
            Doc: {lt.requiresDocument ? "Required" : "Optional"}
          </p>
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      cell: (lt) => (
        <Badge variant={lt.isActive ? "success" : "secondary"}>
          {lt.isActive ? "Active" : "Inactive"}
        </Badge>
      ),
    },
    {
      key: "actions",
      header: "",
      className: "text-right",
      cell: (lt) => (
        <div className="flex justify-end gap-1">
          <Button variant="ghost" size="sm" onClick={() => openEdit(lt)}>
            <Edit className="size-4" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => void handleToggle(lt)}
            title={lt.isActive ? "Deactivate" : "Activate"}
          >
            <Power className="size-4" />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Leave Types Configuration"
        description="Configure paid, unpaid, accrual, carry-forward, notice, and eligibility rules per leave category."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={seeding}
              onClick={() => void handleSeed()}
            >
              <Sparkles className="size-4 text-primary" />
              {seeding ? "Adding..." : "Load Standard Templates"}
            </Button>
            <Button size="sm" onClick={openCreate}>
              <Plus className="size-4" />
              New Leave Type
            </Button>
          </div>
        }
      />

      <FilterBar
        search={search}
        onSearchChange={(v) => {
          setIsLoading(true);
          setSearch(v);
          setPage(1);
        }}
        searchPlaceholder="Search leave name or code..."
        hasActiveFilters={Boolean(search || activeFilter)}
        onReset={() => {
          setIsLoading(true);
          setSearch("");
          setActiveFilter("");
          setPage(1);
        }}
      >
        <select
          value={activeFilter}
          onChange={(e) => {
            setIsLoading(true);
            setActiveFilter(e.target.value);
            setPage(1);
          }}
          className="h-9 rounded-lg border border-input bg-card px-2.5 text-xs"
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
          data={items}
          keyExtractor={(lt) => lt.id}
          isLoading={isLoading}
          pagination={pagination}
          onPageChange={(next) => {
            setIsLoading(true);
            setPage(next);
          }}
          emptyTitle="No leave types configured"
          emptyDescription="Create custom leave types or load standard configurable templates."
          emptyAction={
            <Button size="sm" onClick={() => void handleSeed()}>
              Load Standard Templates
            </Button>
          }
        />
      )}

      <FormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        title={editing ? `Edit ${editing.name}` : "Create Leave Type"}
        description="Leave entitlements are fully configurable and linked to policies."
        submitLabel={editing ? "Update Leave Type" : "Create Leave Type"}
        isSubmitting={saving}
        onSubmit={handleSave}
        maxWidthClassName="sm:max-w-2xl"
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label>Leave Name</Label>
            <Input
              value={formState.name}
              onChange={(e) =>
                setFormState((f) => ({ ...f, name: e.target.value }))
              }
              placeholder="e.g. Casual Leave"
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label>Code</Label>
            <Input
              value={formState.code}
              onChange={(e) =>
                setFormState((f) => ({
                  ...f,
                  code: e.target.value.toUpperCase(),
                }))
              }
              placeholder="CL"
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label>Default Annual Allocation (days)</Label>
            <Input
              type="number"
              step="0.5"
              value={formState.maxAnnualAllocation}
              onChange={(e) =>
                setFormState((f) => ({
                  ...f,
                  maxAnnualAllocation: Number(e.target.value),
                }))
              }
            />
          </div>
          <div className="space-y-1.5">
            <Label>Monthly Accrual (days/mo)</Label>
            <Input
              type="number"
              step="0.25"
              value={formState.monthlyAccrualDays}
              onChange={(e) =>
                setFormState((f) => ({
                  ...f,
                  monthlyAccrualDays: Number(e.target.value),
                }))
              }
            />
          </div>
          <div className="space-y-1.5">
            <Label>Min Notice Period (days)</Label>
            <Input
              type="number"
              value={formState.minNoticeDays}
              onChange={(e) =>
                setFormState((f) => ({
                  ...f,
                  minNoticeDays: Number(e.target.value),
                }))
              }
            />
          </div>
          <div className="space-y-1.5">
            <Label>Max Consecutive Days (optional)</Label>
            <Input
              type="number"
              value={formState.maxConsecutiveDays}
              onChange={(e) =>
                setFormState((f) => ({
                  ...f,
                  maxConsecutiveDays: e.target.value,
                }))
              }
              placeholder="Unlimited"
            />
          </div>
          <div className="space-y-1.5">
            <Label>Max Carry-Forward Balance</Label>
            <Input
              type="number"
              step="0.5"
              disabled={!formState.carryForwardAllowed}
              value={formState.maxCarryForwardDays}
              onChange={(e) =>
                setFormState((f) => ({
                  ...f,
                  maxCarryForwardDays: Number(e.target.value),
                }))
              }
            />
          </div>
          <div className="space-y-1.5">
            <Label>Description</Label>
            <Input
              value={formState.description}
              onChange={(e) =>
                setFormState((f) => ({ ...f, description: e.target.value }))
              }
              placeholder="Policy notes..."
            />
          </div>

          <div className="flex flex-wrap gap-4 sm:col-span-2 pt-1 text-xs">
            {[
              { key: "isPaid", label: "Paid Leave" },
              { key: "carryForwardAllowed", label: "Carry-forward allowed" },
              { key: "encashmentAllowed", label: "Encashment allowed" },
              { key: "halfDayAllowed", label: "Half-day allowed" },
              { key: "negativeBalanceAllowed", label: "Negative balance allowed" },
              { key: "requiresDocument", label: "Requires document" },
            ].map((flag) => (
              <label key={flag.key} className="flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={Boolean(
                    formState[flag.key as keyof typeof formState]
                  )}
                  onChange={(e) =>
                    setFormState((f) => ({
                      ...f,
                      [flag.key]: e.target.checked,
                    }))
                  }
                />
                {flag.label}
              </label>
            ))}
          </div>

          <div className="space-y-1 sm:col-span-2">
            <Label className="text-xs">
              Applicable Employment Types (leave unchecked for all)
            </Label>
            <div className="flex flex-wrap gap-2">
              {EMP_TYPES.map((et) => {
                const checked =
                  formState.applicableEmploymentTypes.includes(et);
                return (
                  <Button
                    key={et}
                    type="button"
                    size="sm"
                    variant={checked ? "default" : "outline"}
                    className="h-7 text-[11px]"
                    onClick={() =>
                      setFormState((f) => ({
                        ...f,
                        applicableEmploymentTypes: checked
                          ? f.applicableEmploymentTypes.filter((x) => x !== et)
                          : [...f.applicableEmploymentTypes, et],
                      }))
                    }
                  >
                    {et.replace("_", " ")}
                  </Button>
                );
              })}
            </div>
          </div>

          {departments.length > 0 ? (
            <div className="space-y-1 sm:col-span-2">
              <Label className="text-xs">
                Applicable Departments (leave unselected for all)
              </Label>
              <div className="flex flex-wrap gap-2">
                {departments.map((d) => {
                  const checked =
                    formState.applicableDepartmentIds.includes(d.id);
                  return (
                    <Button
                      key={d.id}
                      type="button"
                      size="sm"
                      variant={checked ? "default" : "outline"}
                      className="h-7 text-[11px]"
                      onClick={() =>
                        setFormState((f) => ({
                          ...f,
                          applicableDepartmentIds: checked
                            ? f.applicableDepartmentIds.filter((x) => x !== d.id)
                            : [...f.applicableDepartmentIds, d.id],
                        }))
                      }
                    >
                      {d.name}
                    </Button>
                  );
                })}
              </div>
            </div>
          ) : null}

          <div className="space-y-1 sm:col-span-2">
            <Label className="text-xs">
              Gender Eligibility (optional; unselected for all)
            </Label>
            <div className="flex flex-wrap gap-2">
              {GENDERS.map((g) => {
                const checked = formState.applicableGenders.includes(g);
                return (
                  <Button
                    key={g}
                    type="button"
                    size="sm"
                    variant={checked ? "default" : "outline"}
                    className="h-7 text-[11px]"
                    onClick={() =>
                      setFormState((f) => ({
                        ...f,
                        applicableGenders: checked
                          ? f.applicableGenders.filter((x) => x !== g)
                          : [...f.applicableGenders, g],
                      }))
                    }
                  >
                    {g.replace(/_/g, " ")}
                  </Button>
                );
              })}
            </div>
          </div>
        </div>
      </FormDialog>
    </div>
  );
}
