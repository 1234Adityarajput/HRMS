"use client";

import { useEffect, useState } from "react";
import { Play, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ErrorState } from "@/components/shared/ErrorState";
import { PageHeader } from "@/components/shared/PageHeader";
import {
  createPerformanceCycle,
  fetchPerformanceCycles,
  updatePerformanceCycleStatus,
} from "@/services/hrms.service";
import type { PerformanceCycleItem } from "@/types/hrms";

export default function PerformanceCyclesPage() {
  const [cycles, setCycles] = useState<PerformanceCycleItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);

  const [name, setName] = useState("");
  const [frequency, setFrequency] = useState("QUARTERLY");
  const [startDate, setStartDate] = useState("2026-10-01");
  const [endDate, setEndDate] = useState("2026-12-31");

  const loadCycles = async () => {
    setLoading(true);
    setError(null);
    const res = await fetchPerformanceCycles();
    if (!res.success) {
      setError(res.error.message);
      setLoading(false);
      return;
    }
    setCycles(res.data);
    setLoading(false);
  };

  useEffect(() => {
    void loadCycles();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await createPerformanceCycle({
      name,
      frequency,
      startDate,
      endDate,
      goalWeight: 40,
      kpiWeight: 40,
      competencyWeight: 20,
    });
    if (!res.success) {
      setError(res.error.message);
      return;
    }
    setName("");
    setShowCreate(false);
    void loadCycles();
  };

  const handleActivate = async (id: string) => {
    const res = await updatePerformanceCycleStatus(id, "ACTIVE");
    if (!res.success) {
      setError(res.error.message);
      return;
    }
    void loadCycles();
  };

  if (error) {
    return <ErrorState description={error} onRetry={() => void loadCycles()} />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Review Cycles"
        description="Configure and launch company performance review cycles."
        actions={
          <Button size="sm" onClick={() => setShowCreate((v) => !v)}>
            <Plus className="mr-2 h-4 w-4" />
            New Cycle
          </Button>
        }
      />

      {showCreate && (
        <Card>
          <CardHeader>
            <CardTitle>Create Review Cycle</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreate} className="grid gap-3 sm:grid-cols-4">
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Cycle name (e.g. Q4 2026)"
                required
              />
              <select
                className="h-9 rounded-md border bg-background px-2 text-sm"
                value={frequency}
                onChange={(e) => setFrequency(e.target.value)}
              >
                <option value="MONTHLY">Monthly</option>
                <option value="QUARTERLY">Quarterly</option>
                <option value="HALF_YEARLY">Half-Yearly</option>
                <option value="ANNUALLY">Annually</option>
              </select>
              <Input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                required
              />
              <Input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                required
              />
              <Button type="submit" className="w-fit">
                Create Cycle
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardContent className="pt-6">
          {loading ? (
            <p className="text-sm text-muted-foreground">Loading cycles...</p>
          ) : cycles.length === 0 ? (
            <p className="text-sm text-muted-foreground">No review cycles yet.</p>
          ) : (
            <div className="divide-y">
              {cycles.map((c) => (
                <div
                  key={c.id}
                  className="flex flex-wrap items-center justify-between gap-4 py-3 text-sm"
                >
                  <div>
                    <p className="font-medium">{c.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {c.frequency} · {c.startDate.slice(0, 10)} to{" "}
                      {c.endDate.slice(0, 10)} · {c._count?.reviews ?? 0} reviews
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="rounded bg-muted px-2 py-0.5 text-xs">
                      {c.status}
                    </span>
                    {c.status === "DRAFT" && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => void handleActivate(c.id)}
                      >
                        <Play className="mr-1 h-3 w-3" />
                        Activate
                      </Button>
                    )}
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
