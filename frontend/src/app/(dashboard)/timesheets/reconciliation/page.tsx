"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ErrorState } from "@/components/shared/ErrorState";
import { PageHeader } from "@/components/shared/PageHeader";
import { fetchAttendanceReconciliation } from "@/services/hrms.service";
import type { AttendanceReconciliationItem } from "@/types/hrms";

export default function AttendanceReconciliationPage() {
  const [rows, setRows] = useState<AttendanceReconciliationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    const res = await fetchAttendanceReconciliation();
    if (!res.success) {
      setError(res.error.message);
      setLoading(false);
      return;
    }
    setRows(res.data);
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
        title="Attendance Reconciliation"
        description="Compare recorded attendance duration against logged timesheet hours."
      />

      <Card>
        <CardHeader>
          <CardTitle>Reconciliation Summary</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-muted-foreground">Loading...</p>
          ) : rows.length === 0 ? (
            <p className="text-sm text-muted-foreground">No records in range.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-muted-foreground">
                    <th className="py-2 pr-4">Date</th>
                    <th className="py-2 pr-4">Employee</th>
                    <th className="py-2 pr-4">Attendance (h)</th>
                    <th className="py-2 pr-4">Timesheet (h)</th>
                    <th className="py-2 pr-4">Discrepancy</th>
                    <th className="py-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {rows.map((r) => (
                    <tr key={`${r.employeeId}_${r.date}`}>
                      <td className="py-2 pr-4 font-mono">{r.date}</td>
                      <td className="py-2 pr-4">
                        {r.employeeName} ({r.employeeCode})
                      </td>
                      <td className="py-2 pr-4">{r.attendanceHours}h</td>
                      <td className="py-2 pr-4">{r.timesheetHours}h</td>
                      <td className="py-2 pr-4">{r.discrepancy}h</td>
                      <td className="py-2">
                        <span className="rounded bg-muted px-2 py-0.5 text-xs">
                          {r.status}
                        </span>
                      </td>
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
