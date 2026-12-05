"use client";

import * as React from "react";
import { Layers, Plus, Sparkles, Edit2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DataTable, type DataTableColumn } from "@/components/shared/DataTable";
import { ErrorState } from "@/components/shared/ErrorState";
import { FormDialog } from "@/components/shared/FormDialog";
import { LoadingState } from "@/components/shared/LoadingState";
import { formatInr, getStatusBadgeLabel } from "@/components/payroll/payroll-formatters";
import { PageHeader } from "@/layouts/PageHeader";
import {
  createSalaryComponent,
  createSalaryStructure,
  fetchSalaryComponents,
  fetchSalaryStructures,
  seedStandardSalaryComponents,
  updateSalaryComponent,
  updateSalaryStructure,
} from "@/services/hrms.service";
import type {
  PayrollCalculationMethod,
  SalaryCalculationType,
  SalaryComponentCategory,
  SalaryComponentItem,
  SalaryStructureItem,
} from "@/types/hrms";

export function SalaryStructuresWorkspace() {
  const [components, setComponents] = React.useState<SalaryComponentItem[]>([]);
  const [structures, setStructures] = React.useState<SalaryStructureItem[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [reloadKey, setReloadKey] = React.useState(0);

  // Component modal state
  const [compModalOpen, setCompModalOpen] = React.useState(false);
  const [editingComp, setEditingComp] = React.useState<SalaryComponentItem | null>(
    null
  );
  const [compName, setCompName] = React.useState("");
  const [compCode, setCompCode] = React.useState("");
  const [compCategory, setCompCategory] =
    React.useState<SalaryComponentCategory>("EARNING");
  const [compCalcType, setCompCalcType] =
    React.useState<SalaryCalculationType>("FIXED");
  const [compDefaultVal, setCompDefaultVal] = React.useState("0");
  const [compTaxable, setCompTaxable] = React.useState(true);
  const [compStat, setCompStat] = React.useState(false);
  const [isSavingComp, setIsSavingComp] = React.useState(false);

  // Structure modal state
  const [structModalOpen, setStructModalOpen] = React.useState(false);
  const [editingStruct, setEditingStruct] =
    React.useState<SalaryStructureItem | null>(null);
  const [structName, setStructName] = React.useState("");
  const [structCode, setStructCode] = React.useState("");
  const [structDesc, setStructDesc] = React.useState("");
  const [calcMethod, setCalcMethod] =
    React.useState<PayrollCalculationMethod>("CALENDAR_DAYS");
  const [fixedPayableDays, setFixedPayableDays] = React.useState("30");
  const [selectedLines, setSelectedLines] = React.useState<
    Array<{
      salaryComponentId: string;
      calculationType: SalaryCalculationType;
      value: string;
      enabled: boolean;
    }>
  >([]);
  const [isSavingStruct, setIsSavingStruct] = React.useState(false);

  const triggerReload = React.useCallback(() => {
    setIsLoading(true);
    setReloadKey((k) => k + 1);
  }, []);

  React.useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const [compRes, structRes] = await Promise.all([
          fetchSalaryComponents(),
          fetchSalaryStructures(),
        ]);
        if (cancelled) return;
        if (!compRes.success) {
          setError(compRes.error.message);
          return;
        }
        if (!structRes.success) {
          setError(structRes.error.message);
          return;
        }
        setError(null);
        setComponents(compRes.data ?? []);
        setStructures(structRes.data ?? []);
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Failed to load salary structures & components"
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

  async function handleSeedComponents() {
    const res = await seedStandardSalaryComponents();
    if (!res.success) {
      toast.error(res.error.message);
      return;
    }
    toast.success("Standard Indian IT salary components synchronized");
    triggerReload();
  }

  function openNewComponent() {
    setEditingComp(null);
    setCompName("");
    setCompCode("");
    setCompCategory("EARNING");
    setCompCalcType("FIXED");
    setCompDefaultVal("0");
    setCompTaxable(true);
    setCompStat(false);
    setCompModalOpen(true);
  }

  function openEditComponent(c: SalaryComponentItem) {
    setEditingComp(c);
    setCompName(c.name);
    setCompCode(c.code);
    setCompCategory(c.category);
    setCompCalcType(c.calculationType);
    setCompDefaultVal(String(c.defaultValue));
    setCompTaxable(c.isTaxable);
    setCompStat(c.isStatutoryApplicable);
    setCompModalOpen(true);
  }

  async function handleSaveComponent(e: React.FormEvent) {
    e.preventDefault();
    setIsSavingComp(true);
    try {
      const payload = {
        name: compName,
        code: compCode,
        category: compCategory,
        calculationType: compCalcType,
        defaultValue: Number(compDefaultVal || 0),
        isTaxable: compTaxable,
        isStatutoryApplicable: compStat,
      };
      const res = editingComp
        ? await updateSalaryComponent(editingComp.id, payload)
        : await createSalaryComponent(payload);
      if (!res.success) {
        toast.error(res.error.message);
        return;
      }
      toast.success(
        editingComp ? "Component updated" : "Component created"
      );
      setCompModalOpen(false);
      triggerReload();
    } finally {
      setIsSavingComp(false);
    }
  }

  function openNewStructure() {
    setEditingStruct(null);
    setStructName("");
    setStructCode("");
    setStructDesc("");
    setCalcMethod("CALENDAR_DAYS");
    setFixedPayableDays("30");
    setSelectedLines(
      components
        .filter((c) => c.isActive)
        .map((c) => ({
          salaryComponentId: c.id,
          calculationType: c.calculationType,
          value: String(c.defaultValue),
          enabled: ["BASIC", "HRA", "SPECIAL_ALLOWANCE", "PF_EMPLOYER"].includes(
            c.code
          ),
        }))
    );
    setStructModalOpen(true);
  }

  function openEditStructure(s: SalaryStructureItem) {
    setEditingStruct(s);
    setStructName(s.name);
    setStructCode(s.code);
    setStructDesc(s.description ?? "");
    setCalcMethod(s.calculationMethod);
    setFixedPayableDays(String(s.fixedPayableDays));
    const existingMap = new Map(
      s.components.map((sc) => [sc.salaryComponentId, sc])
    );
    setSelectedLines(
      components
        .filter((c) => c.isActive || existingMap.has(c.id))
        .map((c) => {
          const ex = existingMap.get(c.id);
          return {
            salaryComponentId: c.id,
            calculationType: ex ? ex.calculationType : c.calculationType,
            value: ex ? String(ex.value) : String(c.defaultValue),
            enabled: Boolean(ex),
          };
        })
    );
    setStructModalOpen(true);
  }

  async function handleSaveStructure(e: React.FormEvent) {
    e.preventDefault();
    const enabledLines = selectedLines
      .filter((l) => l.enabled)
      .map((l, idx) => ({
        salaryComponentId: l.salaryComponentId,
        calculationType: l.calculationType,
        value: Number(l.value || 0),
        sortOrder: idx,
      }));
    if (enabledLines.length === 0) {
      toast.error("Select at least one salary component for this structure");
      return;
    }

    setIsSavingStruct(true);
    try {
      const payload = {
        name: structName,
        code: structCode,
        description: structDesc || undefined,
        calculationMethod: calcMethod,
        fixedPayableDays: Number(fixedPayableDays || 30),
        components: enabledLines,
      };
      const res = editingStruct
        ? await updateSalaryStructure(editingStruct.id, payload)
        : await createSalaryStructure(payload);
      if (!res.success) {
        toast.error(res.error.message);
        return;
      }
      toast.success(
        editingStruct ? "Salary structure updated" : "Salary structure created"
      );
      setStructModalOpen(false);
      triggerReload();
    } finally {
      setIsSavingStruct(false);
    }
  }

  if (isLoading) return <LoadingState variant="page" />;
  if (error) return <ErrorState description={error} onRetry={triggerReload} />;

  const structureColumns: DataTableColumn<SalaryStructureItem>[] = [
    {
      key: "name",
      header: "Structure",
      cell: (row) => (
        <div>
          <p className="font-medium text-foreground">{row.name}</p>
          <p className="text-xs text-muted-foreground">{row.code}</p>
        </div>
      ),
    },
    {
      key: "method",
      header: "Pay Basis",
      cell: (row) => (
        <span className="text-xs">
          {getStatusBadgeLabel(row.calculationMethod)}
          {row.calculationMethod === "FIXED_PAYABLE_DAYS"
            ? ` (${row.fixedPayableDays}d)`
            : ""}
        </span>
      ),
    },
    {
      key: "components",
      header: "Components",
      cell: (row) => (
        <div className="flex flex-wrap gap-1">
          {row.components.slice(0, 4).map((sc) => (
            <Badge key={sc.id} variant="outline" className="text-[11px]">
              {sc.salaryComponent.code}: {sc.value}
              {sc.calculationType === "FIXED" ? "" : "%"}
            </Badge>
          ))}
          {row.components.length > 4 ? (
            <Badge variant="secondary" className="text-[11px]">
              +{row.components.length - 4} more
            </Badge>
          ) : null}
        </div>
      ),
    },
    {
      key: "assignments",
      header: "Employees",
      cell: (row) => row._count?.assignments ?? 0,
    },
    {
      key: "actions",
      header: "",
      className: "text-right",
      cell: (row) => (
        <Button
          size="sm"
          variant="outline"
          onClick={() => openEditStructure(row)}
        >
          <Edit2 className="mr-1.5 h-3.5 w-3.5" />
          Edit
        </Button>
      ),
    },
  ];

  const componentColumns: DataTableColumn<SalaryComponentItem>[] = [
    {
      key: "name",
      header: "Component",
      cell: (row) => (
        <div>
          <p className="font-medium text-foreground">{row.name}</p>
          <p className="text-xs text-muted-foreground">{row.code}</p>
        </div>
      ),
    },
    {
      key: "category",
      header: "Category",
      cell: (row) => (
        <Badge
          variant={
            row.category === "EARNING"
              ? "success"
              : row.category === "DEDUCTION"
                ? "destructive"
                : "info"
          }
        >
          {getStatusBadgeLabel(row.category)}
        </Badge>
      ),
    },
    {
      key: "basis",
      header: "Default Formula",
      cell: (row) =>
        row.calculationType === "FIXED"
          ? formatInr(row.defaultValue)
          : `${row.defaultValue}% (${getStatusBadgeLabel(row.calculationType)})`,
    },
    {
      key: "flags",
      header: "Tax / Statutory",
      cell: (row) => (
        <div className="flex gap-1.5 text-xs">
          <Badge variant={row.isTaxable ? "warning" : "secondary"}>
            {row.isTaxable ? "Taxable" : "Non-Taxable"}
          </Badge>
          {row.isStatutoryApplicable ? (
            <Badge variant="info">Statutory Base</Badge>
          ) : null}
        </div>
      ),
    },
    {
      key: "actions",
      header: "",
      className: "text-right",
      cell: (row) => (
        <Button
          size="sm"
          variant="ghost"
          onClick={() => openEditComponent(row)}
        >
          Edit
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Salary Components & Structures"
        description="Configure earnings, deductions, employer contributions, and reusable CTC templates."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => void handleSeedComponents()}>
              <Sparkles className="mr-2 h-4 w-4" />
              Sync Standard Components
            </Button>
            <Button variant="outline" onClick={openNewComponent}>
              <Plus className="mr-2 h-4 w-4" />
              New Component
            </Button>
            <Button onClick={openNewStructure}>
              <Layers className="mr-2 h-4 w-4" />
              New Salary Structure
            </Button>
          </div>
        }
      />

      <Tabs defaultValue="structures">
        <TabsList>
          <TabsTrigger value="structures">
            Salary Structures ({structures.length})
          </TabsTrigger>
          <TabsTrigger value="components">
            Salary Components ({components.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="structures" className="mt-4">
          <DataTable
            columns={structureColumns}
            data={structures}
            keyExtractor={(s) => s.id}
            emptyTitle="No salary structures created yet"
            emptyDescription="Sync standard components first, then create your company CTC templates."
          />
        </TabsContent>

        <TabsContent value="components" className="mt-4">
          <DataTable
            columns={componentColumns}
            data={components}
            keyExtractor={(c) => c.id}
            emptyTitle="No salary components found"
            emptyDescription="Click Sync Standard Components or add custom earnings/deductions."
          />
        </TabsContent>
      </Tabs>

      <FormDialog
        open={compModalOpen}
        onOpenChange={setCompModalOpen}
        title={editingComp ? "Edit Salary Component" : "Create Salary Component"}
        onSubmit={handleSaveComponent}
        isSubmitting={isSavingComp}
      >
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label>Name</Label>
            <Input
              required
              value={compName}
              onChange={(e) => setCompName(e.target.value)}
              placeholder="House Rent Allowance"
            />
          </div>
          <div className="space-y-1.5">
            <Label>Code</Label>
            <Input
              required
              value={compCode}
              disabled={Boolean(editingComp)}
              onChange={(e) => setCompCode(e.target.value.toUpperCase())}
              placeholder="HRA"
            />
          </div>
        </div>
        <div className="grid grid-cols-3 gap-3">
          <div className="space-y-1.5">
            <Label>Category</Label>
            <Select
              value={compCategory}
              onValueChange={(v) => setCompCategory(v as SalaryComponentCategory)}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="EARNING">Earning</SelectItem>
                <SelectItem value="DEDUCTION">Deduction</SelectItem>
                <SelectItem value="EMPLOYER_CONTRIBUTION">
                  Employer Contrib
                </SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Calculation Basis</Label>
            <Select
              value={compCalcType}
              onValueChange={(v) => setCompCalcType(v as SalaryCalculationType)}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="FIXED">Fixed Amount</SelectItem>
                <SelectItem value="PERCENTAGE_OF_CTC">% of CTC</SelectItem>
                <SelectItem value="PERCENTAGE_OF_BASIC">% of Basic</SelectItem>
                <SelectItem value="PERCENTAGE_OF_GROSS">% of Gross</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Default Value</Label>
            <Input
              type="number"
              min="0"
              step="0.01"
              value={compDefaultVal}
              onChange={(e) => setCompDefaultVal(e.target.value)}
            />
          </div>
        </div>
        <div className="flex gap-6 pt-2">
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="h-4 w-4 rounded border-input accent-primary"
              checked={compTaxable}
              onChange={(e) => setCompTaxable(e.target.checked)}
            />
            Taxable Income Component
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="h-4 w-4 rounded border-input accent-primary"
              checked={compStat}
              onChange={(e) => setCompStat(e.target.checked)}
            />
            Statutory Wage Applicable
          </label>
        </div>
      </FormDialog>

      <FormDialog
        open={structModalOpen}
        onOpenChange={setStructModalOpen}
        title={editingStruct ? "Edit Salary Structure" : "Create Salary Structure"}
        maxWidthClassName="sm:max-w-2xl"
        onSubmit={handleSaveStructure}
        isSubmitting={isSavingStruct}
      >
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label>Structure Name</Label>
            <Input
              required
              value={structName}
              onChange={(e) => setStructName(e.target.value)}
              placeholder="Standard IT Grade L2"
            />
          </div>
          <div className="space-y-1.5">
            <Label>Structure Code</Label>
            <Input
              required
              disabled={Boolean(editingStruct)}
              value={structCode}
              onChange={(e) => setStructCode(e.target.value.toUpperCase())}
              placeholder="IT-L2"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label>Monthly Pay Calculation Method</Label>
            <Select
              value={calcMethod}
              onValueChange={(v) => setCalcMethod(v as PayrollCalculationMethod)}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="CALENDAR_DAYS">Calendar Days (28-31)</SelectItem>
                <SelectItem value="FIXED_PAYABLE_DAYS">
                  Fixed Payable Days (e.g. 30)
                </SelectItem>
                <SelectItem value="WORKING_DAYS">
                  Standard Working Days (Excl. Offs/Holidays)
                </SelectItem>
              </SelectContent>
            </Select>
          </div>
          {calcMethod === "FIXED_PAYABLE_DAYS" ? (
            <div className="space-y-1.5">
              <Label>Fixed Days Divisor</Label>
              <Input
                type="number"
                min="20"
                max="31"
                value={fixedPayableDays}
                onChange={(e) => setFixedPayableDays(e.target.value)}
              />
            </div>
          ) : (
            <div className="space-y-1.5">
              <Label>Description</Label>
              <Input
                value={structDesc}
                onChange={(e) => setStructDesc(e.target.value)}
                placeholder="Optional description"
              />
            </div>
          )}
        </div>

        <Card>
          <CardHeader className="py-3">
            <CardTitle className="text-sm">Structure Components</CardTitle>
          </CardHeader>
          <CardContent className="max-h-64 space-y-2 overflow-y-auto">
            {selectedLines.map((line, idx) => {
              const meta = components.find((c) => c.id === line.salaryComponentId);
              if (!meta) return null;
              return (
                <div
                  key={line.salaryComponentId}
                  className="grid grid-cols-12 items-center gap-2 rounded-md border px-2.5 py-2 text-xs"
                >
                  <label className="col-span-5 flex items-center gap-2 font-medium">
                    <input
                      type="checkbox"
                      className="h-4 w-4 rounded border-input accent-primary"
                      checked={line.enabled}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setSelectedLines((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, enabled: checked } : item
                          )
                        );
                      }}
                    />
                    <span className="truncate">
                      {meta.name} ({meta.code})
                    </span>
                  </label>
                  <div className="col-span-4">
                    <Select
                      value={line.calculationType}
                      disabled={!line.enabled}
                      onValueChange={(v) => {
                        setSelectedLines((prev) =>
                          prev.map((item, i) =>
                            i === idx
                              ? { ...item, calculationType: v as SalaryCalculationType }
                              : item
                          )
                        );
                      }}
                    >
                      <SelectTrigger className="h-8 text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="FIXED">Fixed</SelectItem>
                        <SelectItem value="PERCENTAGE_OF_CTC">% of CTC</SelectItem>
                        <SelectItem value="PERCENTAGE_OF_BASIC">% of Basic</SelectItem>
                        <SelectItem value="PERCENTAGE_OF_GROSS">% of Gross</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="col-span-3">
                    <Input
                      type="number"
                      min="0"
                      step="0.01"
                      disabled={!line.enabled}
                      className="h-8 text-xs"
                      value={line.value}
                      onChange={(e) => {
                        const val = e.target.value;
                        setSelectedLines((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, value: val } : item
                          )
                        );
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      </FormDialog>
    </div>
  );
}
