"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Plus, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ErrorState } from "@/components/shared/ErrorState";
import { PageHeader } from "@/components/shared/PageHeader";
import {
  createTask,
  fetchProjects,
  fetchTasks,
} from "@/services/hrms.service";
import type { ProjectItem, TaskItem, TaskPriority, TaskStatus } from "@/types/hrms";

export default function TasksListPage() {
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [myTasksOnly, setMyTasksOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);

  const [projectId, setProjectId] = useState("");
  const [title, setTitle] = useState("");
  const [priority, setPriority] = useState<TaskPriority>("MEDIUM");
  const [dueDate, setDueDate] = useState("");
  const [saving, setSaving] = useState(false);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    const [taskRes, projRes] = await Promise.all([
      fetchTasks({
        search: search || undefined,
        status: statusFilter || undefined,
        myTasks: myTasksOnly,
      }),
      fetchProjects(),
    ]);
    if (!taskRes.success) {
      setError(taskRes.error.message);
      setLoading(false);
      return;
    }
    setTasks(taskRes.data);
    if (projRes.success) {
      setProjects(projRes.data);
      if (!projectId && projRes.data.length > 0 && projRes.data[0]) {
        setProjectId(projRes.data[0].id);
      }
    }
    setLoading(false);
  };

  useEffect(() => {
    void loadData();
  }, [statusFilter, myTasksOnly]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!projectId) return;
    setSaving(true);
    const res = await createTask({
      projectId,
      title,
      priority,
      dueDate: dueDate || null,
    });
    setSaving(false);
    if (!res.success) {
      setError(res.error.message);
      return;
    }
    setTitle("");
    setDueDate("");
    setShowCreate(false);
    void loadData();
  };

  if (error) {
    return <ErrorState description={error} onRetry={() => void loadData()} />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Tasks"
        description="Track all tasks, subtasks, and your personal assignments."
        actions={
          <div className="flex gap-2">
            <Link href="/tasks/kanban">
              <Button variant="outline" size="sm">
                Kanban Board
              </Button>
            </Link>
            <Button size="sm" onClick={() => setShowCreate((v) => !v)}>
              <Plus className="mr-2 h-4 w-4" />
              New Task
            </Button>
          </div>
        }
      />

      {showCreate && (
        <Card>
          <CardHeader>
            <CardTitle>Create Task</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreate} className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1">
                <label className="text-sm font-medium">Project *</label>
                <select
                  className="h-9 w-full rounded-md border bg-background px-3 text-sm"
                  value={projectId}
                  onChange={(e) => setProjectId(e.target.value)}
                  required
                >
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.code} — {p.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-sm font-medium">Title *</label>
                <Input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Task title"
                  required
                />
              </div>
              <div className="space-y-1">
                <label className="text-sm font-medium">Priority</label>
                <select
                  className="h-9 w-full rounded-md border bg-background px-3 text-sm"
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as TaskPriority)}
                >
                  <option value="LOW">Low</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="HIGH">High</option>
                  <option value="CRITICAL">Critical</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-sm font-medium">Due Date</label>
                <Input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                />
              </div>
              <div className="flex gap-2 sm:col-span-2">
                <Button type="submit" disabled={saving}>
                  {saving ? "Creating..." : "Create Task"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowCreate(false)}
                >
                  Cancel
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            className="pl-9"
            placeholder="Search tasks..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") void loadData();
            }}
          />
        </div>
        <select
          className="h-9 rounded-md border bg-background px-3 text-sm"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="">All Statuses</option>
          {(
            [
              "BACKLOG",
              "TO_DO",
              "IN_PROGRESS",
              "IN_REVIEW",
              "BLOCKED",
              "COMPLETED",
              "CANCELLED",
            ] as TaskStatus[]
          ).map((s) => (
            <option key={s} value={s}>
              {s.replace("_", " ")}
            </option>
          ))}
        </select>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={myTasksOnly}
            onChange={(e) => setMyTasksOnly(e.target.checked)}
          />
          My Tasks
        </label>
      </div>

      <Card>
        <CardContent className="pt-6">
          {loading ? (
            <p className="text-sm text-muted-foreground">Loading tasks...</p>
          ) : tasks.length === 0 ? (
            <p className="text-sm text-muted-foreground">No tasks found.</p>
          ) : (
            <div className="divide-y">
              {tasks.map((task) => (
                <div
                  key={task.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3"
                >
                  <div>
                    <Link
                      href={`/tasks/${task.id}`}
                      className="font-medium hover:underline"
                    >
                      <span className="mr-2 font-mono text-xs text-muted-foreground">
                        {task.taskKey}
                      </span>
                      {task.title}
                    </Link>
                    <p className="text-xs text-muted-foreground">
                      {task.project?.code} ·{" "}
                      {task.dueDate
                        ? `Due ${task.dueDate.slice(0, 10)}`
                        : "No due date"}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 text-xs">
                    <span className="rounded bg-muted px-2 py-1">
                      {task.status}
                    </span>
                    <span className="rounded bg-muted px-2 py-1">
                      {task.priority}
                    </span>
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
