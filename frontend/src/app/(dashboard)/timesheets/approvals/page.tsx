"use client";

import { useEffect, useState } from "react";
import { Check, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ErrorState } from "@/components/shared/ErrorState";
import { PageHeader } from "@/components/shared/PageHeader";
import { fetchTimesheets, reviewTimesheet } from "@/services/hrms.service";
import type { TimesheetItem } from "@/types/hrms";

export default function TimesheetApprovalsPage() {
  const [timesheets, setTimesheets] = useState<TimesheetItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    const res = await fetchTimesheets({ status: "SUBMITTED" });
    if (!res.success) {
      setError(res.error.message);
      setLoading(false);
      return;
    }
    setTimesheets(res.data);
    setLoading(false);
  };

  useEffect(() => {
    void loadData();
  }, []);

  const handleReview = async (
    id: string,
    action: "APPROVED" | "REJECTED" | "CORRECTION_REQUESTED"
  ) => {
    let comment: string | null = null;
    if (action !== "APPROVED") {
      comment = window.prompt("Enter mandatory reason/comment:");
      if (!comment || !comment.trim()) return;
    }
    const res = await reviewTimesheet(id, { action, comment });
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
        title="Timesheet Approval Inbox"
        description="Review, approve, or reject submitted team timesheets."
      />

      <Card>
        <CardHeader>
          <CardTitle>Pending Approvals ({timesheets.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-muted-foreground">Loading...</p>
          ) : timesheets.length === 0 ? (
            <p className="text-sm text-muted-foreground">No pending timesheets.</p>
          ) : (
            <div className="divide-y">
              {timesheets.map((ts) => (
                <div
                  key={ts.id}
                  className="flex flex-wrap items-center justify-between gap-4 py-3 text-sm"
                >
                  <div>
                    <p className="font-medium">
                      {ts.employee?.firstName} {ts.employee?.lastName} (
                      {ts.employee?.employeeCode})
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {ts.periodStart.slice(0, 10)} to {ts.periodEnd.slice(0, 10)} ·{" "}
                      {ts.totalHours}h ({ts.overtimeHours}h OT)
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      onClick={() => void handleReview(ts.id, "APPROVED")}
                    >
                      <Check className="mr-1 h-4 w-4" />
                      Approve
                    </Button>
                    <Button
                      size="sm"
                      variant="destructive"
                      onClick={() => void handleReview(ts.id, "REJECTED")}
                    >
                      <X className="mr-1 h-4 w-4" />
                      Reject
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
