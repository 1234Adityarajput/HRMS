"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Plus, Trash2, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ErrorState } from "@/components/shared/ErrorState";
import { PageHeader } from "@/components/shared/PageHeader";
import {
  assignProjectMember,
  fetchEmployees,
  fetchProjectAnalytics,
  fetchProjectById,
  removeProjectMember,
} from "@/services/hrms.service";
import type {
  ProjectAnalyticsData,
  ProjectItem,
} from "@/types/hrms";

interface EmployeeOption {
  id: string;
  employeeCode: string;
  firstName: string;
  lastName: string;
}

export default function ProjectDetailPage() {
  const params = useParams<{ id: string }>();
  const projectId = params.id;

  const [project, setProject] = useState<ProjectItem | null>(null);
  const [analytics, setAnalytics] = useState<ProjectAnalyticsData | null>(null);
  const [employees, setEmployees] = useState<EmployeeOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [employeeId, setEmployeeId] = useState("");
  const [role, setRole] = useState("Developer");
  const [allocation, setAllocation] = useState(50);
  const [startDate, setStartDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [saving, setSaving] = useState(false);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    const [projRes, anaRes, empRes] = await Promise.all([
      fetchProjectById(projectId),
      fetchProjectAnalytics(projectId),
      fetchEmployees({ pageSize: 100 }),
    ]);
    if (!projRes.success) {
      setError(projRes.error.message);
      setLoading(false);
      return;
    }
    setProject(projRes.data);
    if (anaRes.success) setAnalytics(anaRes.data);
    if (empRes.success) setEmployees(empRes.data);
    setLoading(false);
  };

  useEffect(() => {
    void loadData();
  }, [projectId]);

  const handleAssign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!employeeId) return;
    setSaving(true);
    const res = await assignProjectMember(projectId, {
      employeeId,
      role,
      allocationPercentage: Number(allocation),
      startDate,
    });
    setSaving(false);
    if (!res.success) {
      setError(res.error.message);
      return;
    }
    setEmployeeId("");
    void loadData();
  };

  const handleRemove = async (memberId: string) => {
    const res = await removeProjectMember(projectId, memberId);
    if (!res.success) {
      setError(res.error.message);
      return;
    }
    void loadData();
  };

  if (error) {
    return <ErrorState description={error} onRetry={() => void loadData()} />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={project ? `${project.code} — ${project.name}` : "Project Details"}
        description={project?.description || "Project overview, team, and analytics."}
        actions={
          <div className="flex gap-2">
            <Link href="/projects/list">
              <Button variant="outline" size="sm">
                <ArrowLeft className="mr-2 h-4 w-4" />
                Back
              </Button>
            </Link>
            <Link href={`/tasks?projectId=${projectId}`}>
              <Button size="sm">View Tasks</Button>
            </Link>
          </div>
        }
      />

      {analytics && (
        <div className="grid gap-4 sm:grid-cols-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-xs text-muted-foreground">
                Completion Rate
              </CardTitle>
            </CardHeader>
            <CardContent className="text-2xl font-bold">
              {analytics.completionRate}%
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-xs text-muted-foreground">
                Tasks
              </CardTitle>
            </CardHeader>
            <CardContent className="text-2xl font-bold">
              {analytics.completedTasks} / {analytics.totalTasks}
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-xs text-muted-foreground">
                Active Members
              </CardTitle>
            </CardHeader>
            <CardContent className="text-2xl font-bold">
              {analytics.activeMembers}
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-xs text-muted-foreground">
                Hours (Actual / Est)
              </CardTitle>
            </CardHeader>
            <CardContent className="text-2xl font-bold">
              {analytics.actualHours}h / {analytics.estimatedHours}h
            </CardContent>
          </Card>
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="h-4 w-4" />
            Project Team
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={handleAssign} className="grid gap-3 sm:grid-cols-5">
            <select
              className="h-9 rounded-md border bg-background px-2 text-sm sm:col-span-2"
              value={employeeId}
              onChange={(e) => setEmployeeId(e.target.value)}
              required
            >
              <option value="">Select employee...</option>
              {employees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.employeeCode} — {emp.firstName} {emp.lastName}
                </option>
              ))}
            </select>
            <Input
              value={role}
              onChange={(e) => setRole(e.target.value)}
              placeholder="Role"
              required
            />
            <Input
              type="number"
              min={1}
              max={100}
              value={allocation}
              onChange={(e) => setAllocation(Number(e.target.value))}
              placeholder="Allocation %"
              required
            />
            <Button type="submit" disabled={saving}>
              <Plus className="mr-1 h-4 w-4" />
              {saving ? "Adding..." : "Assign"}
            </Button>
          </form>

          {loading ? (
            <p className="text-sm text-muted-foreground">Loading team...</p>
          ) : (
            <div className="divide-y">
              {(project?.members ?? []).map((m) => (
                <div
                  key={m.id}
                  className="flex items-center justify-between py-2 text-sm"
                >
                  <div>
                    <span className="font-medium">
                      {m.employee.firstName} {m.employee.lastName}
                    </span>{" "}
                    <span className="text-xs text-muted-foreground">
                      ({m.employee.employeeCode}) · {m.role} · {m.allocationPercentage}%
                    </span>
                    {!m.isActive && (
                      <span className="ml-2 rounded bg-muted px-1.5 py-0.5 text-xs">
                        Removed
                      </span>
                    )}
                  </div>
                  {m.isActive && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => void handleRemove(m.id)}
                    >
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
