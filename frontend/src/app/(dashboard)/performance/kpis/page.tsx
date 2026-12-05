"use client";

import { useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ErrorState } from "@/components/shared/ErrorState";
import { PageHeader } from "@/components/shared/PageHeader";
import { createKPI, fetchKPIs } from "@/services/hrms.service";
import type { KPIItem } from "@/types/hrms";

export default function PerformanceKPIsPage() {
  const [kpis, setKpis] = useState<KPIItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [category, setCategory] = useState("Productivity");
  const [targetValue, setTargetValue] = useState(90);
  const [weightage, setWeightage] = useState(25);

  const loadKPIs = async () => {
    setLoading(true);
    setError(null);
    const res = await fetchKPIs();
    if (!res.success) {
      setError(res.error.message);
      setLoading(false);
      return;
    }
    setKpis(res.data);
    setLoading(false);
  };

  useEffect(() => {
    void loadKPIs();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await createKPI({
      name,
      category,
      unit: "%",
      targetValue: Number(targetValue),
      weightage: Number(weightage),
    });
    if (!res.success) {
      setError(res.error.message);
      return;
    }
    setName("");
    void loadKPIs();
  };

  if (error) {
    return <ErrorState description={error} onRetry={() => void loadKPIs()} />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="KPI Management"
        description="Define measurable Key Performance Indicators and weightages."
      />

      <Card>
        <CardHeader>
          <CardTitle>Create KPI</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreate} className="grid gap-3 sm:grid-cols-4">
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="KPI name..."
              required
            />
            <Input
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="Category"
              required
            />
            <Input
              type="number"
              value={targetValue}
              onChange={(e) => setTargetValue(Number(e.target.value))}
              placeholder="Target"
              required
            />
            <Button type="submit">
              <Plus className="mr-1 h-4 w-4" />
              Add KPI
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="pt-6">
          {loading ? (
            <p className="text-sm text-muted-foreground">Loading KPIs...</p>
          ) : kpis.length === 0 ? (
            <p className="text-sm text-muted-foreground">No KPIs configured.</p>
          ) : (
            <div className="divide-y">
              {kpis.map((k) => (
                <div
                  key={k.id}
                  className="flex items-center justify-between py-3 text-sm"
                >
                  <div>
                    <p className="font-medium">{k.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {k.category} · Target: {k.targetValue}
                      {k.unit} · Weight: {k.weightage}%
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
