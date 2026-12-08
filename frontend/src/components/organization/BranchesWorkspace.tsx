"use client";

import * as React from "react";
import Link from "next/link";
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
import { FormDialog } from "@/components/shared/FormDialog";
import { LoadingState } from "@/components/shared/LoadingState";
import { PageHeader } from "@/layouts/PageHeader";
import {
  createBranch,
  fetchBranchDetail,
  fetchBranchesFull,
  fetchEmployees,
  updateBranch,
  updateBranchStatus,
} from "@/services/hrms.service";
import type { BranchDetail, BranchItem, EmployeeSummary } from "@/types/hrms";

const SELECT_CLASS =
  "flex h-9 w-full rounded-lg border border-input bg-card px-3 py-1.5 text-sm text-foreground outline-none focus-visible:border-ring";

export function BranchesWorkspace({ isAdmin = false }: { isAdmin?: boolean }) {
  const [branches, setBranches] = React.useState<BranchItem[]>([]);
  const [employees, setEmployees] = React.useState<EmployeeSummary[]>([]);
  const [search, setSearch] = React.useState("");
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [reloadKey, setReloadKey] = React.useState(0);

  const [formOpen, setFormOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<BranchItem | null>(null);
  const [detail, setDetail] = React.useState<BranchDetail | null>(null);
  const [statusTarget, setStatusTarget] = React.useState<BranchItem | null>(null);

  // Form fields
  const [name, setName] = React.useState("");
  const [code, setCode] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [city, setCity] = React.useState("");
  const [stateVal, setStateVal] = React.useState("");
  const [country, setCountry] = React.useState("");
  const [address1, setAddress1] = React.useState("");
  const [managerEmployeeId, setManagerEmployeeId] = React.useState("");
  const [isHeadquarters, setIsHeadquarters] = React.useState(false);
  const [isSaving, setIsSaving] = React.useState(false);

  const triggerReload = React.useCallback(() => {
    setIsLoading(true);
    setReloadKey((k) => k + 1);
  }, []);

  React.useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const [bRes, eRes] = await Promise.all([
          fetchBranchesFull({ pageSize: 100, search: search || undefined }),
          isAdmin
            ? fetchEmployees({ pageSize: 100, isActive: true })
            : Promise.resolve({ success: true as const, data: [] as EmployeeSummary[] }),
        ]);
        if (cancelled) return;
        if (!bRes.success) {
          setError(bRes.error.message);
          return;
        }
        setError(null);
        setBranches(bRes.data);
        if (eRes.success) setEmployees(eRes.data);
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Failed to load branches"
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
  }, [reloadKey, search, isAdmin]);

  function openCreate() {
    setEditing(null);
    setName("");
    setCode("");
    setEmail("");
    setPhone("");
    setCity("");
    setStateVal("");
    setCountry("");
    setAddress1("");
    setManagerEmployeeId("");
    setIsHeadquarters(false);
    setFormOpen(true);
  }

  function openEdit(b: BranchItem) {
    setEditing(b);
    setName(b.name);
    setCode(b.code);
    setEmail(b.email ?? "");
    setPhone(b.phone ?? "");
    setCity(b.city ?? "");
    setStateVal(b.state ?? "");
    setCountry(b.country ?? "");
    setAddress1(b.addressLine1 ?? "");
    setManagerEmployeeId(b.managerEmployee?.id ?? "");
    setIsHeadquarters(b.isHeadquarters);
    setFormOpen(true);
  }

  async function openDetail(id: string) {
    const res = await fetchBranchDetail(id);
    if (!res.success) {
      toast.error(res.error.message);
      return;
    }
    setDetail(res.data);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setIsSaving(true);
    try {
      const payload = {
        name,
        code,
        email: email || null,
        phone: phone || null,
        addressLine1: address1 || null,
        city: city || null,
        state: stateVal || null,
        country: country || null,
        managerEmployeeId: managerEmployeeId || null,
        isHeadquarters,
      };
      const res = editing
        ? await updateBranch(editing.id, payload)
        : await createBranch(payload);
      if (!res.success) {
        toast.error(res.error.message);
        return;
      }
      toast.success(editing ? "Branch updated" : "Branch created");
      setFormOpen(false);
      triggerReload();
    } finally {
      setIsSaving(false);
    }
  }

  async function handleToggleStatus() {
    if (!statusTarget) return;
    setIsSaving(true);
    try {
      const res = await updateBranchStatus(
        statusTarget.id,
        statusTarget.isActive === false
      );
      if (!res.success) {
        toast.error(res.error.message);
        return;
      }
      toast.success("Branch status updated");
      setStatusTarget(null);
      triggerReload();
    } finally {
      setIsSaving(false);
    }
  }

  if (isLoading) return <LoadingState variant="page" />;
  if (error) return <ErrorState description={error} onRetry={triggerReload} />;

  const columns: DataTableColumn<BranchItem>[] = [
    {
      key: "name",
      header: "Branch",
      cell: (row) => (
        <div className="flex items-center gap-2">
          <Building2 className="h-4 w-4 text-primary" />
          <div>
            <div className="flex items-center gap-2">
              <span className="font-semibold text-foreground">{row.name}</span>
              {row.isHeadquarters ? <Badge variant="info">HQ</Badge> : null}
            </div>
            <p className="font-mono text-xs text-muted-foreground">{row.code}</p>
          </div>
        </div>
      ),
    },
    {
      key: "location",
      header: "Location",
      cell: (row) =>
        [row.city, row.state, row.country].filter(Boolean).join(", ") || "—",
    },
    {
      key: "manager",
      header: "Branch Manager",
      cell: (row) =>
        row.managerEmployee
          ? `${row.managerEmployee.firstName} ${row.managerEmployee.lastName} (${row.managerEmployee.employeeCode})`
          : "Unassigned",
    },
    {
      key: "counts",
      header: "Employees / Depts",
      cell: (row) => (
        <div className="flex gap-1.5">
          <Badge variant="secondary">
            <Users className="mr-1 h-3 w-3" />
            {row._count?.employees ?? 0} emp
          </Badge>
          <Badge variant="outline">{row._count?.departments ?? 0} depts</Badge>
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      cell: (row) => (
        <Badge variant={row.isActive !== false ? "success" : "destructive"}>
          {row.isActive !== false ? "Active" : "Inactive"}
        </Badge>
      ),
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
            onClick={() => void openDetail(row.id)}
          >
            <Eye className="mr-1 h-3.5 w-3.5" />
            View
          </Button>
          {isAdmin ? (
            <>
              <Button size="sm" variant="outline" onClick={() => openEdit(row)}>
                <Edit className="h-3.5 w-3.5" />
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setStatusTarget(row)}
              >
                <Power className="h-3.5 w-3.5" />
              </Button>
              <Button
                size="sm"
                variant="ghost"
                className="text-destructive hover:text-destructive"
                title="Delete branch"
                onClick={async () => {
                  const res = await fetch(`/api/branches/${row.id}`, {
                    method: "DELETE",
                    credentials: "include",
                  });
                  if (res.ok) window.location.reload();
                }}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </>
          ) : null}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Branch & Office Location Management"
        description="Manage regional offices, branch managers, linked departments, and active employees."
        actions={
          isAdmin ? (
            <Button onClick={openCreate}>
              <Plus className="mr-2 h-4 w-4" />
              Add Branch
            </Button>
          ) : undefined
        }
      />

      <div className="w-72">
        <Input
          placeholder="Search branch name, code, city..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <DataTable
        columns={columns}
        data={branches}
        keyExtractor={(b) => b.id}
        emptyTitle="No branches found"
      />

      <FormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        title={editing ? "Edit Branch" : "Create Branch"}
        maxWidthClassName="sm:max-w-2xl"
        onSubmit={handleSave}
        isSubmitting={isSaving}
      >
        <div className="grid grid-cols-3 gap-3">
          <div className="col-span-2 space-y-1.5">
            <Label>Branch Name *</Label>
            <Input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Bengaluru Tech Park"
            />
          </div>
          <div className="space-y-1.5">
            <Label>Branch Code *</Label>
            <Input
              required
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="BLR-HQ"
            />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label>Email</Label>
            <Input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Phone</Label>
            <Input value={phone} onChange={(e) => setPhone(e.target.value)} />
          </div>
        </div>
        <div className="space-y-1.5">
          <Label>Address Line 1</Label>
          <Input
            value={address1}
            onChange={(e) => setAddress1(e.target.value)}
          />
        </div>
        <div className="grid grid-cols-3 gap-3">
          <div className="space-y-1.5">
            <Label>City</Label>
            <Input value={city} onChange={(e) => setCity(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>State</Label>
            <Input
              value={stateVal}
              onChange={(e) => setStateVal(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Country</Label>
            <Input
              value={country}
              onChange={(e) => setCountry(e.target.value)}
            />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label>Branch Manager</Label>
            <select
              className={SELECT_CLASS}
              value={managerEmployeeId}
              onChange={(e) => setManagerEmployeeId(e.target.value)}
            >
              <option value="">Unassigned</option>
              {employees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.firstName} {emp.lastName} ({emp.employeeCode})
                </option>
              ))}
            </select>
          </div>
          <label className="flex items-center gap-2 pt-6 text-sm">
            <input
              type="checkbox"
              className="h-4 w-4 rounded border-input accent-primary"
              checked={isHeadquarters}
              onChange={(e) => setIsHeadquarters(e.target.checked)}
            />
            Headquarters Location
          </label>
        </div>
      </FormDialog>

      <Dialog
        open={Boolean(detail)}
        onOpenChange={(o) => !o && setDetail(null)}
      >
        <DialogContent className="max-h-[85vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {detail?.name} ({detail?.code})
            </DialogTitle>
            <DialogDescription>
              {[detail?.city, detail?.state, detail?.country]
                .filter(Boolean)
                .join(", ") || "Branch details"}
            </DialogDescription>
          </DialogHeader>
          {detail ? (
            <div className="space-y-4 text-sm">
              <div>
                <p className="mb-1.5 font-semibold">
                  Departments Mapped ({detail.departments.length})
                </p>
                <div className="flex flex-wrap gap-2">
                  {detail.departments.map((d) => (
                    <Badge key={d.id} variant="secondary">
                      {d.name} ({d._count.employees})
                    </Badge>
                  ))}
                </div>
              </div>
              <div>
                <p className="mb-1.5 font-semibold">
                  Assigned Employees ({detail.employees.length})
                </p>
                <div className="divide-y rounded-lg border">
                  {detail.employees.map((e) => (
                    <Link
                      key={e.id}
                      href={`/employees/${e.id}`}
                      className="flex items-center justify-between px-3 py-2 hover:bg-muted/40"
                    >
                      <span>
                        {e.firstName} {e.lastName} ({e.employeeCode})
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {e.department?.name ?? "—"} ·{" "}
                        {e.designation?.title ?? "—"}
                      </span>
                    </Link>
                  ))}
                </div>
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(statusTarget)}
        onOpenChange={(o) => !o && setStatusTarget(null)}
        title={
          statusTarget?.isActive !== false
            ? "Deactivate Branch"
            : "Activate Branch"
        }
        description={
          statusTarget?.isActive !== false
            ? `Branches with active linked employees or departments cannot be deactivated until reassigned.`
            : `Restore ${statusTarget?.name ?? ""} as active?`
        }
        variant={statusTarget?.isActive !== false ? "destructive" : "default"}
        confirmLabel={statusTarget?.isActive !== false ? "Deactivate" : "Activate"}
        isLoading={isSaving}
        onConfirm={handleToggleStatus}
      />
    </div>
  );
}
