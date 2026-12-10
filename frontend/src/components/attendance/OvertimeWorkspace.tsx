"use client";
import { isFullAccessRole } from "@/types/auth";

import * as React from "react";
import { Check, CheckCircle2, Clock, Plus, TrendingUp, X, XCircle } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DashboardCard } from "@/components/shared/DashboardCard";
import { DataTable, type DataTableColumn } from "@/components/shared/DataTable";
import { ErrorState } from "@/components/shared/ErrorState";
import { FilterBar } from "@/components/shared/FilterBar";
import { FormDialog } from "@/components/shared/FormDialog";
import {
  formatDateDisplay,
  formatMinutes,
  getWorkflowBadgeVariant,
} from "@/components/attendance/attendance-formatters";
import { PageHeader } from "@/layouts/PageHeader";
import { overtimeFormSchema } from "@/lib/validators";
import {
  approveOvertimeRequest,
  fetchAttendanceHistory,
  fetchOvertimeRequests,
  fetchOvertimeSummary,
  rejectOvertimeRequest,
  submitOvertimeRequest,
} from "@/services/hrms.service";
import type { ApiPaginationMeta } from "@/types/api";
import type { AuthenticatedUser } from "@/types/auth";
import type {
  AttendanceRecord,
  OvertimeRequestItem,
  OvertimeSummary,
} from "@/types/hrms";

const SELECT_CLS =
  "flex h-9 w-full rounded-lg border border-input bg-card px-3 py-1.5 text-sm text-foreground outline-none focus-visible:border-ring";

export function OvertimeWorkspace({ user }: { user: AuthenticatedUser }) {
  const canApprove = isFullAccessRole(user.role) || user.role === "MANAGER";
  const defaultScope: "self" | "team" | "all" =
    isFullAccessRole(user.role) ? "all" : user.role === "MANAGER" ? "team" : "self";

  const [tab, setTab] = React.useState<"self" | "approvals">(
    canApprove ? "approvals" : "self"
  );
  const [month, setMonth] = React.useState(() =>
    new Date().toISOString().slice(0, 7)
  );
  const [statusFilter, setStatusFilter] = React.useState("");
  const [page, setPage] = React.useState(1);

  const [items, setItems] = React.useState<OvertimeRequestItem[]>([]);
  const [pagination, setPagination] = React.useState<ApiPaginationMeta>();
  const [summary, setSummary] = React.useState<OvertimeSummary | null>(null);
  const [eligibleRecords, setEligibleRecords] = React.useState<
    AttendanceRecord[]
  >([]);

  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [reloadKey, setReloadKey] = React.useState(0);

  // Submit OT modal
  const [createOpen, setCreateOpen] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [formState, setFormState] = React.useState({
    attendanceId: "",
    requestedMinutes: 60,
    reason: "",
  });

  // Review modal
  const [reviewTarget, setReviewTarget] = React.useState<{
    item: OvertimeRequestItem;
    decision: "approve" | "reject";
  } | null>(null);
  const [approvedMinutes, setApprovedMinutes] = React.useState(0);
  const [reviewComment, setReviewComment] = React.useState("");
  const [reviewing, setReviewing] = React.useState(false);

  const triggerReload = React.useCallback(() => {
    setIsLoading(true);
    setReloadKey((k) => k + 1);
  }, []);

  React.useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const scope = tab === "approvals" ? defaultScope : "self";
        const [reqRes, sumRes, histRes] = await Promise.all([
          fetchOvertimeRequests({
            scope,
            status: statusFilter || undefined,
            page,
            pageSize: 15,
          }),
          fetchOvertimeSummary(month),
          user.employeeId
            ? fetchAttendanceHistory({
                employeeId: user.employeeId,
                month,
                pageSize: 31,
              })
            : Promise.resolve(null),
        ]);

        if (cancelled) return;
        if (!reqRes.success) {
          setError(reqRes.error.message ?? "Failed to load overtime requests");
          return;
        }
        setItems(reqRes.data);
        setPagination(reqRes.meta?.pagination);
        setSummary(sumRes.success && sumRes.data ? sumRes.data : null);

        if (histRes && histRes.success && histRes.data) {
          const eligible = histRes.data.filter(
            (a) => a.calculatedOvertimeMinutes > 0
          );
          setEligibleRecords(eligible);
          if (eligible.length > 0) {
            setFormState((cur) => ({
              ...cur,
              attendanceId: cur.attendanceId || eligible[0]!.id,
              requestedMinutes:
                cur.attendanceId
                  ? cur.requestedMinutes
                  : eligible[0]!.calculatedOvertimeMinutes,
            }));
          }
        }
        setError(null);
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Failed to load overtime module"
          );
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [tab, defaultScope, statusFilter, page, month, user.employeeId, reloadKey]);

  async function handleCreateSubmit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = overtimeFormSchema.safeParse(formState);
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Invalid overtime request");
      return;
    }

    setSaving(true);
    try {
      const res = await submitOvertimeRequest(parsed.data);
      if (!res.success) {
        toast.error(res.error?.message ?? "Failed to submit overtime request");
        return;
      }
      toast.success("Overtime approval request submitted");
      setCreateOpen(false);
      setFormState({ attendanceId: "", requestedMinutes: 60, reason: "" });
      setTab("self");
      triggerReload();
    } finally {
      setSaving(false);
    }
  }

  async function handleReviewSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!reviewTarget) return;
    setReviewing(true);
    try {
      const res =
        reviewTarget.decision === "approve"
          ? await approveOvertimeRequest(reviewTarget.item.id, {
              approvedMinutes,
              comment: reviewComment.trim() || undefined,
            })
          : await rejectOvertimeRequest(
              reviewTarget.item.id,
              reviewComment.trim() || undefined
            );

      if (!res.success) {
        toast.error(res.error?.message ?? "Failed to process overtime decision");
        return;
      }
      toast.success(
        reviewTarget.decision === "approve"
          ? "Overtime hours approved"
          : "Overtime request rejected"
      );
      setReviewTarget(null);
      setReviewComment("");
      triggerReload();
    } finally {
      setReviewing(false);
    }
  }

  const columns: DataTableColumn<OvertimeRequestItem>[] = [
    ...(tab === "approvals"
      ? [
          {
            key: "employee",
            header: "Employee",
            cell: (r: OvertimeRequestItem) => (
              <div>
                <p className="font-medium text-foreground">
                  {r.employee.firstName} {r.employee.lastName}
                </p>
                <p className="text-xs text-muted-foreground">
                  {r.employee.employeeCode} •{" "}
                  {r.employee.department?.name ?? "Unassigned"}
                </p>
              </div>
            ),
          },
        ]
      : []),
    {
      key: "attendanceDate",
      header: "Date",
      cell: (r) => (
        <span className="font-medium">{formatDateDisplay(r.attendanceDate)}</span>
      ),
    },
    {
      key: "minutes",
      header: "Calc / Req / Appr",
      cell: (r) => (
        <span className="text-xs">
          {formatMinutes(r.calculatedMinutes)} /{" "}
          <span className="font-medium">{formatMinutes(r.requestedMinutes)}</span> /{" "}
          <span className="font-semibold text-emerald-600">
            {formatMinutes(r.approvedMinutes)}
          </span>
        </span>
      ),
    },
    {
      key: "reason",
      header: "Justification",
      cell: (r) => (
        <div className="max-w-xs text-xs">
          <p className="line-clamp-2 text-foreground">{r.reason}</p>
          {r.reviewComment ? (
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              Review: {r.reviewComment}
            </p>
          ) : null}
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      cell: (r) => (
        <Badge variant={getWorkflowBadgeVariant(r.status)}>{r.status}</Badge>
      ),
    },
    ...(tab === "approvals" && canApprove
      ? [
          {
            key: "actions",
            header: "Decision",
            className: "text-right",
            cell: (r: OvertimeRequestItem) =>
              r.status === "PENDING" ? (
                <div className="flex justify-end gap-1.5">
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-7 gap-1 border-emerald-500/40 text-emerald-700 hover:bg-emerald-500/10"
                    onClick={() => {
                      setReviewTarget({ item: r, decision: "approve" });
                      setApprovedMinutes(r.requestedMinutes);
                      setReviewComment("");
                    }}
                  >
                    <Check className="size-3.5" />
                    Approve
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-7 gap-1 border-rose-500/40 text-rose-700 hover:bg-rose-500/10"
                    onClick={() => {
                      setReviewTarget({ item: r, decision: "reject" });
                      setReviewComment("");
                    }}
                  >
                    <X className="size-3.5" />
                    Reject
                  </Button>
                </div>
              ) : (
                <span className="text-xs text-muted-foreground">Reviewed</span>
              ),
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Overtime Management"
        description="Track calculated overtime separately from approved overtime with full manager & admin sign-off."
        actions={
          user.employeeId ? (
            <Button
              size="sm"
              onClick={() => setCreateOpen(true)}
              disabled={eligibleRecords.length === 0}
              title={
                eligibleRecords.length === 0
                  ? "No attendance records with calculated overtime in selected month"
                  : "Submit overtime approval"
              }
            >
              <Plus className="size-4" />
              Request Overtime Approval
            </Button>
          ) : null
        }
      />

      {summary ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <DashboardCard
            title="Calculated OT"
            value={formatMinutes(summary.totals.calculatedMinutes)}
            subtitle={`Month: ${summary.month}`}
            icon={Clock}
            iconTone="indigo"
          />
          <DashboardCard
            title="Pending Requested OT"
            value={formatMinutes(summary.totals.requestedMinutes)}
            subtitle="Awaiting manager/admin decision"
            icon={TrendingUp}
            iconTone="amber"
          />
          <DashboardCard
            title="Approved OT"
            value={formatMinutes(summary.totals.approvedMinutes)}
            subtitle="Cleared for payroll review"
            icon={CheckCircle2}
            iconTone="emerald"
          />
          <DashboardCard
            title="Rejected OT"
            value={formatMinutes(summary.totals.rejectedMinutes)}
            subtitle="Declined overtime claims"
            icon={XCircle}
            iconTone="slate"
          />
        </div>
      ) : null}

      {canApprove ? (
        <Tabs
          value={tab}
          onValueChange={(v) => {
            setIsLoading(true);
            setTab(v as "self" | "approvals");
            setPage(1);
          }}
        >
          <TabsList>
            <TabsTrigger value="approvals">
              {isFullAccessRole(user.role) ? "Company Approvals" : "Team Approvals"}
            </TabsTrigger>
            <TabsTrigger value="self">My Requests</TabsTrigger>
          </TabsList>
          <TabsContent value="approvals" />
          <TabsContent value="self" />
        </Tabs>
      ) : null}

      <FilterBar
        hasActiveFilters={Boolean(statusFilter)}
        onReset={() => {
          setIsLoading(true);
          setStatusFilter("");
          setPage(1);
        }}
      >
        <Input
          type="month"
          value={month}
          onChange={(e) => {
            setIsLoading(true);
            setMonth(e.target.value);
          }}
          className="h-9 w-40 text-xs"
        />
        <select
          value={statusFilter}
          onChange={(e) => {
            setIsLoading(true);
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="h-9 rounded-lg border border-input bg-card px-2.5 text-xs text-foreground outline-none focus-visible:border-ring"
        >
          <option value="">All statuses</option>
          <option value="PENDING">Pending</option>
          <option value="APPROVED">Approved</option>
          <option value="REJECTED">Rejected</option>
        </select>
      </FilterBar>

      {error ? (
        <ErrorState description={error} onRetry={triggerReload} />
      ) : (
        <DataTable
          columns={columns}
          data={items}
          keyExtractor={(r) => r.id}
          isLoading={isLoading}
          pagination={pagination}
          onPageChange={(nextPage) => {
            setIsLoading(true);
            setPage(nextPage);
          }}
          emptyTitle="No overtime requests"
          emptyDescription="Eligible workdays with overtime can be submitted for approval."
        />
      )}

      {canApprove && summary && summary.byDepartment.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Department Overtime Breakdown ({summary.month})
            </CardTitle>
            <CardDescription>
              Calculated vs manager/admin approved overtime by department
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {summary.byDepartment.map((dept) => (
                <div
                  key={dept.department}
                  className="rounded-lg border border-border/70 p-3 text-xs"
                >
                  <p className="font-semibold text-foreground">
                    {dept.department}
                  </p>
                  <p className="mt-1 text-muted-foreground">
                    Calculated: {formatMinutes(dept.calculatedMinutes)} •{" "}
                    <span className="font-medium text-emerald-600">
                      Approved: {formatMinutes(dept.approvedMinutes)}
                    </span>
                  </p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      ) : null}

      {/* Submit OT Request Modal */}
      <FormDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        title="Submit Overtime Approval"
        description="Select a workday with calculated overtime to submit for approval."
        submitLabel="Submit Overtime"
        isSubmitting={saving}
        onSubmit={handleCreateSubmit}
      >
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label>Eligible Workday</Label>
            <select
              className={SELECT_CLS}
              value={formState.attendanceId}
              onChange={(e) => {
                const rec = eligibleRecords.find(
                  (r) => r.id === e.target.value
                );
                setFormState((f) => ({
                  ...f,
                  attendanceId: e.target.value,
                  requestedMinutes:
                    rec?.calculatedOvertimeMinutes ?? f.requestedMinutes,
                }));
              }}
              required
            >
              <option value="">Select attendance record...</option>
              {eligibleRecords.map((r) => (
                <option key={r.id} value={r.id}>
                  {formatDateDisplay(r.attendanceDate)} — Calculated:{" "}
                  {formatMinutes(r.calculatedOvertimeMinutes)}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label>Requested Minutes</Label>
            <Input
              type="number"
              min={15}
              max={720}
              value={formState.requestedMinutes}
              onChange={(e) =>
                setFormState((f) => ({
                  ...f,
                  requestedMinutes: Number(e.target.value),
                }))
              }
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label>Work Justification</Label>
            <Input
              value={formState.reason}
              onChange={(e) =>
                setFormState((f) => ({ ...f, reason: e.target.value }))
              }
              placeholder="e.g. Production release monitoring & incident mitigation"
              required
            />
          </div>
        </div>
      </FormDialog>

      {/* Approve / Reject Modal */}
      <FormDialog
        open={Boolean(reviewTarget)}
        onOpenChange={(open) => {
          if (!open) setReviewTarget(null);
        }}
        title={
          reviewTarget?.decision === "approve"
            ? "Approve Overtime Request"
            : "Reject Overtime Request"
        }
        description={
          reviewTarget
            ? `${reviewTarget.item.employee.firstName} ${reviewTarget.item.employee.lastName} — ${formatDateDisplay(reviewTarget.item.attendanceDate)}`
            : ""
        }
        submitLabel={
          reviewTarget?.decision === "approve"
            ? "Approve Overtime"
            : "Reject Request"
        }
        isSubmitting={reviewing}
        onSubmit={handleReviewSubmit}
      >
        <div className="space-y-3">
          {reviewTarget?.decision === "approve" ? (
            <div className="space-y-1.5">
              <Label>Approved Minutes</Label>
              <Input
                type="number"
                min={1}
                max={720}
                value={approvedMinutes}
                onChange={(e) => setApprovedMinutes(Number(e.target.value))}
                required
              />
            </div>
          ) : null}
          <div className="space-y-1.5">
            <Label>Reviewer Comment (optional)</Label>
            <Input
              value={reviewComment}
              onChange={(e) => setReviewComment(e.target.value)}
              placeholder="Optional decision comment..."
            />
          </div>
        </div>
      </FormDialog>
    </div>
  );
}
