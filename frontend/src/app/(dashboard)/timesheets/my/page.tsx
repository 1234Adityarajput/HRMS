"use client";

import { useEffect, useState } from "react";
import { Plus, Send, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ErrorState } from "@/components/shared/ErrorState";
import { PageHeader } from "@/components/shared/PageHeader";
import {
  createTimesheetEntry,
  deleteTimesheetEntry,
  fetchProjects,
  fetchTasks,
  fetchTimesheetEntries,
  fetchTimesheets,
  submitTimesheet,
} from "@/services/hrms.service";
import type {
  ProjectItem,
  TaskItem,
  TimesheetEntryItem,
  TimesheetItem,
} from "@/types/hrms";

export default function MyTimesheetsPage() {
  const [entries, setEntries] = useState<TimesheetEntryItem[]>([]);
  const [timesheets, setTimesheets] = useState<TimesheetItem[]>([]);
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const today = new Date().toISOString().slice(0, 10);
  const [projectId, setProjectId] = useState("");
  const [taskId, setTaskId] = useState("");
  const [workDate, setWorkDate] = useState(today);
  const [startHour, setStartHour] = useState("09:00");
  const [endHour, setEndHour] = useState("17:00");
  const [breakMinutes, setBreakMinutes] = useState(60);
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    const [entRes, tsRes, projRes, taskRes] = await Promise.all([
      fetchTimesheetEntries(),
      fetchTimesheets(),
      fetchProjects(),
      fetchTasks(),
    ]);
    if (!entRes.success) {
      setError(entRes.error.message);
      setLoading(false);
      return;
    }
    setEntries(entRes.data);
    if (tsRes.success) setTimesheets(tsRes.data);
    if (projRes.success) {
      setProjects(projRes.data);
      if (!projectId && projRes.data.length > 0 && projRes.data[0]) {
        setProjectId(projRes.data[0].id);
      }
    }
    if (taskRes.success) setTasks(taskRes.data);
    setLoading(false);
  };

  useEffect(() => {
    void loadData();
  }, []);

  const handleAddEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!projectId) return;
    setSaving(true);
    const res = await createTimesheetEntry({
      projectId,
      taskId: taskId || null,
      workDate,
      startTime: `${workDate}T${startHour}:00`,
      endTime: `${workDate}T${endHour}:00`,
      breakMinutes: Number(breakMinutes),
      description: description || null,
    });
    setSaving(false);
    if (!res.success) {
      setError(res.error.message);
      return;
    }
    setDescription("");
    void loadData();
  };

  const handleDelete = async (id: string) => {
    const res = await deleteTimesheetEntry(id);
    if (!res.success) {
      setError(res.error.message);
      return;
    }
    void loadData();
  };

  const handleSubmitWeek = async () => {
    const d = new Date(workDate);
    const day = d.getDay();
    const diff = d.getDate() - day + (day === 0 ? -6 : 1);
    const start = new Date(d.setDate(diff)).toISOString().slice(0, 10);
    const end = new Date(new Date(start).getTime() + 6 * 86400000)
      .toISOString()
      .slice(0, 10);

    const res = await submitTimesheet({
      periodType: "WEEKLY",
      periodStart: start,
      periodEnd: end,
    });
    if (!res.success) {
      setError(res.error.message);
      return;
    }
    void loadData();
  };

  if (error) {
    return <ErrorState description={error} onRetry={() => void loadData()} />;
  }

  const projectTasks = tasks.filter((t) => t.projectId === projectId);

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Timesheets"
        description="Log daily work entries and submit weekly timesheets for approval."
        actions={
          <Button size="sm" onClick={() => void handleSubmitWeek()}>
            <Send className="mr-2 h-4 w-4" />
            Submit Current Week
          </Button>
        }
      />

      <Card>
        <CardHeader>
          <CardTitle>Log Time Entry</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleAddEntry} className="grid gap-3 sm:grid-cols-3">
            <select
              className="h-9 rounded-md border bg-background px-2 text-sm"
              value={projectId}
              onChange={(e) => {
                setProjectId(e.target.value);
                setTaskId("");
              }}
              required
            >
              <option value="">Select project...</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.code} — {p.name}
                </option>
              ))}
            </select>

            <select
              className="h-9 rounded-md border bg-background px-2 text-sm"
              value={taskId}
              onChange={(e) => setTaskId(e.target.value)}
            >
              <option value="">Select task...</option>
              {projectTasks.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.taskKey} — {t.title}
                </option>
              ))}
            </select>

            <Input
              type="date"
              value={workDate}
              onChange={(e) => setWorkDate(e.target.value)}
              required
            />
            <Input
              type="time"
              value={startHour}
              onChange={(e) => setStartHour(e.target.value)}
              required
            />
            <Input
              type="time"
              value={endHour}
              onChange={(e) => setEndHour(e.target.value)}
              required
            />
            <Input
              type="number"
              min={0}
              value={breakMinutes}
              onChange={(e) => setBreakMinutes(Number(e.target.value))}
              placeholder="Break (mins)"
            />
            <Input
              className="sm:col-span-2"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Work description..."
            />
            <Button type="submit" disabled={saving}>
              <Plus className="mr-1 h-4 w-4" />
              {saving ? "Saving..." : "Add Entry"}
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Time Entries ({entries.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-muted-foreground">Loading entries...</p>
          ) : entries.length === 0 ? (
            <p className="text-sm text-muted-foreground">No entries logged yet.</p>
          ) : (
            <div className="divide-y">
              {entries.map((e) => (
                <div
                  key={e.id}
                  className="flex items-center justify-between py-2.5 text-sm"
                >
                  <div>
                    <p className="font-medium">
                      {e.workDate.slice(0, 10)} · {e.project?.code}
                      {e.task ? ` / ${e.task.taskKey}` : ""}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {e.totalHours}h ({e.source}) · {e.description || "No description"}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="rounded bg-muted px-2 py-0.5 text-xs">
                      {e.status}
                    </span>
                    {e.status === "DRAFT" && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => void handleDelete(e.id)}
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Submitted Timesheets ({timesheets.length})</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="divide-y">
            {timesheets.map((ts) => (
              <div
                key={ts.id}
                className="flex items-center justify-between py-2.5 text-sm"
              >
                <div>
                  <p className="font-medium">
                    {ts.periodStart.slice(0, 10)} to {ts.periodEnd.slice(0, 10)}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Total: {ts.totalHours}h · Overtime: {ts.overtimeHours}h
                    {ts.rejectionReason ? ` · Note: ${ts.rejectionReason}` : ""}
                  </p>
                </div>
                <span className="rounded bg-muted px-2 py-0.5 text-xs font-medium">
                  {ts.status}
                </span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
