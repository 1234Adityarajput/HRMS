"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ErrorState } from "@/components/shared/ErrorState";
import { PageHeader } from "@/components/shared/PageHeader";
import { fetchTasks } from "@/services/hrms.service";
import type { TaskItem } from "@/types/hrms";

export default function OverdueTasksPage() {
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadOverdue = async () => {
    setLoading(true);
    setError(null);
    const res = await fetchTasks({ overdue: true });
    if (!res.success) {
      setError(res.error.message);
      setLoading(false);
      return;
    }
    setTasks(res.data);
    setLoading(false);
  };

  useEffect(() => {
    void loadOverdue();
  }, []);

  if (error) {
    return <ErrorState description={error} onRetry={() => void loadOverdue()} />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Overdue Tasks"
        description="Incomplete tasks whose due date has passed."
      />

      <Card>
        <CardHeader>
          <CardTitle>Overdue ({tasks.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-muted-foreground">Loading...</p>
          ) : tasks.length === 0 ? (
            <p className="text-sm text-muted-foreground">No overdue tasks.</p>
          ) : (
            <div className="divide-y">
              {tasks.map((task) => (
                <div
                  key={task.id}
                  className="flex items-center justify-between py-3 text-sm"
                >
                  <div>
                    <Link
                      href={`/tasks/${task.id}`}
                      className="font-medium hover:underline"
                    >
                      {task.taskKey} — {task.title}
                    </Link>
                    <p className="text-xs text-destructive">
                      Due {task.dueDate?.slice(0, 10)}
                    </p>
                  </div>
                  <span className="rounded bg-muted px-2 py-1 text-xs">
                    {task.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
