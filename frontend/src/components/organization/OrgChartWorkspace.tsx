"use client";

import * as React from "react";
import {
  Building2,
  ChevronDown,
  ChevronRight,
  GitFork,
  Landmark,
  Network,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { ErrorState } from "@/components/shared/ErrorState";
import { LoadingState } from "@/components/shared/LoadingState";
import { PageHeader } from "@/layouts/PageHeader";
import { fetchOrgChart } from "@/services/hrms.service";
import type { OrgChartData } from "@/types/hrms";

const SELECT_CLASS =
  "flex h-9 rounded-lg border border-input bg-card px-2.5 text-xs text-foreground outline-none";

type ChartEmployee = OrgChartData["employees"][number];

export function OrgChartWorkspace() {
  const [data, setData] = React.useState<OrgChartData | null>(null);
  const [branchId, setBranchId] = React.useState("");
  const [departmentId, setDepartmentId] = React.useState("");
  const [search, setSearch] = React.useState("");
  const [collapsed, setCollapsed] = React.useState<Set<string>>(new Set());
  const [selectedEmp, setSelectedEmp] = React.useState<ChartEmployee | null>(
    null
  );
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
        const res = await fetchOrgChart({
          branchId: branchId || undefined,
          departmentId: departmentId || undefined,
          search: search || undefined,
        });
        if (cancelled) return;
        if (!res.success) {
          setError(res.error.message);
          return;
        }
        setError(null);
        setData(res.data);
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Failed to load org chart"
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
  }, [reloadKey, branchId, departmentId, search]);

  function toggleNode(id: string) {
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function collapseAll() {
    if (!data) return;
    const ids = new Set<string>();
    for (const b of data.branches) ids.add(`b:${b.id}`);
    for (const d of data.departments) ids.add(`d:${d.id}`);
    for (const t of data.teams) ids.add(`t:${t.id}`);
    setCollapsed(ids);
  }

  function expandAll() {
    setCollapsed(new Set());
  }

  if (isLoading) return <LoadingState variant="page" />;
  if (error || !data) {
    return (
      <ErrorState
        description={error ?? "Organization chart unavailable"}
        onRetry={triggerReload}
      />
    );
  }

  const branchDepts = (bId: string | null) =>
    data.departments.filter((d) => (d.branchId ?? null) === bId);

  const deptTeams = (dId: string) =>
    data.teams.filter((t) => t.departmentId === dId);

  const teamEmployees = (tId: string) =>
    data.employees.filter((e) =>
      e.teamMemberships.some((tm) => tm.teamId === tId)
    );

  const deptDirectEmployees = (dId: string) =>
    data.employees.filter(
      (e) =>
        e.departmentId === dId &&
        !e.teamMemberships.some((tm) =>
          deptTeams(dId).some((t) => t.id === tm.teamId)
        )
    );

  const unassignedDepts = branchDepts(null);

  function renderEmployeePill(emp: ChartEmployee) {
    const primaryMgr = emp.managers.find((m) => m.reportingType === "PRIMARY") ?? emp.managers[0];
    return (
      <button
        key={emp.id}
        type="button"
        onClick={() => setSelectedEmp(emp)}
        className="flex items-center justify-between gap-3 rounded-lg border border-border bg-card px-3 py-2 text-left text-xs transition hover:border-primary/50 hover:bg-muted/40"
      >
        <div>
          <p className="font-semibold text-foreground">
            {emp.firstName} {emp.lastName}
          </p>
          <p className="text-[11px] text-muted-foreground">
            {emp.designation?.title ?? "Unassigned"} · {emp.employeeCode}
          </p>
        </div>
        {primaryMgr ? (
          <Badge variant="outline" className="text-[10px]">
            Reports to: {primaryMgr.manager.firstName}
          </Badge>
        ) : null}
      </button>
    );
  }

  function renderDepartmentNode(dept: OrgChartData["departments"][number]) {
    const dKey = `d:${dept.id}`;
    const isOpen = !collapsed.has(dKey);
    const teams = deptTeams(dept.id);
    const directEmps = deptDirectEmployees(dept.id);

    return (
      <div
        key={dept.id}
        className="ml-4 space-y-2 border-l-2 border-indigo-500/30 pl-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-card p-3">
          <button
            type="button"
            onClick={() => toggleNode(dKey)}
            className="flex items-center gap-2 text-left"
          >
            {isOpen ? (
              <ChevronDown className="h-4 w-4 text-muted-foreground" />
            ) : (
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
            )}
            <Landmark className="h-4 w-4 text-indigo-600" />
            <div>
              <span className="font-semibold text-foreground">
                {dept.name}
              </span>
              <span className="ml-2 font-mono text-xs text-muted-foreground">
                {dept.code}
              </span>
            </div>
          </button>
          <div className="flex flex-wrap items-center gap-2">
            {dept.headEmployee ? (
              <Badge variant="default">
                Head: {dept.headEmployee.firstName}{" "}
                {dept.headEmployee.lastName}
              </Badge>
            ) : null}
            <Badge variant="secondary">
              {teams.length} team(s) · {directEmps.length + teams.reduce((s, t) => s + teamEmployees(t.id).length, 0)} shown
            </Badge>
          </div>
        </div>

        {isOpen ? (
          <div className="space-y-3">
            {teams.map((t) => {
              const tKey = `t:${t.id}`;
              const tOpen = !collapsed.has(tKey);
              const mems = teamEmployees(t.id);
              return (
                <div
                  key={t.id}
                  className="ml-4 space-y-2 border-l-2 border-emerald-500/30 pl-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-muted/20 px-3 py-2">
                    <button
                      type="button"
                      onClick={() => toggleNode(tKey)}
                      className="flex items-center gap-2 text-left text-sm"
                    >
                      {tOpen ? (
                        <ChevronDown className="h-3.5 w-3.5" />
                      ) : (
                        <ChevronRight className="h-3.5 w-3.5" />
                      )}
                      <Users className="h-3.5 w-3.5 text-emerald-600" />
                      <span className="font-medium">{t.name}</span>
                      <span className="font-mono text-xs text-muted-foreground">
                        ({t.code})
                      </span>
                    </button>
                    <div className="flex items-center gap-2">
                      {t.leaderEmployee ? (
                        <Badge variant="info">
                          Lead: {t.leaderEmployee.firstName}{" "}
                          {t.leaderEmployee.lastName}
                        </Badge>
                      ) : null}
                      <Badge variant="outline">{mems.length} members</Badge>
                    </div>
                  </div>
                  {tOpen && mems.length > 0 ? (
                    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                      {mems.map(renderEmployeePill)}
                    </div>
                  ) : null}
                </div>
              );
            })}

            {directEmps.length > 0 ? (
              <div className="ml-4 grid gap-2 border-l-2 border-border pl-4 sm:grid-cols-2 lg:grid-cols-3">
                {directEmps.map(renderEmployeePill)}
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Interactive Organization Chart"
        description="Explore Company → Branch → Department → Team → Employee reporting hierarchy."
        actions={
          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={expandAll}>
              Expand All
            </Button>
            <Button size="sm" variant="outline" onClick={collapseAll}>
              Collapse All
            </Button>
          </div>
        }
      />

      <div className="flex flex-wrap items-center gap-3 rounded-xl border bg-card p-3.5">
        <div className="w-64">
          <Input
            placeholder="Search employee, code, title..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select
          className={SELECT_CLASS}
          value={branchId}
          onChange={(e) => setBranchId(e.target.value)}
        >
          <option value="">All Branches</option>
          {data.branches.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>
        <select
          className={SELECT_CLASS}
          value={departmentId}
          onChange={(e) => setDepartmentId(e.target.value)}
        >
          <option value="">All Departments</option>
          {data.departments.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </select>
      </div>

      <Card>
        <CardHeader className="border-b bg-muted/20 pb-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Network className="h-5 w-5" />
              </div>
              <div>
                <CardTitle className="text-base">{data.company.name}</CardTitle>
                <p className="text-xs text-muted-foreground">
                  {data.company.code} · {data.branches.length} branches ·{" "}
                  {data.departments.length} departments ·{" "}
                  {data.employees.length} visible employees
                </p>
              </div>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4 pt-5">
          {data.branches.map((b) => {
            const bKey = `b:${b.id}`;
            const bOpen = !collapsed.has(bKey);
            const depts = branchDepts(b.id);
            const branchUnassignedEmps = data.employees.filter(
              (e) => e.branchId === b.id && !e.departmentId
            );
            return (
              <div key={b.id} className="space-y-2 rounded-xl border p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => toggleNode(bKey)}
                    className="flex items-center gap-2 text-left"
                  >
                    {bOpen ? (
                      <ChevronDown className="h-4 w-4" />
                    ) : (
                      <ChevronRight className="h-4 w-4" />
                    )}
                    <Building2 className="h-4 w-4 text-primary" />
                    <span className="font-semibold">{b.name}</span>
                    <Badge variant="outline">{b.code}</Badge>
                    {b.isHeadquarters ? (
                      <Badge variant="info">Headquarters</Badge>
                    ) : null}
                  </button>
                  {b.managerEmployee ? (
                    <Badge variant="secondary">
                      Branch Mgr: {b.managerEmployee.firstName}{" "}
                      {b.managerEmployee.lastName}
                    </Badge>
                  ) : null}
                </div>

                {bOpen ? (
                  <div className="space-y-3 pt-2">
                    {depts.map(renderDepartmentNode)}
                    {branchUnassignedEmps.length > 0 ? (
                      <div className="ml-4 grid gap-2 border-l-2 border-border pl-4 sm:grid-cols-2 lg:grid-cols-3">
                        {branchUnassignedEmps.map(renderEmployeePill)}
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </div>
            );
          })}

          {unassignedDepts.length > 0 ? (
            <div className="space-y-3 rounded-xl border p-3.5">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Company-Wide Departments
              </p>
              {unassignedDepts.map(renderDepartmentNode)}
            </div>
          ) : null}
        </CardContent>
      </Card>

      <Dialog
        open={Boolean(selectedEmp)}
        onOpenChange={(o) => !o && setSelectedEmp(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {selectedEmp?.firstName} {selectedEmp?.lastName}
            </DialogTitle>
            <DialogDescription>
              {selectedEmp?.employeeCode} · {selectedEmp?.workEmail}
            </DialogDescription>
          </DialogHeader>
          {selectedEmp ? (
            <div className="space-y-3 text-sm">
              <div className="grid grid-cols-2 gap-3 rounded-lg bg-muted/40 p-3 text-xs">
                <div>
                  <span className="text-muted-foreground">Designation</span>
                  <p className="font-medium">
                    {selectedEmp.designation?.title ?? "Unassigned"}
                  </p>
                </div>
                <div>
                  <span className="text-muted-foreground">Status</span>
                  <p className="font-medium">{selectedEmp.employmentStatus}</p>
                </div>
              </div>
              <div>
                <p className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                  <GitFork className="h-3.5 w-3.5" /> Reporting Managers
                </p>
                {selectedEmp.managers.length === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    No active reporting manager assigned.
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {selectedEmp.managers.map((m, i) => (
                      <div
                        key={i}
                        className="flex items-center justify-between rounded-md border px-3 py-2 text-xs"
                      >
                        <span className="font-medium">
                          {m.manager.firstName} {m.manager.lastName} (
                          {m.manager.employeeCode})
                        </span>
                        <Badge variant="outline">{m.reportingType}</Badge>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
