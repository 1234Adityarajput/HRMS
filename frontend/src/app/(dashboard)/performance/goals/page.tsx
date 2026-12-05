"use client";

import { useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ErrorState } from "@/components/shared/ErrorState";
import { PageHeader } from "@/components/shared/PageHeader";
import {
  createPerformanceGoal,
  fetchPerformanceGoals,
  updatePerformanceGoal,
} from "@/services/hrms.service";
import type { PerformanceGoalItem } from "@/types/hrms";

export default function PerformanceGoalsPage() {
  const [goals, setGoals] = useState<PerformanceGoalItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [priority, setPriority] = useState("MEDIUM");

  const loadGoals = async () => {
    setLoading(true);
    setError(null);
    const res = await fetchPerformanceGoals();
    if (!res.success) {
      setError(res.error.message);
      setLoading(false);
      return;
    }
    setGoals(res.data);
    setLoading(false);
  };

  useEffect(() => {
    void loadGoals();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const res = await createPerformanceGoal({ title: title.trim(), priority });
    if (!res.success) {
      setError(res.error.message);
      return;
    }
    setTitle("");
    void loadGoals();
  };

  const handleMarkComplete = async (id: string) => {
    const res = await updatePerformanceGoal(id, {
      progressPercent: 100,
      status: "COMPLETED",
    });
    if (!res.success) {
      setError(res.error.message);
      return;
    }
    void loadGoals();
  };

  if (error) {
    return <ErrorState description={error} onRetry={() => void loadGoals()} />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Goals & Objectives"
        description="Track SMART goals and completion progress."
      />

      <Card>
        <CardHeader>
          <CardTitle>Add Goal</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreate} className="flex flex-wrap gap-3">
            <Input
              className="flex-1 min-w-[220px]"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Goal title..."
              required
            />
            <select
              className="h-9 rounded-md border bg-background px-3 text-sm"
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
            >
              <option value="LOW">Low</option>
              <option value="MEDIUM">Medium</option>
              <option value="HIGH">High</option>
              <option value="CRITICAL">Critical</option>
            </select>
            <Button type="submit">
              <Plus className="mr-1 h-4 w-4" />
              Add Goal
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="pt-6">
          {loading ? (
            <p className="text-sm text-muted-foreground">Loading goals...</p>
          ) : goals.length === 0 ? (
            <p className="text-sm text-muted-foreground">No goals found.</p>
          ) : (
            <div className="divide-y">
              {goals.map((g) => (
                <div
                  key={g.id}
                  className="flex flex-wrap items-center justify-between gap-4 py-3 text-sm"
                >
                  <div>
                    <p className="font-medium">{g.title}</p>
                    <p className="text-xs text-muted-foreground">
                      {g.employee?.firstName} {g.employee?.lastName} ·{" "}
                      {g.progressPercent}% complete · {g.priority}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="rounded bg-muted px-2 py-0.5 text-xs">
                      {g.status}
                    </span>
                    {g.status !== "COMPLETED" && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => void handleMarkComplete(g.id)}
                      >
                        Complete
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
