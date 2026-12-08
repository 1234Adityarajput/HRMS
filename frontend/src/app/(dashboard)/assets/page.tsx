"use client";

import { useEffect, useState } from "react";
import { Plus, RotateCcw, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ErrorState } from "@/components/shared/ErrorState";
import { PageHeader } from "@/components/shared/PageHeader";
import { ExportButtons } from "@/components/shared/ExportButtons";
import {
  createAsset,
  createAssetCategory,
  fetchAssetCategories,
  fetchAssetDashboard,
  fetchAssets,
  returnAsset,
} from "@/services/hrms.service";
import type {
  AssetCategoryItem,
  AssetDashboardData,
  AssetItem,
} from "@/types/hrms";

export default function AssetsPage() {
  const [dashboard, setDashboard] = useState<AssetDashboardData | null>(null);
  const [assets, setAssets] = useState<AssetItem[]>([]);
  const [categories, setCategories] = useState<AssetCategoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [catName, setCatName] = useState("");
  const [assetName, setAssetName] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [serialNumber, setSerialNumber] = useState("");

  const loadData = async () => {
    setLoading(true);
    setError(null);
    const [dashRes, listRes, catRes] = await Promise.all([
      fetchAssetDashboard(),
      fetchAssets(),
      fetchAssetCategories(),
    ]);
    if (!listRes.success) {
      setError(listRes.error.message);
      setLoading(false);
      return;
    }
    setAssets(listRes.data);
    if (dashRes.success) setDashboard(dashRes.data);
    if (catRes.success) {
      setCategories(catRes.data);
      if (!categoryId && catRes.data.length > 0 && catRes.data[0]) {
        setCategoryId(catRes.data[0].id);
      }
    }
    setLoading(false);
  };

  useEffect(() => {
    void loadData();
  }, []);

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!catName.trim()) return;
    const res = await createAssetCategory({ name: catName.trim() });
    if (!res.success) setError(res.error.message);
    else {
      setCatName("");
      void loadData();
    }
  };

  const handleAddAsset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!categoryId || !assetName.trim()) return;
    const res = await createAsset({
      categoryId,
      name: assetName.trim(),
      serialNumber: serialNumber.trim() || null,
    });
    if (!res.success) setError(res.error.message);
    else {
      setAssetName("");
      setSerialNumber("");
      void loadData();
    }
  };

  const handleReturn = async (allocationId: string) => {
    const res = await returnAsset(allocationId);
    if (!res.success) setError(res.error.message);
    else void loadData();
  };

  if (error) {
    return <ErrorState description={error} onRetry={() => void loadData()} />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Asset Management"
        description="Manage company asset inventory, categories, allocations, and returns."
      />
      <ExportButtons data={assets} filename="assets" />

      {dashboard && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Total Assets
              </CardTitle>
            </CardHeader>
            <CardContent className="text-2xl font-bold">
              {dashboard.totalAssets}
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Available
              </CardTitle>
            </CardHeader>
            <CardContent className="text-2xl font-bold">
              {dashboard.available}
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Allocated
              </CardTitle>
            </CardHeader>
            <CardContent className="text-2xl font-bold">
              {dashboard.allocated}
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Pending Requests
              </CardTitle>
            </CardHeader>
            <CardContent className="text-2xl font-bold">
              {dashboard.pendingRequests}
            </CardContent>
          </Card>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Add Asset Category</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleAddCategory} className="flex gap-2">
              <Input
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
                placeholder="Category name (e.g. Laptop)"
                required
              />
              <Button type="submit">
                <Plus className="mr-1 h-4 w-4" />
                Add
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Add Asset</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleAddAsset} className="grid gap-2 sm:grid-cols-3">
              <select
                className="h-9 rounded-md border bg-background px-2 text-sm"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                required
              >
                <option value="">Category...</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <Input
                value={assetName}
                onChange={(e) => setAssetName(e.target.value)}
                placeholder="Asset name"
                required
              />
              <Input
                value={serialNumber}
                onChange={(e) => setSerialNumber(e.target.value)}
                placeholder="Serial #"
              />
              <Button type="submit" className="sm:col-span-3 w-fit">
                <Plus className="mr-1 h-4 w-4" />
                Add Asset
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Asset Inventory ({assets.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-muted-foreground">Loading...</p>
          ) : assets.length === 0 ? (
            <p className="text-sm text-muted-foreground">No assets recorded.</p>
          ) : (
            <div className="divide-y">
              {assets.map((a) => {
                const activeAlloc = a.allocations?.[0];
                return (
                  <div
                    key={a.id}
                    className="flex flex-wrap items-center justify-between gap-4 py-3 text-sm"
                  >
                    <div>
                      <p className="font-medium">
                        <span className="mr-2 font-mono text-xs text-muted-foreground">
                          {a.assetCode}
                        </span>
                        {a.name}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {a.category?.name} · SN: {a.serialNumber || "N/A"}
                        {activeAlloc
                          ? ` · Assigned to ${activeAlloc.employee.firstName} ${activeAlloc.employee.lastName}`
                          : ""}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="rounded bg-muted px-2 py-0.5 text-xs">
                        {a.status}
                      </span>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-destructive hover:text-destructive"
                        onClick={async () => {
                          const res = await fetch(`/api/assets/${a.id}`, {
                            method: "DELETE",
                            credentials: "include",
                          });
                          if (res.ok) await loadData();
                        }}
                        title="Delete asset"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                      {activeAlloc && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => void handleReturn(activeAlloc.id)}
                        >
                          <RotateCcw className="mr-1 h-3 w-3" />
                          Return
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
