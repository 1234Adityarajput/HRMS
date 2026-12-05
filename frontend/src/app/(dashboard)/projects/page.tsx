"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  BarChart3,
  Calendar,
  CheckSquare,
  Columns3,
  FolderKanban,
  Plus,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ErrorState } from "@/components/shared/ErrorState";
import { PageHeader } from "@/components/shared/PageHeader";
import { fetchProjectDashboard, fetchProjects } from "@/services/hrms.service";
import type { ProjectDashboardData, ProjectItem } from "@/types/hrms";

export default function ProjectsDashboardPage() {
  const [dashboard, setDashboard] = useState<ProjectDashboardData | null>(null);
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    const [dashRes, projRes] = await Promise.all([
      fetchProjectDashboard(),
      fetchProjects(),
    ]);
    if (!dashRes.success) {
      setError(dashRes.error.message);
      setLoading(false);
      return;
    }
    if (!projRes.success) {
      setError(projRes.error.message);
      setLoading(false);
      return;
    }
    setDashboard(dashRes.data);
    setProjects(projRes.data);
    setLoading(false);
  };

  useEffect(() => {
    void loadData();
  }, []);

  if (error) {
    return <ErrorState description={error} onRetry={() => void loadData()} />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Projects & Tasks"
        description="Track project delivery, team allocations, task progress, and workload."
        actions={
          <div className="flex flex-wrap gap-2">
            <Link href="/tasks/kanban">
              <Button variant="outline" size="sm">
                <Columns3 className="mr-2 h-4 w-4" />
                Kanban Board
              </Button>
            </Link>
            <Link href="/projects/list">
              <Button size="sm">
                <Plus className="mr-2 h-4 w-4" />
                Manage Projects
              </Button>
            </Link>
          </div>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total Projects
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {loading ? "—" : (dashboard?.totalProjects ?? 0)}
            </div>
            <p className="text-xs text-muted-foreground">
              {dashboard?.activeProjects ?? 0} active · {dashboard?.completedProjects ?? 0} completed
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total Tasks
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {loading ? "—" : (dashboard?.totalTasks ?? 0)}
            </div>
            <p className="text-xs text-muted-foreground">
              {dashboard?.completedTasks ?? 0} completed
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Overdue Tasks
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-destructive">
              {loading ? "—" : (dashboard?.overdueTasks ?? 0)}
            </div>
            <Link href="/tasks/overdue" className="text-xs text-primary hover:underline">
              View overdue tasks
            </Link>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Hours Tracked
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {loading ? "—" : `${dashboard?.totalActualHours ?? 0}h`}
            </div>
            <p className="text-xs text-muted-foreground">
              of {dashboard?.totalEstimatedHours ?? 0}h estimated
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Link href="/projects/list" className="block">
          <Card className="transition-colors hover:border-primary/50">
            <CardContent className="flex items-center gap-3 pt-6">
              <FolderKanban className="h-5 w-5 text-primary" />
              <div>
                <p className="font-medium">All Projects</p>
                <p className="text-xs text-muted-foreground">Create &amp; manage projects</p>
              </div>
            </CardContent>
          </Card>
        </Link>
        <Link href="/tasks" className="block">
          <Card className="transition-colors hover:border-primary/50">
            <CardContent className="flex items-center gap-3 pt-6">
              <CheckSquare className="h-5 w-5 text-primary" />
              <div>
                <p className="font-medium">All Tasks</p>
                <p className="text-xs text-muted-foreground">List &amp; my tasks</p>
              </div>
            </CardContent>
          </Card>
        </Link>
        <Link href="/tasks/calendar" className="block">
          <Card className="transition-colors hover:border-primary/50">
            <CardContent className="flex items-center gap-3 pt-6">
              <Calendar className="h-5 w-5 text-primary" />
              <div>
                <p className="font-medium">Task Calendar</p>
                <p className="text-xs text-muted-foreground">Upcoming due dates</p>
              </div>
            </CardContent>
          </Card>
        </Link>
        <Link href="/projects/workload" className="block">
          <Card className="transition-colors hover:border-primary/50">
            <CardContent className="flex items-center gap-3 pt-6">
              <BarChart3 className="h-5 w-5 text-primary" />
              <div>
                <p className="font-medium">Employee Workload</p>
                <p className="text-xs text-muted-foreground">Allocation &amp; capacity</p>
              </div>
            </CardContent>
          </Card>
        </Link>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Recent Projects</CardTitle>
          <Link href="/projects/list" className="text-sm text-primary hover:underline">
            View all
          </Link>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-muted-foreground">Loading projects...</p>
          ) : projects.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No projects found. Create your first project to get started.
            </p>
          ) : (
            <div className="divide-y">
              {projects.slice(0, 6).map((project) => (
                <div
                  key={project.id}
                  className="flex flex-wrap items-center justify-between gap-4 py-3"
                >
                  <div>
                    <Link
                      href={`/projects/${project.id}`}
                      className="font-medium hover:underline"
                    >
                      {project.code} — {project.name}
                    </Link>
                    <p className="text-xs text-muted-foreground">
                      {project.department?.name ?? "No department"} ·{" "}
                      {project._count?.members ?? 0} members · {project._count?.tasks ?? 0} tasks
                    </p>
                  </div>
                  <div className="flex items-center gap-2 text-xs">
                    <span className="rounded bg-muted px-2 py-1 font-medium">
                      {project.status}
                    </span>
                    <span className="rounded bg-muted px-2 py-1">
                      {project.priority}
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
