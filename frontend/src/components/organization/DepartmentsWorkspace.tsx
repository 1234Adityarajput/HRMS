"use client";

import * as React from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Building2, Edit, Eye, Plus, Power, Trash2, Users } from "lucide-react";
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
import { useDebounce } from "@/hooks/use-debounce";
import { PageHeader } from "@/layouts/PageHeader";
import { departmentFormSchema } from "@/lib/validators";
import {
  createDepartment,
  fetchBranches,
  fetchCostCenters,
  fetchDepartmentDetail,
  fetchDepartments,
  fetchEmployees,
  updateDepartment,
  updateDepartmentStatus,
} from "@/services/hrms.service";
import type { ApiPaginationMeta } from "@/types/api";
import type {
  BranchItem,
  CostCenterItem,
  DepartmentDetail,
  DepartmentSummary,
  EmployeeSummary,
} from "@/types/hrms";

type DeptFormValues = z.infer<typeof departmentFormSchema>;

const SELECT_CLASS =
  "flex h-9 w-full rounded-lg border border-input bg-card px-3 py-1.5 text-sm text-foreground outline-none focus-visible:border-ring";

export function DepartmentsWorkspace() {
  const [departments, setDepartments] = React.useState<DepartmentSummary[]>([]);
  const [pagination, setPagination] = React.useState<ApiPaginationMeta>();
  const [branches, setBranches] = React.useState<BranchItem[]>([]);
  const [costCenters, setCostCenters] = React.useState<CostCenterItem[]>([]);
  const [employees, setEmployees] = React.useState<EmployeeSummary[]>([]);
  const [search, setSearch] = React.useState("");
  const debouncedSearch = useDebounce(search, 300);
  const [activeFilter, setActiveFilter] = React.useState<string>("");
  const [page, setPage] = React.useState(1);

  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [reloadKey, setReloadKey] = React.useState(0);

  const [formOpen, setFormOpen] = React.useState(false);
  const [editingDept, setEditingDept] =
    React.useState<DepartmentSummary | null>(null);
  const [detailDept, setDetailDept] = React.useState<DepartmentDetail | null>(
    null
  );
  const [statusTarget, setStatusTarget] =
    React.useState<DepartmentSummary | null>(null);
  const [statusSaving, setStatusSaving] = React.useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<DeptFormValues>({
    resolver: zodResolver(departmentFormSchema),
    defaultValues: {
      name: "",
      code: "",
      description: "",
      branchId: "",
      parentDepartmentId: "",
      headEmployeeId: "",
      costCenterId: "",
      annualBudget: "",
    },
  });

  const loadDepartments = React.useCallback(() => {
    setIsLoading(true);
    setError(null);
    setReloadKey((k) => k + 1);
  }, []);

  React.useEffect(() => {
    let cancelled = false;
    void Promise.all([
      fetchBranches(),
      fetchEmployees({ pageSize: 100, isActive: true }),
      fetchCostCenters(),
    ]).then(([bRes, eRes, ccRes]) => {
      if (cancelled) return;
      if (bRes.success) setBranches(bRes.data);
      if (eRes.success) setEmployees(eRes.data);
      if (ccRes.success) setCostCenters(ccRes.data);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  React.useEffect(() => {
    let cancelled = false;
    async function run() {
      try {
        const res = await fetchDepartments({
          page,
          pageSize: 15,
          search: debouncedSearch || undefined,
          isActive:
            activeFilter === "" ? undefined : activeFilter === "true",
        });
        if (cancelled) return;
        if (!res.success) {
          setError(res.error.message);
        } else {
          setDepartments(res.data);
          setPagination(res.meta?.pagination as ApiPaginationMeta | undefined);
        }
      } catch {
        if (!cancelled) setError("Failed to fetch departments.");
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }
    void run();
    return () => {
      cancelled = true;
    };
  }, [page, debouncedSearch, activeFilter, reloadKey]);

  function openCreate() {
    setEditingDept(null);
    reset({
      name: "",
      code: "",
      description: "",
      branchId: "",
      parentDepartmentId: "",
      headEmployeeId: "",
      costCenterId: "",
      annualBudget: "",
    });
    setFormOpen(true);
  }

  function openEdit(dept: DepartmentSummary) {
    setEditingDept(dept);
    reset({
      name: dept.name,
      code: dept.code,
      description: dept.description ?? "",
      branchId: dept.branch?.id ?? "",
      parentDepartmentId: dept.parentDepartment?.id ?? "",
      headEmployeeId: dept.headEmployee?.id ?? "",
      costCenterId: dept.costCenter?.id ?? "",
      annualBudget: dept.annualBudget ? String(dept.annualBudget) : "",
    });
    setFormOpen(true);
  }

  async function openDetail(deptId: string) {
    const res = await fetchDepartmentDetail(deptId);
    if (!res.success) {
      toast.error("Failed to load department details", {
        description: res.error.message,
      });
      return;
    }
    setDetailDept(res.data);
  }

  async function onSubmit(values: DeptFormValues) {
    const payload = {
      name: values.name,
      code: values.code,
      description: values.description || undefined,
      branchId: values.branchId || null,
      parentDepartmentId: values.parentDepartmentId || null,
      headEmployeeId: values.headEmployeeId || null,
      costCenterId: values.costCenterId || null,
      annualBudget: values.annualBudget ? Number(values.annualBudget) : null,
    };

    const res = editingDept
      ? await updateDepartment(editingDept.id, payload)
      : await createDepartment(payload);

    if (!res.success) {
      toast.error("Save failed", { description: res.error.message });
      return;
    }

    toast.success(
      editingDept ? "Department updated" : "Department created"
    );
    setFormOpen(false);
    void loadDepartments();
  }

  async function handleToggleStatus() {
    if (!statusTarget) return;
    setStatusSaving(true);
    const res = await updateDepartmentStatus(
      statusTarget.id,
      !statusTarget.isActive
    );
    setStatusSaving(false);

    if (!res.success) {
      toast.error("Status change blocked", { description: res.error.message });
      setStatusTarget(null);
      return;
    }

    toast.success(
      statusTarget.isActive
        ? "Department deactivated"
        : "Department activated"
    );
    setStatusTarget(null);
    void loadDepartments();
  }

  const columns: DataTableColumn<DepartmentSummary>[] = [
    {
      key: "name",
      header: "Department",
      cell: (dept) => (
        <div>
          <p className="font-semibold text-foreground">{dept.name}</p>
          <p className="font-mono text-xs text-muted-foreground">{dept.code}</p>
        </div>
      ),
    },
    {
      key: "head",
      header: "Department Head",
      cell: (dept) =>
        dept.headEmployee ? (
          <div className="text-sm">
            <p className="font-medium text-foreground">
              {dept.headEmployee.firstName} {dept.headEmployee.lastName}
            </p>
            <p className="text-xs text-muted-foreground">
              {dept.headEmployee.employeeCode}
            </p>
          </div>
        ) : (
          <span className="text-xs text-muted-foreground">Unassigned</span>
        ),
    },
    {
      key: "count",
      header: "Headcount",
      cell: (dept) => (
        <Badge variant="secondary">
          <Users className="size-3" />
          {dept._count.employees} active
        </Badge>
      ),
    },
    {
      key: "status",
      header: "Status",
      cell: (dept) => (
        <Badge variant={dept.isActive ? "success" : "destructive"}>
          {dept.isActive ? "Active" : "Inactive"}
        </Badge>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      className: "text-right",
      cell: (dept) => (
        <div className="flex items-center justify-end gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void openDetail(dept.id)}
          >
            <Eye className="size-3.5" />
            View
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => openEdit(dept)}
            aria-label="Edit department"
          >
            <Edit className="size-3.5" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setStatusTarget(dept)}
            aria-label="Toggle department status"
          >
            <Power className="size-3.5" />
          </Button>
          <Button
            size="sm"
            variant="ghost"
            className="text-destructive hover:text-destructive"
            title="Delete department"
            onClick={async () => {
              const res = await fetch(`/api/departments/${dept.id}`, {
                method: "DELETE",
                credentials: "include",
              });
              if (res.ok) window.location.reload();
            }}
          >
            <Trash2 className="size-3.5" />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Departments"
        description="Manage organizational departments, department heads, and active status"
        badge={
          <Badge variant="default">
            <Building2 className="size-3" />
            {pagination?.totalItems ?? departments.length} Departments
          </Badge>
        }
        actions={
          <Button type="button" onClick={openCreate}>
            <Plus className="size-4" />
            Add Department
          </Button>
        }
      />

      <FilterBar
        search={search}
        onSearchChange={(val) => {
          setSearch(val);
          setPage(1);
        }}
        searchPlaceholder="Search department name or code..."
        hasActiveFilters={Boolean(search || activeFilter)}
        onReset={() => {
          setSearch("");
          setActiveFilter("");
          setPage(1);
        }}
      >
        <select
          aria-label="Filter by department status"
          value={activeFilter}
          onChange={(e) => {
            setActiveFilter(e.target.value);
            setPage(1);
          }}
          className="h-9 rounded-lg border border-input bg-card px-2.5 text-xs text-foreground outline-none"
        >
          <option value="">All Statuses</option>
          <option value="true">Active Only</option>
          <option value="false">Inactive Only</option>
        </select>
      </FilterBar>

      {error ? (
        <ErrorState
          title="Unable to load departments"
          description={error}
          onRetry={() => void loadDepartments()}
        />
      ) : (
        <DataTable
          columns={columns}
          data={departments}
          keyExtractor={(d) => d.id}
          isLoading={isLoading}
          pagination={pagination}
          onPageChange={setPage}
          emptyTitle="No departments found"
          emptyDescription="Create your first IT department to organize employees."
        />
      )}

      <FormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        title={editingDept ? "Edit Department" : "Create Department"}
        description="Configure department identity, branch, and department head."
        onSubmit={handleSubmit(onSubmit)}
        submitLabel={editingDept ? "Update Department" : "Create Department"}
        isSubmitting={isSubmitting}
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="dept-name">Department Name *</Label>
            <Input id="dept-name" placeholder="Engineering" {...register("name")} />
            {errors.name && (
              <p className="text-xs text-destructive">{errors.name.message}</p>
            )}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="dept-code">Code *</Label>
            <Input id="dept-code" placeholder="ENG" {...register("code")} />
            {errors.code && (
              <p className="text-xs text-destructive">{errors.code.message}</p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="dept-branch">Branch</Label>
            <select
              id="dept-branch"
              className={SELECT_CLASS}
              {...register("branchId")}
            >
              <option value="">Company-wide / All</option>
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="dept-head">Department Head</Label>
            <select
              id="dept-head"
              className={SELECT_CLASS}
              {...register("headEmployeeId")}
            >
              <option value="">Unassigned</option>
              {employees.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.firstName} {e.lastName} ({e.employeeCode})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="space-y-1.5">
            <Label htmlFor="dept-parent">Parent Department</Label>
            <select
              id="dept-parent"
              className={SELECT_CLASS}
              {...register("parentDepartmentId")}
            >
              <option value="">Top-Level Department</option>
              {departments
                .filter((d) => !editingDept || d.id !== editingDept.id)
                .map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} ({d.code})
                  </option>
                ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="dept-cc">Cost Center</Label>
            <select
              id="dept-cc"
              className={SELECT_CLASS}
              {...register("costCenterId")}
            >
              <option value="">None</option>
              {costCenters.map((cc) => (
                <option key={cc.id} value={cc.id}>
                  {cc.code} — {cc.name}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="dept-budget">Annual Budget</Label>
            <Input
              id="dept-budget"
              type="number"
              min="0"
              placeholder="5000000"
              {...register("annualBudget")}
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="dept-desc">Description</Label>
          <textarea
            id="dept-desc"
            rows={3}
            className="flex w-full rounded-lg border border-input bg-card px-3 py-2 text-sm text-foreground outline-none focus-visible:border-ring"
            {...register("description")}
          />
        </div>
      </FormDialog>

      <Dialog
        open={Boolean(detailDept)}
        onOpenChange={(open) => !open && setDetailDept(null)}
      >
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {detailDept?.name} ({detailDept?.code})
            </DialogTitle>
            <DialogDescription>
              {detailDept?.description || "Department roster and designations"}
            </DialogDescription>
          </DialogHeader>
          {detailDept && (
            <div className="space-y-4 text-sm">
              <div className="flex flex-wrap gap-3">
                <Badge variant={detailDept.isActive ? "success" : "destructive"}>
                  {detailDept.isActive ? "Active" : "Inactive"}
                </Badge>
                {detailDept.headEmployee && (
                  <Badge variant="default">
                    Head: {detailDept.headEmployee.firstName}{" "}
                    {detailDept.headEmployee.lastName}
                  </Badge>
                )}
                {detailDept.costCenter && (
                  <Badge variant="outline">
                    Cost Center: {detailDept.costCenter.code}
                  </Badge>
                )}
                {detailDept.parentDepartment && (
                  <Badge variant="secondary">
                    Parent: {detailDept.parentDepartment.name}
                  </Badge>
                )}
              </div>

              {(detailDept.teams?.length ?? 0) > 0 && (
                <div className="space-y-1.5">
                  <p className="font-semibold text-foreground">
                    Teams in Department ({detailDept.teams?.length ?? 0})
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {detailDept.teams?.map((t) => (
                      <Badge key={t.id} variant="secondary">
                        {t.name} ({t._count.members})
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <p className="font-semibold text-foreground">
                  Employees in Department ({detailDept.employees.length})
                </p>
                {detailDept.employees.length === 0 ? (
                  <p className="text-muted-foreground">
                    No employees currently assigned to this department.
                  </p>
                ) : (
                  <div className="divide-y divide-border rounded-lg border border-border">
                    {detailDept.employees.map((emp) => (
                      <Link
                        key={emp.id}
                        href={`/employees/${emp.id}`}
                        className="flex items-center justify-between px-3 py-2.5 hover:bg-muted/40"
                      >
                        <div>
                          <p className="font-medium text-foreground">
                            {emp.firstName} {emp.lastName}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {emp.employeeCode} ·{" "}
                            {emp.designation?.title ?? "No designation"}
                          </p>
                        </div>
                        <Badge variant={emp.isActive ? "success" : "secondary"}>
                          {emp.employmentStatus}
                        </Badge>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(statusTarget)}
        onOpenChange={(open) => !open && setStatusTarget(null)}
        title={
          statusTarget?.isActive
            ? "Deactivate Department"
            : "Activate Department"
        }
        description={
          statusTarget?.isActive
            ? `Deactivating ${statusTarget.name} is blocked if active employees remain assigned.`
            : `Restore ${statusTarget?.name ?? ""} as an active department?`
        }
        confirmLabel={statusTarget?.isActive ? "Deactivate" : "Activate"}
        variant={statusTarget?.isActive ? "destructive" : "default"}
        isLoading={statusSaving}
        onConfirm={handleToggleStatus}
      />
    </div>
  );
}
