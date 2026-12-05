"use client";

import * as React from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { GitFork, Plus, ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { DataTable, type DataTableColumn } from "@/components/shared/DataTable";
import { ErrorState } from "@/components/shared/ErrorState";
import { FilterBar } from "@/components/shared/FilterBar";
import { FormDialog } from "@/components/shared/FormDialog";
import { PageHeader } from "@/layouts/PageHeader";
import { assignManagerFormSchema } from "@/lib/validators";
import {
  assignManager,
  fetchEmployees,
  fetchManagerTeam,
  updateManagerAssignment,
} from "@/services/hrms.service";
import type { EmployeeSummary, ManagerAssignmentItem } from "@/types/hrms";

type AssignFormValues = z.infer<typeof assignManagerFormSchema>;

const SELECT_CLASS =
  "flex h-9 w-full rounded-lg border border-input bg-card px-3 py-1.5 text-sm text-foreground outline-none focus-visible:border-ring";

export function ManagersWorkspace() {
  const [assignments, setAssignments] = React.useState<ManagerAssignmentItem[]>(
    []
  );
  const [employees, setEmployees] = React.useState<EmployeeSummary[]>([]);
  const [filterManagerId, setFilterManagerId] = React.useState("");
  const [includeHistory, setIncludeHistory] = React.useState(false);
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [reloadKey, setReloadKey] = React.useState(0);
  const [assignOpen, setAssignOpen] = React.useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<AssignFormValues>({
    resolver: zodResolver(assignManagerFormSchema),
    defaultValues: {
      employeeId: "",
      managerId: "",
      reportingType: "PRIMARY",
    },
  });

  const loadData = React.useCallback(() => {
    setIsLoading(true);
    setError(null);
    setReloadKey((k) => k + 1);
  }, []);

  React.useEffect(() => {
    let cancelled = false;
    async function run() {
      try {
        const [assignRes, empRes] = await Promise.all([
          fetchManagerTeam(filterManagerId || undefined, includeHistory),
          fetchEmployees({ pageSize: 100, isActive: true }),
        ]);
        if (cancelled) return;
        if (empRes.success) setEmployees(empRes.data);
        if (!assignRes.success) {
          setError(assignRes.error.message);
        } else {
          setAssignments(assignRes.data);
        }
      } catch {
        if (!cancelled) setError("Failed to fetch reporting hierarchy.");
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }
    void run();
    return () => {
      cancelled = true;
    };
  }, [filterManagerId, includeHistory, reloadKey]);

  async function onSubmit(values: AssignFormValues) {
    const res = await assignManager(values);
    if (!res.success) {
      toast.error("Assignment rejected", { description: res.error.message });
      return;
    }

    toast.success("Reporting manager assigned");
    setAssignOpen(false);
    reset({ employeeId: "", managerId: "", reportingType: "PRIMARY" });
    void loadData();
  }

  async function handleRemoveAssignment(item: ManagerAssignmentItem) {
    const res = await updateManagerAssignment(item.id, {
      managerId: item.manager.id,
      reportingType: item.reportingType,
      isActive: false,
    });
    if (!res.success) {
      toast.error("Failed to remove assignment", {
        description: res.error.message,
      });
      return;
    }
    toast.success("Reporting line deactivated");
    void loadData();
  }

  const columns: DataTableColumn<ManagerAssignmentItem>[] = [
    {
      key: "employee",
      header: "Employee",
      cell: (item) => (
        <div>
          <Link
            href={`/employees/${item.employee.id}`}
            className="font-semibold text-foreground hover:text-primary hover:underline"
          >
            {item.employee.firstName} {item.employee.lastName}
          </Link>
          <p className="text-xs text-muted-foreground">
            {item.employee.employeeCode} ·{" "}
            {item.employee.department?.name ?? "No department"}
          </p>
        </div>
      ),
    },
    {
      key: "manager",
      header: "Reporting Manager",
      cell: (item) => (
        <div>
          <Link
            href={`/employees/${item.manager.id}`}
            className="font-medium text-foreground hover:text-primary hover:underline"
          >
            {item.manager.firstName} {item.manager.lastName}
          </Link>
          <p className="text-xs text-muted-foreground">
            {item.manager.employeeCode} ·{" "}
            {item.manager.designation?.title ?? "Manager"}
          </p>
        </div>
      ),
    },
    {
      key: "type",
      header: "Reporting Type",
      cell: (item) => (
        <Badge
          variant={item.reportingType === "PRIMARY" ? "default" : "secondary"}
        >
          {item.reportingType.replace("_", " ")}
        </Badge>
      ),
    },
    {
      key: "effectiveFrom",
      header: "Effective From",
      cell: (item) => (
        <span className="text-xs text-muted-foreground">
          {new Date(item.effectiveFrom).toLocaleDateString()}
        </span>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      className: "text-right",
      cell: (item) =>
        item.isActive ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => void handleRemoveAssignment(item)}
          >
            Unassign
          </Button>
        ) : (
          <Badge variant="secondary">Historical</Badge>
        ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reporting Hierarchy & Manager Assignments"
        description="Assign or update reporting managers with automated circular-loop prevention"
        badge={
          <Badge variant="default">
            <GitFork className="size-3" />
            {assignments.length} Active Links
          </Badge>
        }
        actions={
          <Button type="button" onClick={() => setAssignOpen(true)}>
            <Plus className="size-4" />
            Assign Manager
          </Button>
        }
      />

      <FilterBar
        hasActiveFilters={Boolean(filterManagerId)}
        onReset={() => setFilterManagerId("")}
      >
        <select
          aria-label="Filter by reporting manager"
          value={filterManagerId}
          onChange={(e) => setFilterManagerId(e.target.value)}
          className="h-9 rounded-lg border border-input bg-card px-2.5 text-xs text-foreground outline-none"
        >
          <option value="">All Managers</option>
          {employees.map((e) => (
            <option key={e.id} value={e.id}>
              {e.firstName} {e.lastName} ({e.employeeCode})
            </option>
          ))}
        </select>
        <label className="flex items-center gap-1.5 text-xs text-foreground">
          <input
            type="checkbox"
            className="h-4 w-4 rounded border-input accent-primary"
            checked={includeHistory}
            onChange={(e) => {
              setIncludeHistory(e.target.checked);
              setIsLoading(true);
            }}
          />
          Include Historical Assignments
        </label>
      </FilterBar>

      {error ? (
        <ErrorState
          title="Unable to load reporting hierarchy"
          description={error}
          onRetry={() => void loadData()}
        />
      ) : (
        <DataTable
          columns={columns}
          data={assignments}
          keyExtractor={(a) => a.id}
          isLoading={isLoading}
          emptyTitle="No manager assignments yet"
          emptyDescription="Assign a primary or dotted-line reporting manager to establish your org chart."
        />
      )}

      <FormDialog
        open={assignOpen}
        onOpenChange={setAssignOpen}
        title="Assign Reporting Manager"
        description="Self-assignments and circular reporting loops are automatically rejected by the backend."
        onSubmit={handleSubmit(onSubmit)}
        submitLabel="Assign Manager"
        isSubmitting={isSubmitting}
      >
        <div className="flex items-start gap-2 rounded-lg border border-indigo-500/20 bg-indigo-500/5 p-3 text-xs text-muted-foreground">
          <ShieldAlert className="mt-0.5 size-4 shrink-0 text-primary" />
          <span>
            Assigning a <strong>PRIMARY</strong> manager automatically archives
            any prior active primary manager for that employee.
          </span>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="assign-emp">Employee *</Label>
          <select
            id="assign-emp"
            className={SELECT_CLASS}
            {...register("employeeId")}
          >
            <option value="">Select employee...</option>
            {employees.map((e) => (
              <option key={e.id} value={e.id}>
                {e.firstName} {e.lastName} ({e.employeeCode})
              </option>
            ))}
          </select>
          {errors.employeeId && (
            <p className="text-xs text-destructive">
              {errors.employeeId.message}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="assign-mgr">Reporting Manager *</Label>
          <select
            id="assign-mgr"
            className={SELECT_CLASS}
            {...register("managerId")}
          >
            <option value="">Select manager...</option>
            {employees.map((e) => (
              <option key={e.id} value={e.id}>
                {e.firstName} {e.lastName} ({e.employeeCode})
              </option>
            ))}
          </select>
          {errors.managerId && (
            <p className="text-xs text-destructive">
              {errors.managerId.message}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="assign-type">Reporting Type</Label>
          <select
            id="assign-type"
            className={SELECT_CLASS}
            {...register("reportingType")}
          >
            <option value="PRIMARY">Primary Manager</option>
            <option value="DOTTED_LINE">Dotted-Line Manager</option>
            <option value="PROJECT">Project Lead</option>
          </select>
        </div>
      </FormDialog>
    </div>
  );
}
