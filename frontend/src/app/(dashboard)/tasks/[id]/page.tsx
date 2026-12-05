"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, MessageSquare, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ErrorState } from "@/components/shared/ErrorState";
import { PageHeader } from "@/components/shared/PageHeader";
import {
  addTaskComment,
  createTask,
  fetchTaskById,
  updateTask,
} from "@/services/hrms.service";
import type { TaskItem, TaskStatus } from "@/types/hrms";

export default function TaskDetailPage() {
  const params = useParams<{ id: string }>();
  const taskId = params.id;

  const [task, setTask] = useState<TaskItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [subtaskTitle, setSubtaskTitle] = useState("");
  const [commentText, setCommentText] = useState("");

  const loadTask = async () => {
    setLoading(true);
    setError(null);
    const res = await fetchTaskById(taskId);
    if (!res.success) {
      setError(res.error.message);
      setLoading(false);
      return;
    }
    setTask(res.data);
    setLoading(false);
  };

  useEffect(() => {
    void loadTask();
  }, [taskId]);

  const handleStatusChange = async (status: TaskStatus) => {
    const res = await updateTask(taskId, { status });
    if (!res.success) {
      setError(res.error.message);
      return;
    }
    void loadTask();
  };

  const handleAddSubtask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!task || !subtaskTitle.trim()) return;
    const res = await createTask({
      projectId: task.projectId,
      parentTaskId: task.id,
      title: subtaskTitle.trim(),
    });
    if (!res.success) {
      setError(res.error.message);
      return;
    }
    setSubtaskTitle("");
    void loadTask();
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    const res = await addTaskComment(taskId, { content: commentText.trim() });
    if (!res.success) {
      setError(res.error.message);
      return;
    }
    setCommentText("");
    void loadTask();
  };

  if (error) {
    return <ErrorState description={error} onRetry={() => void loadTask()} />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={task ? `${task.taskKey} — ${task.title}` : "Task Details"}
        description={task?.description || "Subtasks, dependencies, comments, and activity."}
        actions={
          <div className="flex items-center gap-2">
            {task && (
              <select
                className="h-9 rounded-md border bg-background px-3 text-sm"
                value={task.status}
                onChange={(e) => void handleStatusChange(e.target.value as TaskStatus)}
              >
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
            )}
            <Link href="/tasks">
              <Button variant="outline" size="sm">
                <ArrowLeft className="mr-2 h-4 w-4" />
                Back
              </Button>
            </Link>
          </div>
        }
      />

      {loading ? (
        <p className="text-sm text-muted-foreground">Loading task...</p>
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Subtasks ({task?.subtasks?.length ?? 0})</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <form onSubmit={handleAddSubtask} className="flex gap-2">
                <Input
                  value={subtaskTitle}
                  onChange={(e) => setSubtaskTitle(e.target.value)}
                  placeholder="Add a subtask..."
                />
                <Button type="submit" size="sm">
                  <Plus className="h-4 w-4" />
                </Button>
              </form>
              <div className="divide-y">
                {(task?.subtasks ?? []).map((sub) => (
                  <div
                    key={sub.id}
                    className="flex items-center justify-between py-2 text-sm"
                  >
                    <Link href={`/tasks/${sub.id}`} className="hover:underline">
                      {sub.taskKey} — {sub.title}
                    </Link>
                    <span className="rounded bg-muted px-2 py-0.5 text-xs">
                      {sub.status}
                    </span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <MessageSquare className="h-4 w-4" />
                Comments ({task?.comments?.length ?? 0})
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <form onSubmit={handleAddComment} className="flex gap-2">
                <Input
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder="Write a comment..."
                />
                <Button type="submit" size="sm">
                  Post
                </Button>
              </form>
              <div className="divide-y">
                {(task?.comments ?? []).map((c) => (
                  <div key={c.id} className="py-2 text-sm">
                    <p className="font-medium">
                      {c.author.firstName} {c.author.lastName}{" "}
                      <span className="text-xs font-normal text-muted-foreground">
                        {new Date(c.createdAt).toLocaleString()}
                      </span>
                    </p>
                    <p className="text-muted-foreground">{c.content}</p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
