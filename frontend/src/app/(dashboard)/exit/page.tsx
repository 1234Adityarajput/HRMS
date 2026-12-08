"use client";

import { useEffect, useState } from "react";
import { Check, LogOut, Plus, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ErrorState } from "@/components/shared/ErrorState";
import { PageHeader } from "@/components/shared/PageHeader";
import { ExportButtons } from "@/components/shared/ExportButtons";
import {
  completeEmployeeExit,
  fetchExitDashboard,
  fetchResignations,
  reviewResignation,
  submitResignation,
  updateClearanceTask,
} from "@/services/hrms.service";
import type { ExitDashboardData, ResignationRequestItem } from "@/types/hrms";

export default function ExitManagementPage() {
  const [dashboard, setDashboard] = useState<ExitDashboardData | null>(null);
  const [resignations, setResignations] = useState<ResignationRequestItem[]>(
    []
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [reason, setReason] = useState("Career Growth");
  const [proposedLastDay, setProposedLastDay] = useState(
    new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10)
  );
  const [comments, setComments] = useState("");

  const loadData = async () => {
    setLoading(true);
    setError(null);
    const [dashRes, listRes] = await Promise.all([
      fetchExitDashboard(),
      fetchResignations(),
    ]);
    if (!listRes.success) {
      setError(listRes.error.message);
      setLoading(false);
      return;
    }
    setResignations(listRes.data);
    if (dashRes.success) setDashboard(dashRes.data);
    setLoading(false);
  };

  useEffect(() => {
    void loadData();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await submitResignation({
      resignationDate: new Date().toISOString().slice(0, 10),
      proposedLastDay,
      noticePeriodDays: 30,
      reason,
      comments: comments || null,
    });
    if (!res.success) setError(res.error.message);
    else {
      setComments("");
      void loadData();
    }
  };

  const handleReview = async (
    id: string,
    action: "HR_APPROVED" | "REJECTED"
  ) => {
    let rejectionReason: string | undefined;
    if (action === "REJECTED") {
      const input = window.prompt("Enter mandatory rejection reason:");
      if (!input || !input.trim()) return;
      rejectionReason = input.trim();
    }
    const res = await reviewResignation(id, action, rejectionReason);
    if (!res.success) setError(res.error.message);
    else void loadData();
  };

  const handleToggleClearance = async (taskId: string, current: string) => {
    const next = current === "COMPLETED" ? "PENDING" : "COMPLETED";
    const res = await updateClearanceTask(taskId, next);
    if (!res.success) setError(res.error.message);
    else void loadData();
  };

  const handleCompleteExit = async (id: string) => {
    const res = await completeEmployeeExit(id);
    if (!res.success) setError(res.error.message);
    else void loadData();
  };

  if (error) {
    return <ErrorState description={error} onRetry={() => void loadData()} />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Resignation & Exit Management"
        description="Manage resignation requests, notice periods, exit clearances, and final exits."
      />
      <ExportButtons data={resignations} filename="resignations" />

      {dashboard && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Total Requests
              </CardTitle>
            </CardHeader>
            <CardContent className="text-2xl font-bold">
              {dashboard.totalResignations}
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Pending Approval
              </CardTitle>
            </CardHeader>
            <CardContent className="text-2xl font-bold">
              {dashboard.pendingApproval}
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Serving Notice
              </CardTitle>
            </CardHeader>
            <CardContent className="text-2xl font-bold">
              {dashboard.servingNotice}
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Completed Exits
              </CardTitle>
            </CardHeader>
            <CardContent className="text-2xl font-bold">
              {dashboard.completedExits}
            </CardContent>
          </Card>
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Submit Resignation</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="grid gap-3 sm:grid-cols-3">
            <Input
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Reason"
              required
            />
            <Input
              type="date"
              value={proposedLastDay}
              onChange={(e) => setProposedLastDay(e.target.value)}
              required
            />
            <Input
              value={comments}
              onChange={(e) => setComments(e.target.value)}
              placeholder="Comments (optional)"
            />
            <Button type="submit" className="w-fit">
              <Plus className="mr-1 h-4 w-4" />
              Submit Resignation
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Resignation Requests ({resignations.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-muted-foreground">Loading...</p>
          ) : resignations.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No resignation requests.
            </p>
          ) : (
            <div className="divide-y">
              {resignations.map((r) => (
                <div key={r.id} className="space-y-3 py-3 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <p className="font-medium">
                        {r.employee?.firstName} {r.employee?.lastName} (
                        {r.employee?.employeeCode})
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Reason: {r.reason} · Last Day:{" "}
                        {r.proposedLastDay.slice(0, 10)} · Status: {r.status}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      {r.status === "SUBMITTED" && (
                        <>
                          <Button
                            size="sm"
                            onClick={() => void handleReview(r.id, "HR_APPROVED")}
                          >
                            <Check className="mr-1 h-3 w-3" />
                            Approve
                          </Button>
                          <Button
                            size="sm"
                            variant="destructive"
                            onClick={() => void handleReview(r.id, "REJECTED")}
                          >
                            <X className="mr-1 h-3 w-3" />
                            Reject
                          </Button>
                        </>
                      )}
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-destructive hover:text-destructive"
                        onClick={async () => {
                          const res = await fetch(`/api/exit/resignations/${r.id}`, {
                            method: "DELETE",
                            credentials: "include",
                          });
                          if (res.ok) await loadData();
                        }}
                        title="Delete resignation"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                      {r.status === "HR_APPROVED" && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => void handleCompleteExit(r.id)}
                        >
                          <LogOut className="mr-1 h-3 w-3" />
                          Complete Exit
                        </Button>
                      )}
                    </div>
                  </div>
                  {(r.clearanceTasks ?? []).length > 0 && (
                    <div className="grid gap-2 pl-4 sm:grid-cols-2">
                      {(r.clearanceTasks ?? []).map((t) => (
                        <label
                          key={t.id}
                          className="flex items-center gap-2 text-xs"
                        >
                          <input
                            type="checkbox"
                            checked={t.status === "COMPLETED"}
                            onChange={() =>
                              void handleToggleClearance(t.id, t.status)
                            }
                          />
                          <span>
                            [{t.department}] {t.title}
                          </span>
                        </label>
                      ))}
                    </div>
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
