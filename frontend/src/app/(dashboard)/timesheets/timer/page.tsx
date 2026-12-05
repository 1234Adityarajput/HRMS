"use client";

import { useEffect, useState } from "react";
import { Pause, Play, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ErrorState } from "@/components/shared/ErrorState";
import { PageHeader } from "@/components/shared/PageHeader";
import {
  fetchActiveTimer,
  fetchProjects,
  fetchTasks,
  pauseTimer,
  resumeTimer,
  startTimer,
  stopTimer,
} from "@/services/hrms.service";
import type { ProjectItem, TaskItem, TimeSessionItem } from "@/types/hrms";

export default function TimeTrackerPage() {
  const [session, setSession] = useState<TimeSessionItem | null>(null);
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [projectId, setProjectId] = useState("");
  const [taskId, setTaskId] = useState("");
  const [description, setDescription] = useState("");
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const loadState = async () => {
    setError(null);
    const [timerRes, projRes, taskRes] = await Promise.all([
      fetchActiveTimer(),
      fetchProjects(),
      fetchTasks(),
    ]);
    if (!timerRes.success) {
      setError(timerRes.error.message);
      return;
    }
    setSession(timerRes.data);
    if (projRes.success) {
      setProjects(projRes.data);
      if (!projectId && projRes.data.length > 0 && projRes.data[0]) {
        setProjectId(projRes.data[0].id);
      }
    }
    if (taskRes.success) setTasks(taskRes.data);
  };

  useEffect(() => {
    void loadState();
  }, []);

  useEffect(() => {
    if (!session) {
      setElapsed(0);
      return;
    }
    const compute = () => {
      if (session.status === "RUNNING" && session.lastResumedAt) {
        const delta = Math.max(
          0,
          Math.floor((Date.now() - new Date(session.lastResumedAt).getTime()) / 1000)
        );
        setElapsed(session.elapsedSeconds + delta);
      } else {
        setElapsed(session.elapsedSeconds);
      }
    };
    compute();
    const id = setInterval(compute, 1000);
    return () => clearInterval(id);
  }, [session]);

  const formatDuration = (sec: number) => {
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  };

  const handleStart = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!projectId) return;
    const res = await startTimer({
      projectId,
      taskId: taskId || null,
      description: description || null,
    });
    if (!res.success) {
      setError(res.error.message);
      return;
    }
    setSession(res.data);
  };

  const handlePause = async () => {
    if (!session) return;
    const res = await pauseTimer(session.id);
    if (!res.success) setError(res.error.message);
    else setSession(res.data);
  };

  const handleResume = async () => {
    if (!session) return;
    const res = await resumeTimer(session.id);
    if (!res.success) setError(res.error.message);
    else setSession(res.data);
  };

  const handleStop = async () => {
    if (!session) return;
    const res = await stopTimer(session.id);
    if (!res.success) setError(res.error.message);
    else {
      setSession(null);
      setDescription("");
    }
  };

  if (error) {
    return <ErrorState description={error} onRetry={() => void loadState()} />;
  }

  const projectTasks = tasks.filter((t) => t.projectId === projectId);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Time Tracker"
        description="Start, pause, resume, and stop persisted time sessions."
      />

      <Card>
        <CardHeader>
          <CardTitle>
            {session ? `Active Session (${session.status})` : "Start New Timer"}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {session ? (
            <div className="space-y-4">
              <div className="text-4xl font-mono font-bold">
                {formatDuration(elapsed)}
              </div>
              <p className="text-sm text-muted-foreground">
                Project: {session.project?.code} — {session.project?.name}
                {session.task ? ` · Task: ${session.task.taskKey}` : ""}
              </p>
              <div className="flex gap-2">
                {session.status === "RUNNING" ? (
                  <Button variant="outline" onClick={() => void handlePause()}>
                    <Pause className="mr-2 h-4 w-4" />
                    Pause
                  </Button>
                ) : (
                  <Button variant="outline" onClick={() => void handleResume()}>
                    <Play className="mr-2 h-4 w-4" />
                    Resume
                  </Button>
                )}
                <Button variant="destructive" onClick={() => void handleStop()}>
                  <Square className="mr-2 h-4 w-4" />
                  Stop &amp; Save Entry
                </Button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleStart} className="grid gap-3 sm:grid-cols-3">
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
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="What are you working on?"
              />
              <Button type="submit" className="sm:col-span-3 w-fit">
                <Play className="mr-2 h-4 w-4" />
                Start Timer
              </Button>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
