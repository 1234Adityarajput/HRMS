"use client";

import * as React from "react";
import { Save, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ErrorState } from "@/components/shared/ErrorState";
import { LoadingState } from "@/components/shared/LoadingState";
import { PageHeader } from "@/layouts/PageHeader";
import {
  fetchRolesAndPermissions,
  updateRolePermissions,
} from "@/services/hrms.service";
import type { PermissionItem, RoleWithPermissions } from "@/types/hrms";

export function RolesWorkspace() {
  const [roles, setRoles] = React.useState<RoleWithPermissions[]>([]);
  const [allPermissions, setAllPermissions] = React.useState<PermissionItem[]>(
    []
  );
  const [drafts, setDrafts] = React.useState<Record<string, Set<string>>>({});
  const [savingRoleId, setSavingRoleId] = React.useState<string | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [reloadKey, setReloadKey] = React.useState(0);

  const loadRoles = React.useCallback(() => {
    setIsLoading(true);
    setError(null);
    setReloadKey((k) => k + 1);
  }, []);

  React.useEffect(() => {
    let cancelled = false;
    async function run() {
      try {
        const res = await fetchRolesAndPermissions();
        if (cancelled) return;
        if (!res.success) {
          setError(res.error.message);
        } else {
          setRoles(res.data.roles);
          setAllPermissions(res.data.allPermissions);
          const nextDrafts: Record<string, Set<string>> = {};
          for (const r of res.data.roles) {
            nextDrafts[r.id] = new Set(r.permissions.map((p) => p.code));
          }
          setDrafts(nextDrafts);
        }
      } catch {
        if (!cancelled) setError("Failed to fetch RBAC roles and permissions.");
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }
    void run();
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  function togglePermission(roleId: string, permCode: string) {
    setDrafts((prev) => {
      const current = new Set(prev[roleId] ?? []);
      if (current.has(permCode)) {
        current.delete(permCode);
      } else {
        current.add(permCode);
      }
      return { ...prev, [roleId]: current };
    });
  }

  async function handleSave(role: RoleWithPermissions) {
    setSavingRoleId(role.id);
    const codes = Array.from(drafts[role.id] ?? []);
    const res = await updateRolePermissions(role.id, codes);
    setSavingRoleId(null);

    if (!res.success) {
      toast.error("Failed to save permissions", {
        description: res.error.message,
      });
      return;
    }

    setRoles(res.data.roles);
    toast.success(`Permissions updated for ${role.code}`);
  }

  if (isLoading) return <LoadingState variant="page" />;
  if (error) {
    return (
      <ErrorState
        title="Unable to load RBAC matrix"
        description={error}
        onRetry={() => void loadRoles()}
      />
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Roles & Permissions"
        description="Configure PostgreSQL-enforced RBAC permissions for ADMIN, MANAGER, and EMPLOYEE"
        badge={
          <Badge variant="default">
            <ShieldCheck className="size-3" />
            Server-Enforced RBAC
          </Badge>
        }
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {roles.map((role) => {
          const selected = drafts[role.id] ?? new Set<string>();
          return (
            <Card key={role.id} className="flex flex-col">
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <CardTitle>{role.name}</CardTitle>
                  <Badge variant="default">{role.code}</Badge>
                </div>
                <CardDescription>
                  {role.description} · {role.userCount} user(s)
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-1 flex-col justify-between gap-4">
                <div className="max-h-96 space-y-2 overflow-y-auto pr-1">
                  {allPermissions.map((perm) => {
                    const checked = selected.has(perm.code);
                    const lockedAdmin =
                      role.code === "ADMIN" &&
                      (perm.code === "role:manage" ||
                        perm.code === "audit:read" ||
                        perm.code === "dashboard:view");
                    return (
                      <label
                        key={perm.id}
                        className="flex items-start gap-2.5 rounded-lg border border-border/70 p-2.5 text-xs hover:bg-muted/40 cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={lockedAdmin}
                          onChange={() => togglePermission(role.id, perm.code)}
                          className="mt-0.5 size-4 rounded border-input accent-primary cursor-pointer"
                        />
                        <div className="min-w-0">
                          <p className="font-mono font-semibold text-foreground">
                            {perm.code}
                          </p>
                          {perm.description && (
                            <p className="text-muted-foreground">
                              {perm.description}
                            </p>
                          )}
                        </div>
                      </label>
                    );
                  })}
                </div>

                <Button
                  type="button"
                  onClick={() => void handleSave(role)}
                  disabled={savingRoleId === role.id}
                  className="w-full"
                >
                  <Save className="size-4" />
                  {savingRoleId === role.id
                    ? "Saving..."
                    : `Save ${role.code} Permissions`}
                </Button>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
