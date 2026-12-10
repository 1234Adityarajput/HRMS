"use client";

import * as React from "react";
import { Copy, Eye, EyeOff, KeyRound, RefreshCw, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageHeader } from "@/layouts/PageHeader";
import type { SystemRole } from "@/types/auth";

interface SuperAdminUserItem {
  id: string;
  email: string;
  name: string;
  status: string;
  mustChangePassword: boolean;
  lastLoginAt: string | null;
  passwordChangedAt: string | null;
  createdAt: string;
  role: {
    code: SystemRole;
    name: string;
  };
  employee: {
    id: string;
    employeeCode: string;
    firstName: string;
    lastName: string;
    department?: { name: string } | null;
    designation?: { title: string } | null;
  } | null;
}

function generateStrongPassword(): string {
  const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const lower = "abcdefghjkmnpqrstuvwxyz";
  const digits = "23456789";
  const special = "@#$%&*!";
  const all = upper + lower + digits + special;
  let pwd =
    upper.charAt(Math.floor(Math.random() * upper.length)) +
    lower.charAt(Math.floor(Math.random() * lower.length)) +
    digits.charAt(Math.floor(Math.random() * digits.length)) +
    special.charAt(Math.floor(Math.random() * special.length));
  for (let i = 0; i < 8; i++) {
    pwd += all.charAt(Math.floor(Math.random() * all.length));
  }
  return pwd;
}

export function UserCredentialsWorkspace() {
  const [users, setUsers] = React.useState<SuperAdminUserItem[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [search, setSearch] = React.useState("");
  const [roleFilter, setRoleFilter] = React.useState<string>("ALL");

  // Stores newly assigned passwords in memory during this session so Super Admin can copy/share
  const [recentPasswords, setRecentPasswords] = React.useState<
    Record<string, string>
  >({});

  const [targetUser, setTargetUser] = React.useState<SuperAdminUserItem | null>(
    null
  );
  const [newPassword, setNewPassword] = React.useState("");
  const [showPwd, setShowPwd] = React.useState(false);
  const [saving, setSaving] = React.useState(false);

  const loadUsers = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/super-admin/users", {
        credentials: "include",
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        setError(json?.error?.message ?? "Failed to load user credentials");
        return;
      }
      setUsers(json.data ?? []);
    } catch {
      setError("Failed to connect to backend server");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  const filteredUsers = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter !== "ALL" && u.role.code !== roleFilter) return false;
      if (!q) return true;
      const empName = u.employee
        ? `${u.employee.firstName} ${u.employee.lastName}`
        : "";
      return (
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.role.code.toLowerCase().includes(q) ||
        empName.toLowerCase().includes(q) ||
        (u.employee?.employeeCode.toLowerCase().includes(q) ?? false)
      );
    });
  }, [users, search, roleFilter]);

  const handleOpenReset = (u: SuperAdminUserItem) => {
    setTargetUser(u);
    setNewPassword("");
    setShowPwd(false);
  };

  const handleSavePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetUser) return;
    setSaving(true);
    try {
      const res = await fetch(
        `/api/super-admin/users/${targetUser.id}/password`,
        {
          method: "PATCH",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ newPassword }),
        }
      );
      const json = await res.json();
      if (!res.ok || !json?.success) {
        toast.error("Unable to update password", {
          description: json?.error?.message ?? "Check password policy rules.",
        });
        return;
      }
      setRecentPasswords((prev) => ({
        ...prev,
        [targetUser.id]: newPassword,
      }));
      toast.success(`Password updated for ${targetUser.email}`);
      setTargetUser(null);
      setNewPassword("");
      await loadUsers();
    } catch {
      toast.error("Failed to update password");
    } finally {
      setSaving(false);
    }
  };

  const copyText = (text: string, label: string) => {
    void navigator.clipboard.writeText(text);
    toast.success(`${label} copied`);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="System User Credentials"
        description="Super Admin directory of all HRMS accounts across Super Admin, Admin, HR, Manager, and Employee roles with direct password reset controls."
        badge={
          <Badge variant="outline" className="gap-1">
            <ShieldCheck className="h-3.5 w-3.5 text-primary" />
            Super Admin Only
          </Badge>
        }
      />

      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <CardTitle className="text-base">
              All Login Accounts ({filteredUsers.length})
            </CardTitle>
            <div className="flex flex-wrap items-center gap-2">
              <Input
                placeholder="Search name, email, emp code..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-64"
              />
              <select
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
                className="h-9 rounded-lg border border-input bg-card px-3 text-sm"
              >
                <option value="ALL">All Roles</option>
                <option value="SUPER_ADMIN">SUPER_ADMIN</option>
                <option value="ADMIN">ADMIN</option>
                <option value="HR">HR</option>
                <option value="MANAGER">MANAGER</option>
                <option value="EMPLOYEE">EMPLOYEE</option>
              </select>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void loadUsers()}
              >
                <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
                Refresh
              </Button>
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            Note: Existing passwords are protected with one-way bcrypt
            encryption and cannot be revealed in cleartext. You can set or
            generate a new password for any user at any time and copy it right
            here.
          </p>
        </CardHeader>

        <CardContent>
          {error ? (
            <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
              {error}
            </div>
          ) : loading && users.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              Loading system accounts...
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b text-xs uppercase text-muted-foreground">
                    <th className="py-3 pr-4">Employee / Name</th>
                    <th className="py-3 pr-4">Work Email (Login ID)</th>
                    <th className="py-3 pr-4">Role</th>
                    <th className="py-3 pr-4">Status</th>
                    <th className="py-3 pr-4">Password Status</th>
                    <th className="py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {filteredUsers.map((u) => {
                    const assignedPwd = recentPasswords[u.id];
                    return (
                      <tr key={u.id} className="hover:bg-muted/30">
                        <td className="py-3 pr-4">
                          <p className="font-medium">
                            {u.employee
                              ? `${u.employee.firstName} ${u.employee.lastName}`
                              : u.name}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {u.employee?.employeeCode ?? "No Emp Code"}
                            {u.employee?.department?.name
                              ? ` · ${u.employee.department.name}`
                              : ""}
                          </p>
                        </td>
                        <td className="py-3 pr-4">
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono text-xs">{u.email}</span>
                            <button
                              type="button"
                              onClick={() => copyText(u.email, "Email")}
                              className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                              title="Copy email"
                            >
                              <Copy className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                        <td className="py-3 pr-4">
                          <Badge
                            variant={
                              u.role.code === "SUPER_ADMIN" ||
                              u.role.code === "ADMIN"
                                ? "default"
                                : "secondary"
                            }
                          >
                            {u.role.code}
                          </Badge>
                        </td>
                        <td className="py-3 pr-4">
                          <Badge
                            variant={
                              u.status === "ACTIVE" ? "success" : "destructive"
                            }
                          >
                            {u.status}
                          </Badge>
                        </td>
                        <td className="py-3 pr-4">
                          {assignedPwd ? (
                            <div className="flex items-center gap-1.5">
                              <span className="rounded bg-primary/15 px-2 py-0.5 font-mono text-xs font-medium text-primary">
                                {assignedPwd}
                              </span>
                              <button
                                type="button"
                                onClick={() => copyText(assignedPwd, "Password")}
                                className="rounded p-1 text-primary hover:bg-muted"
                                title="Copy new password"
                              >
                                <Copy className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          ) : (
                            <span className="text-xs text-muted-foreground">
                              Encrypted (bcrypt)
                              {u.passwordChangedAt
                                ? ` · Updated ${u.passwordChangedAt.slice(0, 10)}`
                                : ""}
                            </span>
                          )}
                        </td>
                        <td className="py-3 text-right">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => handleOpenReset(u)}
                          >
                            <KeyRound className="mr-1.5 h-3.5 w-3.5" />
                            Change Password
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog
        open={Boolean(targetUser)}
        onOpenChange={(open) => !open && setTargetUser(null)}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Change User Password</DialogTitle>
            <DialogDescription>
              Set a new login password for{" "}
              <span className="font-semibold text-foreground">
                {targetUser?.email}
              </span>{" "}
              ({targetUser?.role.code}).
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSavePassword} className="space-y-4">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="sa-new-pwd">New Password</Label>
                <button
                  type="button"
                  onClick={() => {
                    setNewPassword(generateStrongPassword());
                    setShowPwd(true);
                  }}
                  className="text-xs font-medium text-primary hover:underline"
                >
                  Generate Strong Password
                </button>
              </div>
              <div className="relative">
                <Input
                  id="sa-new-pwd"
                  type={showPwd ? "text" : "password"}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Min 10 chars, upper/lower/num/symbol"
                  className="pr-10"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPwd((p) => !p)}
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-1 text-muted-foreground hover:bg-muted"
                >
                  {showPwd ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setTargetUser(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={saving || !newPassword.trim()}>
                {saving ? "Saving..." : "Update Password"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
