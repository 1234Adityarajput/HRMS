"use client";

import * as React from "react";
import { Plus, ShieldCheck, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { DataTable, type DataTableColumn } from "@/components/shared/DataTable";
import { ErrorState } from "@/components/shared/ErrorState";
import { FormDialog } from "@/components/shared/FormDialog";
import { LoadingState } from "@/components/shared/LoadingState";
import { getCurrentFinancialYear } from "@/components/payroll/payroll-formatters";
import { PageHeader } from "@/layouts/PageHeader";
import {
  fetchStatutoryConfigurations,
  saveStatutoryConfiguration,
} from "@/services/hrms.service";
import type { StatutoryConfigurationItem, StatutoryType } from "@/types/hrms";

const STATUTORY_PRESETS: Record<
  StatutoryType,
  { name: string; stateCode?: string; financialYear?: string; rulesJson: Record<string, unknown> }
> = {
  PF: {
    name: "EPF Statutory Standard (12% / ₹15,000 Wage Cap)",
    rulesJson: {
      employeeRatePercent: 12,
      employerRatePercent: 12,
      wageCeiling: 15000,
      enforceWageCeiling: true,
      applicableComponentCodes: ["BASIC"],
    },
  },
  ESI: {
    name: "ESIC Statutory Standard (0.75% Emp / 3.25% Empr)",
    rulesJson: {
      employeeRatePercent: 0.75,
      employerRatePercent: 3.25,
      maxGrossThreshold: 21000,
    },
  },
  PROFESSIONAL_TAX: {
    name: "Karnataka Professional Tax Slabs",
    stateCode: "KA",
    rulesJson: {
      slabs: [
        { minGross: 0, maxGross: 14999.99, taxAmount: 0 },
        { minGross: 15000, maxGross: 24999.99, taxAmount: 150 },
        { minGross: 25000, maxGross: null, taxAmount: 200 },
      ],
    },
  },
  TDS: {
    name: "India Union Budget TDS Slabs",
    financialYear: getCurrentFinancialYear(),
    rulesJson: {
      standardDeduction: 75000,
      cessRatePercent: 4,
      newRegimeSlabs: [
        { upTo: 400000, ratePercent: 0 },
        { upTo: 800000, ratePercent: 5 },
        { upTo: 1200000, ratePercent: 10 },
        { upTo: 1600000, ratePercent: 15 },
        { upTo: 2000000, ratePercent: 20 },
        { upTo: 2400000, ratePercent: 25 },
        { upTo: null, ratePercent: 30 },
      ],
      oldRegimeSlabs: [
        { upTo: 250000, ratePercent: 0 },
        { upTo: 500000, ratePercent: 5 },
        { upTo: 1000000, ratePercent: 20 },
        { upTo: null, ratePercent: 30 },
      ],
    },
  },
};

export function StatutoryConfigWorkspace() {
  const [configs, setConfigs] = React.useState<StatutoryConfigurationItem[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [reloadKey, setReloadKey] = React.useState(0);

  const [modalOpen, setModalOpen] = React.useState(false);
  const [statType, setStatType] = React.useState<StatutoryType>("PF");
  const [name, setName] = React.useState("");
  const [stateCode, setStateCode] = React.useState("");
  const [financialYear, setFinancialYear] = React.useState("");
  const [effectiveFrom, setEffectiveFrom] = React.useState(
    new Date().toISOString().slice(0, 10)
  );
  const [rulesText, setRulesText] = React.useState("");
  const [isSaving, setIsSaving] = React.useState(false);
  const [isSeedingAll, setIsSeedingAll] = React.useState(false);

  const triggerReload = React.useCallback(() => {
    setIsLoading(true);
    setReloadKey((k) => k + 1);
  }, []);

  React.useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const res = await fetchStatutoryConfigurations();
        if (cancelled) return;
        if (!res.success) {
          setError(res.error.message);
          return;
        }
        setError(null);
        setConfigs(res.data ?? []);
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Failed to load statutory configs"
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

  function openNewModal(type: StatutoryType = "PF") {
    const preset = STATUTORY_PRESETS[type];
    setStatType(type);
    setName(preset.name);
    setStateCode(preset.stateCode ?? "");
    setFinancialYear(preset.financialYear ?? "");
    setRulesText(JSON.stringify(preset.rulesJson, null, 2));
    setModalOpen(true);
  }

  async function handleInitializeAllPresets() {
    setIsSeedingAll(true);
    try {
      const today = new Date().toISOString().slice(0, 10);
      for (const type of ["PF", "ESI", "PROFESSIONAL_TAX", "TDS"] as StatutoryType[]) {
        const p = STATUTORY_PRESETS[type];
        await saveStatutoryConfiguration({
          statutoryType: type,
          name: p.name,
          stateCode: p.stateCode ?? null,
          financialYear: p.financialYear ?? null,
          effectiveFrom: today,
          rulesJson: p.rulesJson,
        });
      }
      toast.success("All 4 Indian statutory rules configured & versioned");
      triggerReload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Preset save failed");
    } finally {
      setIsSeedingAll(false);
    }
  }

  async function handleSaveConfig(e: React.FormEvent) {
    e.preventDefault();
    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(rulesText) as Record<string, unknown>;
    } catch {
      toast.error("Invalid JSON syntax in Rules Configuration");
      return;
    }

    setIsSaving(true);
    try {
      const res = await saveStatutoryConfiguration({
        statutoryType: statType,
        name,
        stateCode: stateCode || null,
        financialYear: financialYear || null,
        effectiveFrom,
        rulesJson: parsed,
      });
      if (!res.success) {
        toast.error(res.error.message);
        return;
      }
      toast.success("Statutory rule version activated");
      setModalOpen(false);
      triggerReload();
    } finally {
      setIsSaving(false);
    }
  }

  if (isLoading) return <LoadingState variant="page" />;
  if (error) return <ErrorState description={error} onRetry={triggerReload} />;

  const columns: DataTableColumn<StatutoryConfigurationItem>[] = [
    {
      key: "type",
      header: "Statutory Rule",
      cell: (row) => (
        <div className="flex items-center gap-2">
          <Badge variant="info">{row.statutoryType.replace(/_/g, " ")}</Badge>
          <span className="font-medium text-foreground">{row.name}</span>
        </div>
      ),
    },
    {
      key: "scope",
      header: "State / FY",
      cell: (row) => row.stateCode ?? row.financialYear ?? "Company-wide",
    },
    {
      key: "version",
      header: "Version",
      cell: (row) => (
        <div className="flex items-center gap-2">
          <span>v{row.version}</span>
          <Badge variant={row.isActive ? "success" : "secondary"}>
            {row.isActive ? "Active" : "Superseded"}
          </Badge>
        </div>
      ),
    },
    {
      key: "effective",
      header: "Effective From",
      cell: (row) => new Date(row.effectiveFrom).toLocaleDateString("en-IN"),
    },
    {
      key: "summary",
      header: "Rule Parameters",
      cell: (row) => (
        <code className="block max-w-md truncate rounded bg-muted px-2 py-1 text-[11px]">
          {JSON.stringify(row.rulesJson)}
        </code>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Statutory Compliance Configuration"
        description="Manage versioned, effective-dated PF, ESI, State-wise Professional Tax, and Income Tax (TDS) slabs with zero hardcoded rates."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              disabled={isSeedingAll}
              onClick={() => void handleInitializeAllPresets()}
            >
              <Sparkles className="mr-2 h-4 w-4" />
              {isSeedingAll ? "Saving..." : "Initialize India Standard Rules"}
            </Button>
            <Button onClick={() => openNewModal("PF")}>
              <Plus className="mr-2 h-4 w-4" />
              Add / Update Rule Version
            </Button>
          </div>
        }
      />

      <DataTable
        columns={columns}
        data={configs}
        keyExtractor={(c) => c.id}
        emptyTitle="No statutory rules configured yet"
        emptyDescription="Click 'Initialize India Standard Rules' or add custom PF, ESI, PT, and TDS configurations."
      />

      <FormDialog
        open={modalOpen}
        onOpenChange={setModalOpen}
        title="Configure Statutory Rule Version"
        description="Saving creates a new active version while preserving historical rule snapshots for auditability."
        maxWidthClassName="sm:max-w-2xl"
        onSubmit={handleSaveConfig}
        isSubmitting={isSaving}
      >
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label>Statutory Type</Label>
            <Select
              value={statType}
              onValueChange={(v) => {
                const t = v as StatutoryType;
                const p = STATUTORY_PRESETS[t];
                setStatType(t);
                setName(p.name);
                setStateCode(p.stateCode ?? "");
                setFinancialYear(p.financialYear ?? "");
                setRulesText(JSON.stringify(p.rulesJson, null, 2));
              }}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="PF">Provident Fund (PF)</SelectItem>
                <SelectItem value="ESI">Employee State Insurance (ESI)</SelectItem>
                <SelectItem value="PROFESSIONAL_TAX">Professional Tax (PT)</SelectItem>
                <SelectItem value="TDS">Income Tax Slabs (TDS)</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Effective From</Label>
            <Input
              type="date"
              required
              value={effectiveFrom}
              onChange={(e) => setEffectiveFrom(e.target.value)}
            />
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div className="col-span-2 space-y-1.5">
            <Label>Configuration Title</Label>
            <Input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          {statType === "PROFESSIONAL_TAX" ? (
            <div className="space-y-1.5">
              <Label>State Code (e.g. KA, MH)</Label>
              <Input
                value={stateCode}
                onChange={(e) => setStateCode(e.target.value.toUpperCase())}
                placeholder="KA"
              />
            </div>
          ) : statType === "TDS" ? (
            <div className="space-y-1.5">
              <Label>Financial Year</Label>
              <Input
                value={financialYear}
                onChange={(e) => setFinancialYear(e.target.value)}
                placeholder="2025-2026"
              />
            </div>
          ) : (
            <div className="flex items-end pb-2 text-xs text-muted-foreground">
              <ShieldCheck className="mr-1.5 h-4 w-4 text-primary" />
              Company-wide rule
            </div>
          )}
        </div>

        <div className="space-y-1.5">
          <Label>Dynamic Rules Configuration (JSON)</Label>
          <textarea
            rows={10}
            className="flex min-h-[160px] w-full rounded-md border border-input bg-background px-3 py-2 font-mono text-xs ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            value={rulesText}
            onChange={(e) => setRulesText(e.target.value)}
          />
        </div>
      </FormDialog>
    </div>
  );
}
