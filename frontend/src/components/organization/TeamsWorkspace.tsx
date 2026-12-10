"use client";
import { isFullAccessRole } from "@/types/auth";

import * as React from "react";
import { Edit, Eye, Plus, Power, Trash2, UserMinus, UserPlus, Users } from "lucide-react";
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
  addTeamMember,
  createTeam,
  fetchBranches,
  fetchDepartments,
  fetchEmployees,
  fetchTeamDetail,
  fetchTeams,
  removeTeamMember,
  updateTeam,
  updateTeamStatus,
} from "@/services/hrms.service";
import type { SystemRole } from "@/types/auth";
import type {
  BranchItem,
  DepartmentSummary,
  EmployeeSummary,
  TeamDetail,
  TeamItem,
} from "@/types/hrms";

const SELECT_CLASS =
  "flex h-9 w-full rounded-lg border border-input bg-card px-3 py-1.5 text-sm text-foreground outline-none focus-visible:border-ring";

export function TeamsWorkspace({ role }: { role: SystemRole }) {
  const isAdmin = isFullAccessRole(role);
  const canManage = isFullAccessRole(role) || role === "MANAGER";

  const [teams, setTeams] = React.useState<TeamItem[]>([]);
  const [departments, setDepartments] = React.useState<DepartmentSummary[]>([]);
  const [branches, setBranches] = React.useState<BranchItem[]>([]);
  const [employees, setEmployees] = React.useState<EmployeeSummary[]>([]);
  const [search, setSearch] = React.useState("");
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [reloadKey, setReloadKey] = React.useState(0);

  const [formOpen, setFormOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<TeamItem | null>(null);
  const [name, setName] = React.useState("");
  const [code, setCode] = React.useState("");
  const [departmentId, setDepartmentId] = React.useState("");
  const [branchId, setBranchId] = React.useState("");
  const [leaderId, setLeaderId] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [isSaving, setIsSaving] = React.useState(false);

  const [detail, setDetail] = React.useState<TeamDetail | null>(null);
  const [addEmpId, setAddEmpId] = React.useState("");
  const [addRole, setAddRole] = React.useState("MEMBER");
  const [statusTarget, setStatusTarget] = React.useState<TeamItem | null>(null);

  const triggerReload = React.useCallback(() => {
    setIsLoading(true);
    setReloadKey((k) => k + 1);
  }, []);

  React.useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const [tRes, dRes, bRes, eRes] = await Promise.all([
          fetchTeams({ pageSize: 100, search: search || undefined }),
          fetchDepartments({ pageSize: 100 }),
          fetchBranches(),
          canManage
            ? fetchEmployees({ pageSize: 100, isActive: true })
            : Promise.resolve({ success: true as const, data: [] as EmployeeSummary[] }),
        ]);
        if (cancelled) return;
        if (!tRes.success) {
          setError(tRes.error.message);
          return;
        }
        setError(null);
        setTeams(tRes.data);
        if (dRes.success) setDepartments(dRes.data);
        if (bRes.success) setBranches(bRes.data);
        if (eRes.success) setEmployees(eRes.data);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load teams");
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [reloadKey, search, canManage]);

  function openCreate() {
    setEditing(null);
    setName("");
    setCode("");
    setDepartmentId(departments[0]?.id ?? "");
    setBranchId("");
    setLeaderId("");
    setDescription("");
    setFormOpen(true);
  }

  function openEdit(t: TeamItem) {
    setEditing(t);
    setName(t.name);
    setCode(t.code);
    setDepartmentId(t.departmentId);
    setBranchId(t.branchId ?? "");
    setLeaderId(t.leaderEmployeeId ?? "");
    setDescription(t.description ?? "");
    setFormOpen(true);
  }

  async function openTeamDetail(id: string) {
    const res = await fetchTeamDetail(id);
    if (!res.success) {
      toast.error(res.error.message);
      return;
    }
    setDetail(res.data);
    setAddEmpId(employees[0]?.id ?? "");
  }

  async function handleSaveTeam(e: React.FormEvent) {
    e.preventDefault();
    setIsSaving(true);
    try {
      const payload = {
        name,
        code,
        departmentId,
        branchId: branchId || null,
        leaderEmployeeId: leaderId || null,
        description: description || null,
      };
      const res = editing
        ? await updateTeam(editing.id, payload)
        : await createTeam(payload);
      if (!res.success) {
        toast.error(res.error.message);
        return;
      }
      toast.success(editing ? "Team updated" : "Team created");
      setFormOpen(false);
      triggerReload();
    } finally {
      setIsSaving(false);
    }
  }

  async function handleAddMember() {
    if (!detail || !addEmpId) return;
    const res = await addTeamMember(detail.id, {
      employeeId: addEmpId,
      roleInTeam: addRole || "MEMBER",
    });
    if (!res.success) {
      toast.error(res.error.message);
      return;
    }
    toast.success("Member added to team");
    await openTeamDetail(detail.id);
    triggerReload();
  }

  async function handleRemoveMember(empId: string) {
    if (!detail) return;
    const res = await removeTeamMember(detail.id, empId);
    if (!res.success) {
      toast.error(res.error.message);
      return;
    }
    toast.success("Member removed (membership history preserved)");
    await openTeamDetail(detail.id);
    triggerReload();
  }

  async function handleToggleStatus() {
    if (!statusTarget) return;
    setIsSaving(true);
    try {
      const res = await updateTeamStatus(
        statusTarget.id,
        !statusTarget.isActive
      );
      if (!res.success) {
        toast.error(res.error.message);
        return;
      }
      toast.success("Team status updated");
      setStatusTarget(null);
      triggerReload();
    } finally {
      setIsSaving(false);
    }
  }

  if (isLoading) return <LoadingState variant="page" />;
  if (error) return <ErrorState description={error} onRetry={triggerReload} />;

  const columns: DataTableColumn<TeamItem>[] = [
    {
      key: "name",
      header: "Team",
      cell: (row) => (
        <div>
          <p className="font-semibold text-foreground">{row.name}</p>
          <p className="font-mono text-xs text-muted-foreground">{row.code}</p>
        </div>
      ),
    },
    {
      key: "dept",
      header: "Department & Branch",
      cell: (row) => (
        <div className="text-xs">
          <p className="font-medium text-foreground">{row.department.name}</p>
          <p className="text-muted-foreground">
            {row.branch?.name ?? "All Branches"}
          </p>
        </div>
      ),
    },
    {
      key: "leader",
      header: "Team Leader",
      cell: (row) =>
        row.leaderEmployee
          ? `${row.leaderEmployee.firstName} ${row.leaderEmployee.lastName} (${row.leaderEmployee.employeeCode})`
          : "Unassigned",
    },
    {
      key: "members",
      header: "Members",
      cell: (row) => (
        <Badge variant="secondary">
          <Users className="mr-1 h-3 w-3" />
          {row._count.members} active
        </Badge>
      ),
    },
    {
      key: "status",
      header: "Status",
      cell: (row) => (
        <Badge variant={row.isActive ? "success" : "destructive"}>
          {row.isActive ? "Active" : "Inactive"}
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
            onClick={() => void openTeamDetail(row.id)}
          >
            <Eye className="mr-1 h-3.5 w-3.5" />
            Roster
          </Button>
          {canManage ? (
            <Button size="sm" variant="outline" onClick={() => openEdit(row)}>
              <Edit className="h-3.5 w-3.5" />
            </Button>
          ) : null}
          {isAdmin ? (
            <Button
              size="sm"
              variant="outline"
              onClick={() => setStatusTarget(row)}
            >
              <Power className="h-3.5 w-3.5" />
            </Button>
          ) : null}
          {canManage ? (
            <Button
              size="sm"
              variant="ghost"
              className="text-destructive hover:text-destructive"
              title="Delete team"
              onClick={async () => {
                const res = await fetch(`/api/org/teams/${row.id}`, {
                  method: "DELETE",
                  credentials: "include",
                });
                if (res.ok) window.location.reload();
              }}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          ) : null}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Team Management & Rosters"
        description="Organize teams within departments, assign team leaders, and preserve historical team memberships."
        actions={
          canManage ? (
            <Button onClick={openCreate}>
              <Plus className="mr-2 h-4 w-4" />
              Create Team
            </Button>
          ) : undefined
        }
      />

      <div className="w-72">
        <Input
          placeholder="Search teams..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <DataTable
        columns={columns}
        data={teams}
        keyExtractor={(t) => t.id}
        emptyTitle="No teams configured"
      />

      <FormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        title={editing ? "Edit Team" : "Create Team"}
        onSubmit={handleSaveTeam}
        isSubmitting={isSaving}
      >
        <div className="grid grid-cols-3 gap-3">
          <div className="col-span-2 space-y-1.5">
            <Label>Team Name *</Label>
            <Input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Platform Core Squad"
            />
          </div>
          <div className="space-y-1.5">
            <Label>Team Code *</Label>
            <Input
              required
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="CORE-1"
            />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label>Department *</Label>
            <select
              required
              className={SELECT_CLASS}
              value={departmentId}
              onChange={(e) => setDepartmentId(e.target.value)}
            >
              <option value="">Select department</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} ({d.code})
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label>Branch (Optional)</Label>
            <select
              className={SELECT_CLASS}
              value={branchId}
              onChange={(e) => setBranchId(e.target.value)}
            >
              <option value="">Inherit / All</option>
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="space-y-1.5">
          <Label>Team Leader</Label>
          <select
            className={SELECT_CLASS}
            value={leaderId}
            onChange={(e) => setLeaderId(e.target.value)}
          >
            <option value="">Unassigned</option>
            {employees.map((emp) => (
              <option key={emp.id} value={emp.id}>
                {emp.firstName} {emp.lastName} ({emp.employeeCode})
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1.5">
          <Label>Description</Label>
          <Input
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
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
              Department: {detail?.department.name} · Leader:{" "}
              {detail?.leaderEmployee
                ? `${detail.leaderEmployee.firstName} ${detail.leaderEmployee.lastName}`
                : "Unassigned"}
            </DialogDescription>
          </DialogHeader>
          {detail ? (
            <div className="space-y-4 text-sm">
              {canManage ? (
                <div className="flex flex-wrap items-end gap-2 rounded-lg border bg-muted/30 p-3">
                  <div className="flex-1 space-y-1">
                    <Label className="text-xs">Add Member</Label>
                    <select
                      className={SELECT_CLASS}
                      value={addEmpId}
                      onChange={(e) => setAddEmpId(e.target.value)}
                    >
                      <option value="">Select employee</option>
                      {employees.map((e) => (
                        <option key={e.id} value={e.id}>
                          {e.firstName} {e.lastName} ({e.employeeCode})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="w-36 space-y-1">
                    <Label className="text-xs">Role in Team</Label>
                    <Input
                      value={addRole}
                      onChange={(e) => setAddRole(e.target.value)}
                      placeholder="MEMBER"
                    />
                  </div>
                  <Button
                    size="sm"
                    onClick={() => void handleAddMember()}
                    disabled={!addEmpId}
                  >
                    <UserPlus className="mr-1.5 h-3.5 w-3.5" />
                    Add
                  </Button>
                </div>
              ) : null}

              <div>
                <p className="mb-2 font-semibold">
                  Team Members & History ({detail.members.length})
                </p>
                <div className="divide-y rounded-lg border">
                  {detail.members.map((m) => (
                    <div
                      key={m.id}
                      className="flex items-center justify-between px-3 py-2 text-xs"
                    >
                      <div>
                        <p className="font-medium text-foreground">
                          {m.employee.firstName} {m.employee.lastName} (
                          {m.employee.employeeCode})
                        </p>
                        <p className="text-muted-foreground">
                          Role: {m.roleInTeam} · Joined{" "}
                          {new Date(m.joinedAt).toLocaleDateString()}
                          {m.leftAt
                            ? ` · Left ${new Date(m.leftAt).toLocaleDateString()}`
                            : ""}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant={m.isActive ? "success" : "secondary"}>
                          {m.isActive ? "Active" : "Historical"}
                        </Badge>
                        {canManage && m.isActive ? (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => void handleRemoveMember(m.employeeId)}
                          >
                            <UserMinus className="h-3.5 w-3.5 text-destructive" />
                          </Button>
                        ) : null}
                      </div>
                    </div>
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
        title={statusTarget?.isActive ? "Deactivate Team" : "Activate Team"}
        description={
          statusTarget?.isActive
            ? "Teams with active members must be emptied before deactivation."
            : "Restore this team?"
        }
        variant={statusTarget?.isActive ? "destructive" : "default"}
        confirmLabel={statusTarget?.isActive ? "Deactivate" : "Activate"}
        isLoading={isSaving}
        onConfirm={handleToggleStatus}
      />
    </div>
  );
}
