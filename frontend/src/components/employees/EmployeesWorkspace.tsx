"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowUpDown, Eye, Plus, Power, Trash2, Users } from "lucide-react";
import { toast } from "sonner";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { GlobalExportButtons } from "@/components/shared/GlobalExportButtons";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { DataTable, type DataTableColumn } from "@/components/shared/DataTable";
import { ErrorState } from "@/components/shared/ErrorState";
import { FilterBar } from "@/components/shared/FilterBar";
import { EmployeeFormDialog } from "@/components/employees/EmployeeFormDialog";
import { useDebounce } from "@/hooks/use-debounce";
import { PageHeader } from "@/layouts/PageHeader";
import {
  fetchBranches,
  fetchDepartments,
  fetchDesignations,
  fetchEmployees,
  updateEmployeeStatus,
} from "@/services/hrms.service";
import { resolveBackendUrl } from "@/services/http-client";
import type { ApiPaginationMeta } from "@/types/api";
import type { AuthenticatedUser } from "@/types/auth";
import type {
  BranchItem,
  DepartmentSummary,
  DesignationSummary,
  EmployeeSummary,
} from "@/types/hrms";

const STATUS_VARIANTS: Record<
  string,
  "success" | "warning" | "info" | "destructive" | "secondary"
> = {
  ACTIVE: "success",
  PROBATION: "info",
  ON_LEAVE: "warning",
  NOTICE_PERIOD: "warning",
  TERMINATED: "destructive",
  RESIGNED: "secondary",
};

const FILTER_SELECT =
  "h-9 rounded-lg border border-input bg-card px-2.5 text-xs text-foreground outline-none focus-visible:border-ring";

export function EmployeesWorkspace({ user }: { user: AuthenticatedUser }) {
  const isAdmin = user.role === "ADMIN";
  const [employees, setEmployees] = React.useState<EmployeeSummary[]>([]);
  const [pagination, setPagination] = React.useState<ApiPaginationMeta>();
  const [departments, setDepartments] = React.useState<DepartmentSummary[]>([]);
  const [designations, setDesignations] = React.useState<DesignationSummary[]>([]);
  const [branches, setBranches] = React.useState<BranchItem[]>([]);
  const [allManagers, setAllManagers] = React.useState<EmployeeSummary[]>([]);

  const [search, setSearch] = React.useState("");
  const debouncedSearch = useDebounce(search, 300);
  const [departmentId, setDepartmentId] = React.useState("");
  const [designationId, setDesignationId] = React.useState("");
  const [managerId, setManagerId] = React.useState("");
  const [status, setStatus] = React.useState("");
  const [sortBy, setSortBy] = React.useState("createdAt");
  const [sortOrder, setSortOrder] = React.useState<"asc" | "desc">("desc");
  const [page, setPage] = React.useState(1);

  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [reloadKey, setReloadKey] = React.useState(0);
  const [addOpen, setAddOpen] = React.useState(false);
  const [statusTarget, setStatusTarget] =
    React.useState<EmployeeSummary | null>(null);
  const [statusSaving, setStatusSaving] = React.useState(false);

  const loadMetadata = React.useCallback(() => {
    void Promise.all([
      fetchDepartments({ pageSize: 100 }),
      fetchDesignations({ pageSize: 100 }),
      fetchBranches(),
      isAdmin
        ? fetchEmployees({ pageSize: 100, isActive: true })
        : Promise.resolve(null),
    ]).then(([deptRes, desigRes, branchRes, mgrRes]) => {
      if (deptRes.success) setDepartments(deptRes.data);
      if (desigRes.success) setDesignations(desigRes.data);
      if (branchRes.success) setBranches(branchRes.data);
      if (mgrRes && mgrRes.success) setAllManagers(mgrRes.data);
    });
  }, [isAdmin]);

  const loadEmployees = React.useCallback(() => {
    setIsLoading(true);
    setError(null);
    setReloadKey((k) => k + 1);
  }, []);

  React.useEffect(() => {
    let cancelled = false;
    void Promise.all([
      fetchDepartments({ pageSize: 100 }),
      fetchDesignations({ pageSize: 100 }),
      fetchBranches(),
      isAdmin
        ? fetchEmployees({ pageSize: 100, isActive: true })
        : Promise.resolve(null),
    ]).then(([deptRes, desigRes, branchRes, mgrRes]) => {
      if (cancelled) return;
      if (deptRes.success) setDepartments(deptRes.data);
      if (desigRes.success) setDesignations(desigRes.data);
      if (branchRes.success) setBranches(branchRes.data);
      if (mgrRes && mgrRes.success) setAllManagers(mgrRes.data);
    });
    return () => {
      cancelled = true;
    };
  }, [isAdmin]);

  React.useEffect(() => {
    let cancelled = false;
    async function run() {
      try {
        const res = await fetchEmployees({
          page,
          pageSize: 15,
          search: debouncedSearch || undefined,
          departmentId: departmentId || undefined,
          designationId: designationId || undefined,
          managerId: managerId || undefined,
          status: status || undefined,
          sortBy,
          sortOrder,
        });
        if (cancelled) return;
        if (!res.success) {
          setError(res.error.message);
        } else {
          setEmployees(res.data);
          setPagination(res.meta?.pagination as ApiPaginationMeta | undefined);
        }
      } catch {
        if (!cancelled) setError("Failed to fetch employee directory.");
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }
    void run();
    return () => {
      cancelled = true;
    };
  }, [
    page,
    debouncedSearch,
    departmentId,
    designationId,
    managerId,
    status,
    sortBy,
    sortOrder,
    reloadKey,
  ]);

  async function handleToggleStatus() {
    if (!statusTarget) return;
    setStatusSaving(true);
    const nextActive = !statusTarget.isActive;
    const res = await updateEmployeeStatus(statusTarget.id, {
      employmentStatus: nextActive ? "ACTIVE" : "RESIGNED",
      isActive: nextActive,
    });
    setStatusSaving(false);

    if (!res.success) {
      toast.error("Failed to update status", {
        description: res.error.message,
      });
      return;
    }

    toast.success(
      nextActive ? "Employee reactivated" : "Employee deactivated"
    );
    setStatusTarget(null);
    void loadEmployees();
  }

  const columns: DataTableColumn<EmployeeSummary>[] = [
    {
      key: "employee",
      header: "Employee",
      cell: (emp) => (
        <div className="flex items-center gap-3">
          <Avatar className="size-9">
            {emp.avatarUrl && (
              <AvatarImage
                src={resolveBackendUrl(emp.avatarUrl)}
                alt={`${emp.firstName} ${emp.lastName}`}
              />
            )}
            <AvatarFallback>
              {emp.firstName[0]}
              {emp.lastName[0]}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0">
            <Link
              href={`/employees/${emp.id}`}
              className="font-semibold text-foreground hover:text-primary hover:underline"
            >
              {emp.firstName} {emp.lastName}
            </Link>
            <p className="text-xs text-muted-foreground">
              <span className="font-mono">{emp.employeeCode}</span> ·{" "}
              {emp.workEmail}
            </p>
          </div>
        </div>
      ),
    },
    {
      key: "department",
      header: "Department & Role",
      cell: (emp) => (
        <div>
          <p className="text-sm font-medium text-foreground">
            {emp.department?.name ?? "Unassigned"}
          </p>
          <p className="text-xs text-muted-foreground">
            {emp.designation?.title ?? "No designation"}
          </p>
        </div>
      ),
    },
    {
      key: "manager",
      header: "Reporting Manager",
      cell: (emp) => {
        const primary =
          emp.managers.find((m) => m.reportingType === "PRIMARY")?.manager ??
          emp.managers[0]?.manager;
        return primary ? (
          <span className="text-sm text-foreground">
            {primary.firstName} {primary.lastName}
          </span>
        ) : (
          <span className="text-xs text-muted-foreground">Not assigned</span>
        );
      },
    },
    {
      key: "status",
      header: "Status",
      cell: (emp) => (
        <div className="flex flex-col gap-1">
          <Badge variant={STATUS_VARIANTS[emp.employmentStatus] ?? "secondary"}>
            {emp.employmentStatus.replace("_", " ")}
          </Badge>
          {emp.user && (
            <span className="text-[11px] text-muted-foreground">
              {emp.user.role.code}
            </span>
          )}
        </div>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      className: "text-right",
      cell: (emp) => (
        <div className="flex items-center justify-end gap-1.5">
          <Button asChild variant="outline" size="sm">
            <Link href={`/employees/${emp.id}`}>
              <Eye className="size-3.5" />
              Profile
            </Link>
          </Button>
          {isAdmin && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setStatusTarget(emp)}
              aria-label={
                emp.isActive ? "Deactivate employee" : "Activate employee"
              }
            >
              <Power className="size-3.5" />
            </Button>
          )}
          {isAdmin && (
            <Button
              size="sm"
              variant="ghost"
              className="text-destructive hover:text-destructive"
              title="Delete employee"
              onClick={async () => {
                const res = await fetch(`/api/employees/${emp.id}`, {
                  method: "DELETE",
                  credentials: "include",
                });
                if (res.ok) window.location.reload();
              }}
            >
              <Trash2 className="size-3.5" />
            </Button>
          )}
        </div>
      ),
    },
  ];

  const hasFilters = Boolean(
    search || departmentId || designationId || managerId || status
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Employee Directory"
        description="Search, filter, and manage corporate employee profiles and accounts"
        badge={
          <Badge variant="default">
            <Users className="size-3" />
            {pagination?.totalItems ?? employees.length} Records
          </Badge>
        }
        actions={
          isAdmin && (
            <div className="flex flex-wrap items-center gap-2">
              <GlobalExportButtons filename="employees" />
              <Button type="button" onClick={() => setAddOpen(true)}>
                <Plus className="size-4" />
                Add Employee
              </Button>
            </div>
          )
        }
      />

      <FilterBar
        search={search}
        onSearchChange={(val) => {
          setSearch(val);
          setPage(1);
        }}
        searchPlaceholder="Search name, code, or official email..."
        hasActiveFilters={hasFilters}
        onReset={() => {
          setSearch("");
          setDepartmentId("");
          setDesignationId("");
          setManagerId("");
          setStatus("");
          setPage(1);
        }}
        actions={
          <div className="flex items-center gap-1.5">
            <select
              aria-label="Sort field"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className={FILTER_SELECT}
            >
              <option value="createdAt">Newest</option>
              <option value="firstName">Name</option>
              <option value="employeeCode">Code</option>
              <option value="joiningDate">Joining Date</option>
            </select>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                setSortOrder((prev) => (prev === "asc" ? "desc" : "asc"))
              }
            >
              <ArrowUpDown className="size-3.5" />
              {sortOrder.toUpperCase()}
            </Button>
          </div>
        }
      >
        <select
          aria-label="Filter by department"
          value={departmentId}
          onChange={(e) => {
            setDepartmentId(e.target.value);
            setPage(1);
          }}
          className={FILTER_SELECT}
        >
          <option value="">All Departments</option>
          {departments.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by designation"
          value={designationId}
          onChange={(e) => {
            setDesignationId(e.target.value);
            setPage(1);
          }}
          className={FILTER_SELECT}
        >
          <option value="">All Designations</option>
          {designations.map((d) => (
            <option key={d.id} value={d.id}>
              {d.title}
            </option>
          ))}
        </select>

        {isAdmin && (
          <select
            aria-label="Filter by manager"
            value={managerId}
            onChange={(e) => {
              setManagerId(e.target.value);
              setPage(1);
            }}
            className={FILTER_SELECT}
          >
            <option value="">All Managers</option>
            {allManagers.map((m) => (
              <option key={m.id} value={m.id}>
                {m.firstName} {m.lastName}
              </option>
            ))}
          </select>
        )}

        <select
          aria-label="Filter by status"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
          className={FILTER_SELECT}
        >
          <option value="">All Statuses</option>
          <option value="ACTIVE">Active</option>
          <option value="PROBATION">Probation</option>
          <option value="ON_LEAVE">On Leave</option>
          <option value="NOTICE_PERIOD">Notice Period</option>
          <option value="RESIGNED">Resigned</option>
          <option value="TERMINATED">Terminated</option>
        </select>
      </FilterBar>

      {error ? (
        <ErrorState
          title="Unable to load employees"
          description={error}
          onRetry={() => void loadEmployees()}
        />
      ) : (
        <DataTable
          columns={columns}
          data={employees}
          keyExtractor={(emp) => emp.id}
          isLoading={isLoading}
          pagination={pagination}
          onPageChange={setPage}
          emptyTitle="No matching employees"
          emptyDescription="Try clearing your filters or add a new employee record."
        />
      )}

      {isAdmin && (
        <EmployeeFormDialog
          open={addOpen}
          onOpenChange={setAddOpen}
          mode="create"
          departments={departments}
          designations={designations}
          branches={branches}
          managers={allManagers}
          onSaved={() => {
            void loadEmployees();
            void loadMetadata();
          }}
        />
      )}

      <ConfirmDialog
        open={Boolean(statusTarget)}
        onOpenChange={(open) => !open && setStatusTarget(null)}
        title={
          statusTarget?.isActive
            ? "Deactivate Employee Account"
            : "Reactivate Employee Account"
        }
        description={
          statusTarget?.isActive
            ? `Deactivating ${statusTarget.firstName} ${statusTarget.lastName} will mark their employment as Resigned and suspend login access.`
            : `Reactivating ${statusTarget?.firstName ?? ""} ${statusTarget?.lastName ?? ""} will restore active status and login access.`
        }
        confirmLabel={statusTarget?.isActive ? "Deactivate" : "Reactivate"}
        variant={statusTarget?.isActive ? "destructive" : "default"}
        isLoading={statusSaving}
        onConfirm={handleToggleStatus}
      />
    </div>
  );
}
