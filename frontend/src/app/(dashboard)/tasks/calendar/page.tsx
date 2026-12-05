"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ErrorState } from "@/components/shared/ErrorState";
import { PageHeader } from "@/components/shared/PageHeader";
import { fetchTasks } from "@/services/hrms.service";
import type { TaskItem } from "@/types/hrms";

export default function TaskCalendarPage() {
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadTasks = async () => {
    setLoading(true);
    setError(null);
    const res = await fetchTasks();
    if (!res.success) {
      setError(res.error.message);
      setLoading(false);
      return;
    }
    setTasks(res.data.filter((t) => Boolean(t.dueDate)));
    setLoading(false);
  };

  useEffect(() => {
    void loadTasks();
  }, []);

  if (error) {
    return <ErrorState description={error} onRetry={() => void loadTasks()} />;
  }

  const grouped = tasks.reduce<Record<string, TaskItem[]>>((acc, task) => {
    const key = task.dueDate!.slice(0, 10);
    acc[key] = acc[key] ?? [];
    acc[key].push(task);
    return acc;
  }, {});

  const dates = Object.keys(grouped).sort();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Task Calendar"
        description="Tasks grouped chronologically by due date."
      />

      {loading ? (
        <p className="text-sm text-muted-foreground">Loading calendar...</p>
      ) : dates.length === 0 ? (
        <p className="text-sm text-muted-foreground">No scheduled tasks with due dates.</p>
      ) : (
        <div className="space-y-4">
          {dates.map((date) => (
            <Card key={date}>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-mono">{date}</CardTitle>
              </CardHeader>
              <CardContent className="divide-y">
                {(grouped[date] ?? []).map((task) => (
                  <div
                    key={task.id}
                    className="flex items-center justify-between py-2 text-sm"
                  >
                    <Link href={`/tasks/${task.id}`} className="hover:underline">
                      <span className="mr-2 font-mono text-xs text-muted-foreground">
                        {task.taskKey}
                      </span>
                      {task.title}
                    </Link>
                    <span className="rounded bg-muted px-2 py-0.5 text-xs">
                      {task.status}
                    </span>
                  </div>
                ))}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
