"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Settings, Building2, ShieldCheck, GitBranch, CalendarClock, Save, CheckCircle2 } from "lucide-react";

interface CompanySettings {
  id: string;
  name: string;
  code: string;
  email: string | null;
  phone: string | null;
  website: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  country: string | null;
  timezone: string;
  currency: string;
}

interface SettingsResponse {
  company: CompanySettings | null;
  stats: {
    branchCount: number;
    departmentCount: number;
    roleCount: number;
    activeEmployees: number;
  };
}

export default function SystemSettingsPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [stats, setStats] = useState<SettingsResponse["stats"] | null>(null);
  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    website: "",
    address: "",
    city: "",
    state: "",
    country: "",
    timezone: "Asia/Kolkata",
    currency: "INR",
  });

  useEffect(() => {
    let active = true;
    fetch("/api/settings", { credentials: "include" })
      .then(async (r) => {
        const json = await r.json();
        if (!r.ok || !json?.success) throw new Error(json?.error?.message ?? "Failed to load settings");
        return json.data as SettingsResponse;
      })
      .then((res: SettingsResponse) => {
        if (!active) return;
        setStats(res.stats);
        if (res.company) {
          setForm({
            name: res.company.name ?? "",
            email: res.company.email ?? "",
            phone: res.company.phone ?? "",
            website: res.company.website ?? "",
            address: res.company.address ?? "",
            city: res.company.city ?? "",
            state: res.company.state ?? "",
            country: res.company.country ?? "",
            timezone: res.company.timezone ?? "Asia/Kolkata",
            currency: res.company.currency ?? "INR",
          });
        }
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Failed to load settings");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSavedMsg(null);
    try {
      const r = await fetch("/api/settings", {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const json = await r.json();
      if (!r.ok || !json?.success) {
        throw new Error(json?.error?.message ?? "Failed to save settings");
      }
      setSavedMsg("System settings updated successfully.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save settings");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6 p-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
            <Settings className="h-6 w-6 text-primary" />
            System Settings
          </h1>
          <p className="text-sm text-muted-foreground">
            Manage organization-wide configuration, localization, and governance shortcuts.
          </p>
        </div>
      </div>

      {stats && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border bg-card p-4">
            <p className="text-xs font-medium text-muted-foreground">Active Employees</p>
            <p className="mt-1 text-2xl font-bold">{stats.activeEmployees}</p>
          </div>
          <div className="rounded-xl border bg-card p-4">
            <p className="text-xs font-medium text-muted-foreground">Branches</p>
            <p className="mt-1 text-2xl font-bold">{stats.branchCount}</p>
          </div>
          <div className="rounded-xl border bg-card p-4">
            <p className="text-xs font-medium text-muted-foreground">Departments</p>
            <p className="mt-1 text-2xl font-bold">{stats.departmentCount}</p>
          </div>
          <div className="rounded-xl border bg-card p-4">
            <p className="text-xs font-medium text-muted-foreground">Configured Roles</p>
            <p className="mt-1 text-2xl font-bold">{stats.roleCount}</p>
          </div>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <form onSubmit={handleSave} className="space-y-4 rounded-xl border bg-card p-6 lg:col-span-2">
          <div className="flex items-center gap-2 border-b pb-3">
            <Building2 className="h-5 w-5 text-primary" />
            <h2 className="text-lg font-semibold">Organization Profile & Localization</h2>
          </div>

          {error && (
            <div className="rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-2 text-sm text-destructive">
              {error}
            </div>
          )}
          {savedMsg && (
            <div className="flex items-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-4 py-2 text-sm text-emerald-600">
              <CheckCircle2 className="h-4 w-4" />
              {savedMsg}
            </div>
          )}

          {loading ? (
            <p className="text-sm text-muted-foreground">Loading settings...</p>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="space-y-1 text-sm">
                <span className="font-medium">Company Name</span>
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  className="w-full rounded-lg border bg-background px-3 py-2"
                />
              </label>
              <label className="space-y-1 text-sm">
                <span className="font-medium">Official Email</span>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                  className="w-full rounded-lg border bg-background px-3 py-2"
                />
              </label>
              <label className="space-y-1 text-sm">
                <span className="font-medium">Phone</span>
                <input
                  value={form.phone}
                  onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                  className="w-full rounded-lg border bg-background px-3 py-2"
                />
              </label>
              <label className="space-y-1 text-sm">
                <span className="font-medium">Website</span>
                <input
                  value={form.website}
                  onChange={(e) => setForm((f) => ({ ...f, website: e.target.value }))}
                  className="w-full rounded-lg border bg-background px-3 py-2"
                />
              </label>
              <label className="space-y-1 text-sm sm:col-span-2">
                <span className="font-medium">Address</span>
                <input
                  value={form.address}
                  onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
                  className="w-full rounded-lg border bg-background px-3 py-2"
                />
              </label>
              <label className="space-y-1 text-sm">
                <span className="font-medium">City</span>
                <input
                  value={form.city}
                  onChange={(e) => setForm((f) => ({ ...f, city: e.target.value }))}
                  className="w-full rounded-lg border bg-background px-3 py-2"
                />
              </label>
              <label className="space-y-1 text-sm">
                <span className="font-medium">State</span>
                <input
                  value={form.state}
                  onChange={(e) => setForm((f) => ({ ...f, state: e.target.value }))}
                  className="w-full rounded-lg border bg-background px-3 py-2"
                />
              </label>
              <label className="space-y-1 text-sm">
                <span className="font-medium">Country</span>
                <input
                  value={form.country}
                  onChange={(e) => setForm((f) => ({ ...f, country: e.target.value }))}
                  className="w-full rounded-lg border bg-background px-3 py-2"
                />
              </label>
              <label className="space-y-1 text-sm">
                <span className="font-medium">Default Timezone</span>
                <input
                  required
                  value={form.timezone}
                  onChange={(e) => setForm((f) => ({ ...f, timezone: e.target.value }))}
                  className="w-full rounded-lg border bg-background px-3 py-2"
                />
              </label>
              <label className="space-y-1 text-sm">
                <span className="font-medium">Default Currency</span>
                <input
                  required
                  value={form.currency}
                  onChange={(e) => setForm((f) => ({ ...f, currency: e.target.value }))}
                  className="w-full rounded-lg border bg-background px-3 py-2"
                />
              </label>
            </div>
          )}

          <div className="pt-2">
            <button
              type="submit"
              disabled={loading || saving}
              className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
            >
              <Save className="h-4 w-4" />
              {saving ? "Saving..." : "Save Settings"}
            </button>
          </div>
        </form>

        <div className="space-y-4 rounded-xl border bg-card p-6">
          <h2 className="border-b pb-3 text-lg font-semibold">Module Configuration</h2>
          <div className="space-y-2 text-sm">
            <Link href="/roles" className="flex items-center gap-2 rounded-lg border p-3 hover:bg-muted/50">
              <ShieldCheck className="h-4 w-4 text-primary" />
              <span>Roles & Permissions</span>
            </Link>
            <Link href="/branches" className="flex items-center gap-2 rounded-lg border p-3 hover:bg-muted/50">
              <GitBranch className="h-4 w-4 text-primary" />
              <span>Branches & Locations</span>
            </Link>
            <Link href="/shifts" className="flex items-center gap-2 rounded-lg border p-3 hover:bg-muted/50">
              <CalendarClock className="h-4 w-4 text-primary" />
              <span>Shift & Attendance Policies</span>
            </Link>
            <Link href="/audit-logs" className="flex items-center gap-2 rounded-lg border p-3 hover:bg-muted/50">
              <Settings className="h-4 w-4 text-primary" />
              <span>System Audit Logs</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
