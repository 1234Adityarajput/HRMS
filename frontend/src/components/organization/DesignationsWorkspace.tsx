"use client";

import * as React from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Briefcase, Edit, Eye, Plus, Power, Trash2, Users } from "lucide-react";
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
import { designationFormSchema } from "@/lib/validators";
import {
  createDesignation,
  fetchDepartments,
  fetchDesignationDetail,
  fetchDesignations,
  updateDesignation,
  updateDesignationStatus,
} from "@/services/hrms.service";
import type { ApiPaginationMeta } from "@/types/api";
import type {
  DepartmentSummary,
  DesignationDetail,
  DesignationSummary,
} from "@/types/hrms";

type DesigFormValues = z.input<typeof designationFormSchema>;

const SELECT_CLASS =
  "flex h-9 w-full rounded-lg border border-input bg-card px-3 py-1.5 text-sm text-foreground outline-none focus-visible:border-ring";

export function DesignationsWorkspace() {
  const [designations, setDesignations] = React.useState<DesignationSummary[]>([]);
  const [pagination, setPagination] = React.useState<ApiPaginationMeta>();
  const [departments, setDepartments] = React.useState<DepartmentSummary[]>([]);

  const [search, setSearch] = React.useState("");
  const debouncedSearch = useDebounce(search, 300);
  const [departmentId, setDepartmentId] = React.useState("");
  const [activeFilter, setActiveFilter] = React.useState("");
  const [page, setPage] = React.useState(1);

  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [reloadKey, setReloadKey] = React.useState(0);
  const [formOpen, setFormOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<DesignationSummary | null>(null);
  const [detail, setDetail] = React.useState<DesignationDetail | null>(null);
  const [statusTarget, setStatusTarget] =
    React.useState<DesignationSummary | null>(null);
  const [statusSaving, setStatusSaving] = React.useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<DesigFormValues>({
    resolver: zodResolver(designationFormSchema),
    defaultValues: {
      title: "",
      code: "",
      departmentId: "",
      reportingDesignationId: "",
      employmentCategory: "",
      level: 1,
      description: "",
    },
  });

  const loadDesignations = React.useCallback(() => {
    setIsLoading(true);
    setError(null);
    setReloadKey((k) => k + 1);
  }, []);

  React.useEffect(() => {
    let cancelled = false;
    async function run() {
      try {
        const [res, deptRes] = await Promise.all([
          fetchDesignations({
            page,
            pageSize: 15,
            search: debouncedSearch || undefined,
            departmentId: departmentId || undefined,
            isActive:
              activeFilter === "" ? undefined : activeFilter === "true",
          }),
          fetchDepartments({ pageSize: 100 }),
        ]);
        if (cancelled) return;
        if (deptRes.success) setDepartments(deptRes.data);
        if (!res.success) {
          setError(res.error.message);
        } else {
          setDesignations(res.data);
          setPagination(res.meta?.pagination as ApiPaginationMeta | undefined);
        }
      } catch {
        if (!cancelled) setError("Failed to fetch designations.");
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }
    void run();
    return () => {
      cancelled = true;
    };
  }, [page, debouncedSearch, departmentId, activeFilter, reloadKey]);

  function openCreate() {
    setEditing(null);
    reset({
      title: "",
      code: "",
      departmentId: "",
      reportingDesignationId: "",
      employmentCategory: "",
      level: 1,
      description: "",
    });
    setFormOpen(true);
  }

  function openEdit(item: DesignationSummary) {
    setEditing(item);
    reset({
      title: item.title,
      code: item.code,
      departmentId: item.department?.id ?? "",
      reportingDesignationId: item.reportingDesignation?.id ?? "",
      employmentCategory: item.employmentCategory ?? "",
      level: item.level,
      description: item.description ?? "",
    });
    setFormOpen(true);
  }

  async function openDetail(id: string) {
    const res = await fetchDesignationDetail(id);
    if (!res.success) {
      toast.error("Unable to load designation", {
        description: res.error.message,
      });
      return;
    }
    setDetail(res.data);
  }

  async function onSubmit(values: DesigFormValues) {
    const payload = {
      title: values.title,
      code: values.code,
      departmentId: values.departmentId || null,
      reportingDesignationId: values.reportingDesignationId || null,
      employmentCategory: values.employmentCategory || null,
      level: Number(values.level),
      description: values.description || undefined,
    };

    const res = editing
      ? await updateDesignation(editing.id, payload)
      : await createDesignation(payload);

    if (!res.success) {
      toast.error("Save failed", { description: res.error.message });
      return;
    }

    toast.success(editing ? "Designation updated" : "Designation created");
    setFormOpen(false);
    void loadDesignations();
  }

  async function handleToggleStatus() {
    if (!statusTarget) return;
    setStatusSaving(true);
    const res = await updateDesignationStatus(
      statusTarget.id,
      !statusTarget.isActive
    );
    setStatusSaving(false);

    if (!res.success) {
      toast.error("Status update blocked", { description: res.error.message });
      setStatusTarget(null);
      return;
    }

    toast.success(
      statusTarget.isActive ? "Designation deactivated" : "Designation activated"
    );
    setStatusTarget(null);
    void loadDesignations();
  }

  const columns: DataTableColumn<DesignationSummary>[] = [
    {
      key: "title",
      header: "Designation",
      cell: (item) => (
        <div>
          <p className="font-semibold text-foreground">{item.title}</p>
          <p className="font-mono text-xs text-muted-foreground">{item.code}</p>
        </div>
      ),
    },
    {
      key: "department",
      header: "Department",
      cell: (item) => (
        <span className="text-sm text-foreground">
          {item.department?.name ?? "Global / Any"}
        </span>
      ),
    },
    {
      key: "level",
      header: "Level",
      cell: (item) => <Badge variant="secondary">Level {item.level}</Badge>,
    },
    {
      key: "count",
      header: "Employees",
      cell: (item) => (
        <Badge variant="default">
          <Users className="size-3" />
          {item._count.employees} active
        </Badge>
      ),
    },
    {
      key: "status",
      header: "Status",
      cell: (item) => (
        <Badge variant={item.isActive ? "success" : "destructive"}>
          {item.isActive ? "Active" : "Inactive"}
        </Badge>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      className: "text-right",
      cell: (item) => (
        <div className="flex items-center justify-end gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void openDetail(item.id)}
          >
            <Eye className="size-3.5" />
            View
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => openEdit(item)}
            aria-label="Edit designation"
          >
            <Edit className="size-3.5" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setStatusTarget(item)}
            aria-label="Toggle designation status"
          >
            <Power className="size-3.5" />
          </Button>
          <Button
            size="sm"
            variant="ghost"
            className="text-destructive hover:text-destructive"
            title="Delete designation"
            onClick={async () => {
              const res = await fetch(`/api/designations/${item.id}`, {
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
        title="Designations"
        description="Define job titles, career levels, and department mappings"
        badge={
          <Badge variant="default">
            <Briefcase className="size-3" />
            {pagination?.totalItems ?? designations.length} Roles
          </Badge>
        }
        actions={
          <Button type="button" onClick={openCreate}>
            <Plus className="size-4" />
            Add Designation
          </Button>
        }
      />

      <FilterBar
        search={search}
        onSearchChange={(val) => {
          setSearch(val);
          setPage(1);
        }}
        searchPlaceholder="Search designation title or code..."
        hasActiveFilters={Boolean(search || departmentId || activeFilter)}
        onReset={() => {
          setSearch("");
          setDepartmentId("");
          setActiveFilter("");
          setPage(1);
        }}
      >
        <select
          aria-label="Filter by department"
          value={departmentId}
          onChange={(e) => {
            setDepartmentId(e.target.value);
            setPage(1);
          }}
          className="h-9 rounded-lg border border-input bg-card px-2.5 text-xs text-foreground outline-none"
        >
          <option value="">All Departments</option>
          {departments.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by designation status"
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
          title="Unable to load designations"
          description={error}
          onRetry={() => void loadDesignations()}
        />
      ) : (
        <DataTable
          columns={columns}
          data={designations}
          keyExtractor={(d) => d.id}
          isLoading={isLoading}
          pagination={pagination}
          onPageChange={setPage}
          emptyTitle="No designations found"
          emptyDescription="Create job designations like Senior Software Engineer or Engineering Manager."
        />
      )}

      <FormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        title={editing ? "Edit Designation" : "Create Designation"}
        description="Configure title, unique code, career level, and optional department."
        onSubmit={handleSubmit(onSubmit)}
        submitLabel={editing ? "Update Designation" : "Create Designation"}
        isSubmitting={isSubmitting}
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="desig-title">Title *</Label>
            <Input
              id="desig-title"
              placeholder="Senior Software Engineer"
              {...register("title")}
            />
            {errors.title && (
              <p className="text-xs text-destructive">{errors.title.message}</p>
            )}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="desig-code">Code *</Label>
            <Input id="desig-code" placeholder="SSE" {...register("code")} />
            {errors.code && (
              <p className="text-xs text-destructive">{errors.code.message}</p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="desig-dept">Department (Optional)</Label>
            <select
              id="desig-dept"
              className={SELECT_CLASS}
              {...register("departmentId")}
            >
              <option value="">Global / Cross-Department</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="desig-level">Level (1-20) *</Label>
            <Input
              id="desig-level"
              type="number"
              min="1"
              max="20"
              {...register("level")}
            />
            {errors.level && (
              <p className="text-xs text-destructive">{errors.level.message}</p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="desig-cat">Employment Category</Label>
            <select
              id="desig-cat"
              className={SELECT_CLASS}
              {...register("employmentCategory")}
            >
              <option value="">Any Category</option>
              <option value="FULL_TIME">Full Time</option>
              <option value="PART_TIME">Part Time</option>
              <option value="CONTRACT">Contract</option>
              <option value="INTERN">Intern</option>
              <option value="CONSULTANT">Consultant</option>
            </select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="desig-rep">Reporting Designation</Label>
            <select
              id="desig-rep"
              className={SELECT_CLASS}
              {...register("reportingDesignationId")}
            >
              <option value="">Top Level / None</option>
              {designations
                .filter((d) => !editing || d.id !== editing.id)
                .map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.title} (Level {d.level})
                  </option>
                ))}
            </select>
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="desig-desc">Description</Label>
          <textarea
            id="desig-desc"
            rows={3}
            className="flex w-full rounded-lg border border-input bg-card px-3 py-2 text-sm text-foreground outline-none focus-visible:border-ring"
            {...register("description")}
          />
        </div>
      </FormDialog>

      <Dialog
        open={Boolean(detail)}
        onOpenChange={(open) => !open && setDetail(null)}
      >
        <DialogContent className="max-w-xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {detail?.title} ({detail?.code})
            </DialogTitle>
            <DialogDescription>
              Level {detail?.level} ·{" "}
              {detail?.department?.name ?? "Cross-department"}
            </DialogDescription>
          </DialogHeader>
          {detail && (
            <div className="space-y-3 text-sm">
              <p className="font-semibold text-foreground">
                Assigned Employees ({detail.employees.length})
              </p>
              {detail.employees.length === 0 ? (
                <p className="text-muted-foreground">
                  No employees currently hold this designation.
                </p>
              ) : (
                <div className="divide-y divide-border rounded-lg border border-border">
                  {detail.employees.map((emp) => (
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
                          {emp.department?.name ?? "No department"}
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
          )}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(statusTarget)}
        onOpenChange={(open) => !open && setStatusTarget(null)}
        title={
          statusTarget?.isActive
            ? "Deactivate Designation"
            : "Activate Designation"
        }
        description={
          statusTarget?.isActive
            ? `Deactivating ${statusTarget.title} is blocked if active employees hold this designation.`
            : `Restore ${statusTarget?.title ?? ""} as an active designation?`
        }
        confirmLabel={statusTarget?.isActive ? "Deactivate" : "Activate"}
        variant={statusTarget?.isActive ? "destructive" : "default"}
        isLoading={statusSaving}
        onConfirm={handleToggleStatus}
      />
    </div>
  );
}
