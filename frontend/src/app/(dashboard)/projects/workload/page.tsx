"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ErrorState } from "@/components/shared/ErrorState";
import { PageHeader } from "@/components/shared/PageHeader";
import { fetchEmployeeWorkload } from "@/services/hrms.service";
import type { EmployeeWorkloadItem } from "@/types/hrms";

export default function EmployeeWorkloadPage() {
  const [items, setItems] = useState<EmployeeWorkloadItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadWorkload = async () => {
    setLoading(true);
    setError(null);
    const res = await fetchEmployeeWorkload();
    if (!res.success) {
      setError(res.error.message);
      setLoading(false);
      return;
    }
    setItems(res.data);
    setLoading(false);
  };

  useEffect(() => {
    void loadWorkload();
  }, []);

  if (error) {
    return <ErrorState description={error} onRetry={() => void loadWorkload()} />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Employee Workload"
        description="Project allocation percentage, active tasks, and estimated hours."
      />

      <Card>
        <CardHeader>
          <CardTitle>Team Capacity</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-muted-foreground">Loading workload...</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-muted-foreground">
                    <th className="py-2 pr-4">Employee</th>
                    <th className="py-2 pr-4">Department</th>
                    <th className="py-2 pr-4">Allocation %</th>
                    <th className="py-2 pr-4">Projects</th>
                    <th className="py-2 pr-4">Active Tasks</th>
                    <th className="py-2 pr-4">Overdue</th>
                    <th className="py-2">Est. Hours</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {items.map((row) => (
                    <tr key={row.employeeId}>
                      <td className="py-2 pr-4 font-medium">
                        {row.name}{" "}
                        <span className="text-xs text-muted-foreground">
                          ({row.employeeCode})
                        </span>
                      </td>
                      <td className="py-2 pr-4">{row.department ?? "—"}</td>
                      <td className="py-2 pr-4">
                        <span
                          className={
                            row.totalAllocationPercentage > 100
                              ? "font-semibold text-destructive"
                              : ""
                          }
                        >
                          {row.totalAllocationPercentage}%
                        </span>
                      </td>
                      <td className="py-2 pr-4">{row.activeProjectCount}</td>
                      <td className="py-2 pr-4">{row.activeTaskCount}</td>
                      <td className="py-2 pr-4 text-destructive">
                        {row.overdueTaskCount}
                      </td>
                      <td className="py-2">{row.estimatedHours}h</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
