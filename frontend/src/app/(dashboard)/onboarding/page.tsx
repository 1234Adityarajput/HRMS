"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ErrorState } from "@/components/shared/ErrorState";
import { PageHeader } from "@/components/shared/PageHeader";
import {
  fetchEmployees,
  fetchOnboardingDashboard,
  fetchOnboardings,
  initiateOnboarding,
} from "@/services/hrms.service";
import type {
  EmployeeOnboardingItem,
  OnboardingDashboardData,
} from "@/types/hrms";

interface EmployeeOption {
  id: string;
  employeeCode: string;
  firstName: string;
  lastName: string;
}

export default function OnboardingDashboardPage() {
  const [dashboard, setDashboard] = useState<OnboardingDashboardData | null>(
    null
  );
  const [onboardings, setOnboardings] = useState<EmployeeOnboardingItem[]>([]);
  const [employees, setEmployees] = useState<EmployeeOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showInitiate, setShowInitiate] = useState(false);

  const [employeeId, setEmployeeId] = useState("");
  const [startDate, setStartDate] = useState(
    new Date().toISOString().slice(0, 10)
  );

  const loadData = async () => {
    setLoading(true);
    setError(null);
    const [dashRes, listRes, empRes] = await Promise.all([
      fetchOnboardingDashboard(),
      fetchOnboardings(),
      fetchEmployees({ pageSize: 100 }),
    ]);
    if (!listRes.success) {
      setError(listRes.error.message);
      setLoading(false);
      return;
    }
    setOnboardings(listRes.data);
    if (dashRes.success) setDashboard(dashRes.data);
    if (empRes.success) setEmployees(empRes.data);
    setLoading(false);
  };

  useEffect(() => {
    void loadData();
  }, []);

  const handleInitiate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!employeeId) return;
    const res = await initiateOnboarding({ employeeId, startDate });
    if (!res.success) {
      setError(res.error.message);
      return;
    }
    setEmployeeId("");
    setShowInitiate(false);
    void loadData();
  };

  if (error) {
    return <ErrorState description={error} onRetry={() => void loadData()} />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Employee Onboarding"
        description="Track onboarding checklists, document verification, and employee activation."
        actions={
          <Button size="sm" onClick={() => setShowInitiate((v) => !v)}>
            <Plus className="mr-2 h-4 w-4" />
            Initiate Onboarding
          </Button>
        }
      />

      {showInitiate && (
        <Card>
          <CardHeader>
            <CardTitle>Initiate Onboarding</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleInitiate} className="flex flex-wrap gap-3">
              <select
                className="h-9 flex-1 min-w-[220px] rounded-md border bg-background px-2 text-sm"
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
                type="date"
                className="w-fit"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                required
              />
              <Button type="submit">Start Onboarding</Button>
            </form>
          </CardContent>
        </Card>
      )}

      {dashboard && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Total Onboarding
              </CardTitle>
            </CardHeader>
            <CardContent className="text-2xl font-bold">
              {dashboard.totalOnboarding}
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                In Progress
              </CardTitle>
            </CardHeader>
            <CardContent className="text-2xl font-bold">
              {dashboard.inProgress}
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Pending Tasks
              </CardTitle>
            </CardHeader>
            <CardContent className="text-2xl font-bold">
              {dashboard.pendingTasks}
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Pending Documents
              </CardTitle>
            </CardHeader>
            <CardContent className="text-2xl font-bold">
              {dashboard.pendingDocs}
            </CardContent>
          </Card>
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Onboarding Employees ({onboardings.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-muted-foreground">Loading...</p>
          ) : onboardings.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No onboarding records yet.
            </p>
          ) : (
            <div className="divide-y">
              {onboardings.map((ob) => (
                <div
                  key={ob.id}
                  className="flex flex-wrap items-center justify-between gap-4 py-3 text-sm"
                >
                  <div>
                    <Link
                      href={`/onboarding/${ob.id}`}
                      className="font-medium hover:underline"
                    >
                      {ob.employee.firstName} {ob.employee.lastName} (
                      {ob.employee.employeeCode})
                    </Link>
                    <p className="text-xs text-muted-foreground">
                      {ob.employee.department?.name ?? "No dept"} · Start:{" "}
                      {ob.startDate.slice(0, 10)} · Progress: {ob.progressPercent}%
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="rounded bg-muted px-2 py-0.5 text-xs">
                      {ob.status}
                    </span>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-destructive hover:text-destructive"
                      title="Delete onboarding"
                      onClick={async () => {
                        const res = await fetch(`/api/onboarding/${ob.id}`, {
                          method: "DELETE",
                          credentials: "include",
                        });
                        if (res.ok) await loadData();
                      }}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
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
