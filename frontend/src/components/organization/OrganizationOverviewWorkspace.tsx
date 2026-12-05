"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowLeftRight,
  Briefcase,
  Building2,
  GitFork,
  Landmark,
  Network,
  Plus,
  Users,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DashboardCard } from "@/components/shared/DashboardCard";
import { DataTable, type DataTableColumn } from "@/components/shared/DataTable";
import { ErrorState } from "@/components/shared/ErrorState";
import { FormDialog } from "@/components/shared/FormDialog";
import { LoadingState } from "@/components/shared/LoadingState";
import { PageHeader } from "@/layouts/PageHeader";
import {
  createCostCenter,
  fetchCostCenters,
  fetchOrgDashboard,
  updateCompanyProfile,
  updateCostCenter,
} from "@/services/hrms.service";
import type { CostCenterItem, OrgDashboardData } from "@/types/hrms";

export function OrganizationOverviewWorkspace({
  isAdmin = false,
}: {
  isAdmin?: boolean;
}) {
  const [dashboard, setDashboard] = React.useState<OrgDashboardData | null>(null);
  const [costCenters, setCostCenters] = React.useState<CostCenterItem[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [reloadKey, setReloadKey] = React.useState(0);

  // Company form
  const [companyName, setCompanyName] = React.useState("");
  const [legalName, setLegalName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [city, setCity] = React.useState("");
  const [stateVal, setStateVal] = React.useState("");
  const [country, setCountry] = React.useState("");
  const [timezone, setTimezone] = React.useState("UTC");
  const [currency, setCurrency] = React.useState("INR");
  const [requireTransferApproval, setRequireTransferApproval] =
    React.useState(false);
  const [allowMultiTeam, setAllowMultiTeam] = React.useState(false);
  const [savingCompany, setSavingCompany] = React.useState(false);

  // Cost center modal
  const [ccOpen, setCcOpen] = React.useState(false);
  const [editingCc, setEditingCc] = React.useState<CostCenterItem | null>(null);
  const [ccName, setCcName] = React.useState("");
  const [ccCode, setCcCode] = React.useState("");
  const [ccBudget, setCcBudget] = React.useState("");
  const [ccDesc, setCcDesc] = React.useState("");
  const [savingCc, setSavingCc] = React.useState(false);

  const triggerReload = React.useCallback(() => {
    setIsLoading(true);
    setReloadKey((k) => k + 1);
  }, []);

  React.useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const [dashRes, ccRes] = await Promise.all([
          fetchOrgDashboard(),
          fetchCostCenters(),
        ]);
        if (cancelled) return;
        if (!dashRes.success) {
          setError(dashRes.error.message);
          return;
        }
        setError(null);
        setDashboard(dashRes.data);
        const c = dashRes.data.company;
        setCompanyName(c.name);
        setLegalName(c.legalName ?? "");
        setEmail(c.email ?? "");
        setPhone(c.phone ?? "");
        setCity(c.city ?? "");
        setStateVal(c.state ?? "");
        setCountry(c.country ?? "");
        setTimezone(c.timezone);
        setCurrency(c.currency);
        setRequireTransferApproval(c.requireTransferApproval);
        setAllowMultiTeam(c.allowMultiTeamMembership);
        if (ccRes.success) setCostCenters(ccRes.data);
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Failed to load organization overview"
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
  }, [reloadKey]);

  async function handleSaveCompany(e: React.FormEvent) {
    e.preventDefault();
    setSavingCompany(true);
    try {
      const res = await updateCompanyProfile({
        name: companyName,
        legalName: legalName || null,
        email: email || null,
        phone: phone || null,
        city: city || null,
        state: stateVal || null,
        country: country || null,
        timezone,
        currency,
        requireTransferApproval,
        allowMultiTeamMembership: allowMultiTeam,
      });
      if (!res.success) {
        toast.error(res.error.message);
        return;
      }
      toast.success("Company profile & org settings updated");
      triggerReload();
    } finally {
      setSavingCompany(false);
    }
  }

  async function handleSaveCostCenter(e: React.FormEvent) {
    e.preventDefault();
    setSavingCc(true);
    try {
      const payload = {
        name: ccName,
        code: ccCode,
        annualBudget: ccBudget ? Number(ccBudget) : null,
        description: ccDesc || null,
      };
      const res = editingCc
        ? await updateCostCenter(editingCc.id, payload)
        : await createCostCenter(payload);
      if (!res.success) {
        toast.error(res.error.message);
        return;
      }
      toast.success(editingCc ? "Cost center updated" : "Cost center created");
      setCcOpen(false);
      triggerReload();
    } finally {
      setSavingCc(false);
    }
  }

  if (isLoading) return <LoadingState variant="page" />;
  if (error || !dashboard) {
    return (
      <ErrorState
        description={error ?? "Organization overview unavailable"}
        onRetry={triggerReload}
      />
    );
  }

  const ccColumns: DataTableColumn<CostCenterItem>[] = [
    {
      key: "name",
      header: "Cost Center",
      cell: (row) => (
        <div>
          <p className="font-semibold text-foreground">{row.name}</p>
          <p className="font-mono text-xs text-muted-foreground">{row.code}</p>
        </div>
      ),
    },
    {
      key: "budget",
      header: "Annual Budget",
      cell: (row) =>
        row.annualBudget
          ? `${dashboard.company.currency} ${Number(row.annualBudget).toLocaleString()}`
          : "—",
    },
    {
      key: "depts",
      header: "Linked Departments",
      cell: (row) => row._count?.departments ?? 0,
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
      cell: (row) =>
        isAdmin ? (
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              setEditingCc(row);
              setCcName(row.name);
              setCcCode(row.code);
              setCcBudget(row.annualBudget ? String(row.annualBudget) : "");
              setCcDesc(row.description ?? "");
              setCcOpen(true);
            }}
          >
            Edit
          </Button>
        ) : null,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Organization Structure & Overview"
        description={`${dashboard.company.name} (${dashboard.company.code}) — Company → Branch → Department → Team → Employee hierarchy.`}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" asChild>
              <Link href="/org-chart">
                <Network className="mr-2 h-4 w-4" />
                Org Chart
              </Link>
            </Button>
            {isAdmin ? (
              <Button asChild>
                <Link href="/transfers">
                  <ArrowLeftRight className="mr-2 h-4 w-4" />
                  Transfers
                </Link>
              </Button>
            ) : null}
          </div>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <DashboardCard
          title="Branches"
          value={dashboard.summary.totalBranches}
          subtitle="Active office locations"
          icon={Building2}
          iconTone="indigo"
        />
        <DashboardCard
          title="Departments"
          value={dashboard.summary.totalDepartments}
          subtitle="Operational units"
          icon={Landmark}
          iconTone="sky"
        />
        <DashboardCard
          title="Teams"
          value={dashboard.summary.totalTeams}
          subtitle="Delivery & functional teams"
          icon={Users}
          iconTone="emerald"
        />
        <DashboardCard
          title="Designations"
          value={dashboard.summary.totalDesignations}
          subtitle="Roles & grades"
          icon={Briefcase}
          iconTone="amber"
        />
        <DashboardCard
          title="Cost Centers"
          value={dashboard.summary.totalCostCenters}
          subtitle="Budget centers"
          icon={GitFork}
          iconTone="slate"
        />
      </div>

      <Tabs defaultValue="analytics">
        <TabsList>
          <TabsTrigger value="analytics">Analytics & Distribution</TabsTrigger>
          <TabsTrigger value="cost-centers">
            Cost Centers ({costCenters.length})
          </TabsTrigger>
          {isAdmin ? (
            <TabsTrigger value="company">Company & Governance</TabsTrigger>
          ) : null}
        </TabsList>

        <TabsContent value="analytics" className="mt-4 space-y-6">
          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Employees per Branch</CardTitle>
                <CardDescription>
                  Active headcount breakdown across branch locations
                </CardDescription>
              </CardHeader>
              <CardContent className="h-72">
                {dashboard.branchDistribution.length === 0 ? (
                  <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                    No active branches configured yet.
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={dashboard.branchDistribution}>
                      <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                      <XAxis dataKey="name" fontSize={12} />
                      <YAxis allowDecimals={false} fontSize={12} />
                      <Tooltip />
                      <Bar
                        dataKey="employees"
                        name="Employees"
                        fill="#4f46e5"
                        radius={[4, 4, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  Employees per Department
                </CardTitle>
                <CardDescription>
                  Active headcount across company departments
                </CardDescription>
              </CardHeader>
              <CardContent className="h-72">
                {dashboard.departmentDistribution.length === 0 ? (
                  <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                    No active departments configured yet.
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={dashboard.departmentDistribution}>
                      <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                      <XAxis dataKey="name" fontSize={12} />
                      <YAxis allowDecimals={false} fontSize={12} />
                      <Tooltip />
                      <Bar
                        dataKey="employees"
                        name="Employees"
                        fill="#10b981"
                        radius={[4, 4, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="cost-centers" className="mt-4 space-y-4">
          {isAdmin ? (
            <div className="flex justify-end">
              <Button
                onClick={() => {
                  setEditingCc(null);
                  setCcName("");
                  setCcCode("");
                  setCcBudget("");
                  setCcDesc("");
                  setCcOpen(true);
                }}
              >
                <Plus className="mr-2 h-4 w-4" />
                Add Cost Center
              </Button>
            </div>
          ) : null}
          <DataTable
            columns={ccColumns}
            data={costCenters}
            keyExtractor={(c) => c.id}
            emptyTitle="No cost centers configured"
          />
        </TabsContent>

        {isAdmin ? (
          <TabsContent value="company" className="mt-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  Company Profile & Organization Rules
                </CardTitle>
                <CardDescription>
                  Configure legal profile, default timezone/currency, transfer approval policy, and multi-team rule.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleSaveCompany} className="space-y-4">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label>Company Display Name *</Label>
                      <Input
                        required
                        value={companyName}
                        onChange={(e) => setCompanyName(e.target.value)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Legal Entity Name</Label>
                      <Input
                        value={legalName}
                        onChange={(e) => setLegalName(e.target.value)}
                      />
                    </div>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-4">
                    <div className="space-y-1.5">
                      <Label>Official Email</Label>
                      <Input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Phone</Label>
                      <Input
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Timezone</Label>
                      <Input
                        value={timezone}
                        onChange={(e) => setTimezone(e.target.value)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Currency</Label>
                      <Input
                        value={currency}
                        onChange={(e) => setCurrency(e.target.value)}
                      />
                    </div>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-3">
                    <div className="space-y-1.5">
                      <Label>City</Label>
                      <Input
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                      />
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
                  <div className="flex flex-wrap gap-6 pt-1 text-sm">
                    <label className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        className="h-4 w-4 rounded border-input accent-primary"
                        checked={requireTransferApproval}
                        onChange={(e) =>
                          setRequireTransferApproval(e.target.checked)
                        }
                      />
                      Require Admin Approval Workflow for Employee Transfers
                    </label>
                    <label className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        className="h-4 w-4 rounded border-input accent-primary"
                        checked={allowMultiTeam}
                        onChange={(e) => setAllowMultiTeam(e.target.checked)}
                      />
                      Allow Multi-Team Membership per Employee
                    </label>
                  </div>
                  <Button type="submit" disabled={savingCompany}>
                    {savingCompany
                      ? "Saving..."
                      : "Save Organization Settings"}
                  </Button>
                </form>
              </CardContent>
            </Card>
          </TabsContent>
        ) : null}
      </Tabs>

      <FormDialog
        open={ccOpen}
        onOpenChange={setCcOpen}
        title={editingCc ? "Edit Cost Center" : "Create Cost Center"}
        onSubmit={handleSaveCostCenter}
        isSubmitting={savingCc}
      >
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label>Cost Center Name *</Label>
            <Input
              required
              value={ccName}
              onChange={(e) => setCcName(e.target.value)}
              placeholder="R&D Engineering"
            />
          </div>
          <div className="space-y-1.5">
            <Label>Code *</Label>
            <Input
              required
              value={ccCode}
              onChange={(e) => setCcCode(e.target.value.toUpperCase())}
              placeholder="CC-ENG"
            />
          </div>
        </div>
        <div className="space-y-1.5">
          <Label>Annual Budget</Label>
          <Input
            type="number"
            min="0"
            value={ccBudget}
            onChange={(e) => setCcBudget(e.target.value)}
            placeholder="10000000"
          />
        </div>
        <div className="space-y-1.5">
          <Label>Description</Label>
          <Input
            value={ccDesc}
            onChange={(e) => setCcDesc(e.target.value)}
            placeholder="Optional budget notes"
          />
        </div>
      </FormDialog>
    </div>
  );
}
