"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ErrorState } from "@/components/shared/ErrorState";
import { PageHeader } from "@/components/shared/PageHeader";
import { fetchTasks, updateTask } from "@/services/hrms.service";
import type { TaskItem, TaskStatus } from "@/types/hrms";

const COLUMNS: Array<{ status: TaskStatus; label: string }> = [
  { status: "BACKLOG", label: "Backlog" },
  { status: "TO_DO", label: "To Do" },
  { status: "IN_PROGRESS", label: "In Progress" },
  { status: "IN_REVIEW", label: "In Review" },
  { status: "BLOCKED", label: "Blocked" },
  { status: "COMPLETED", label: "Completed" },
];

export default function KanbanBoardPage() {
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [draggingId, setDraggingId] = useState<string | null>(null);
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
    setTasks(res.data);
    setLoading(false);
  };

  useEffect(() => {
    void loadTasks();
  }, []);

  const handleDrop = async (targetStatus: TaskStatus) => {
    if (!draggingId) return;
    const task = tasks.find((t) => t.id === draggingId);
    setDraggingId(null);
    if (!task || task.status === targetStatus) return;

    setTasks((prev) =>
      prev.map((t) => (t.id === task.id ? { ...t, status: targetStatus } : t))
    );
    const res = await updateTask(task.id, { status: targetStatus });
    if (!res.success) {
      setError(res.error.message);
      void loadTasks();
    }
  };

  if (error) {
    return <ErrorState description={error} onRetry={() => void loadTasks()} />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Kanban Board"
        description="Drag and drop tasks across columns to update their status."
      />

      {loading ? (
        <p className="text-sm text-muted-foreground">Loading board...</p>
      ) : (
        <div className="grid gap-4 md:grid-cols-3 xl:grid-cols-6">
          {COLUMNS.map((col) => {
            const colTasks = tasks.filter((t) => t.status === col.status);
            return (
              <Card
                key={col.status}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => void handleDrop(col.status)}
                className="min-h-[420px]"
              >
                <CardHeader className="pb-2">
                  <CardTitle className="flex items-center justify-between text-sm">
                    <span>{col.label}</span>
                    <span className="rounded bg-muted px-1.5 py-0.5 text-xs">
                      {colTasks.length}
                    </span>
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  {colTasks.map((task) => (
                    <div
                      key={task.id}
                      draggable
                      onDragStart={() => setDraggingId(task.id)}
                      className="cursor-grab rounded-md border bg-background p-2.5 text-xs shadow-sm"
                    >
                      <p className="font-mono text-[11px] text-muted-foreground">
                        {task.taskKey}
                      </p>
                      <Link
                        href={`/tasks/${task.id}`}
                        className="mt-1 block font-medium hover:underline"
                      >
                        {task.title}
                      </Link>
                      <div className="mt-2 flex items-center justify-between text-[11px] text-muted-foreground">
                        <span>{task.priority}</span>
                        {task.dueDate && <span>{task.dueDate.slice(0, 10)}</span>}
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
