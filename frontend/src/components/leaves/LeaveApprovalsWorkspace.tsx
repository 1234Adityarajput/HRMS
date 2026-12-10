"use client";
import { isFullAccessRole } from "@/types/auth";

import * as React from "react";
import Link from "next/link";
import {
  CalendarCheck,
  CalendarDays,
  Check,
  Clock,
  Eye,
  ShieldAlert,
  UserCog,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { GlobalExportButtons } from "@/components/shared/GlobalExportButtons";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DashboardCard } from "@/components/shared/DashboardCard";
import { DataTable, type DataTableColumn } from "@/components/shared/DataTable";
import { ErrorState } from "@/components/shared/ErrorState";
import { FilterBar } from "@/components/shared/FilterBar";
import { FormDialog } from "@/components/shared/FormDialog";
import { formatDateDisplay } from "@/components/attendance/attendance-formatters";
import {
  formatLeaveDays,
  getLeaveStatusVariant,
} from "@/components/leaves/leave-formatters";
import { PageHeader } from "@/layouts/PageHeader";
import {
  approveLeaveApplication,
  fetchEmployees,
  fetchLeaveApplicationDetail,
  fetchLeaveApplications,
  fetchLeaveBalances,
  fetchLeaveDashboard,
  fetchPendingLeaveCancellations,
  reassignLeaveApprover,
  rejectLeaveApplication,
  reviewLeaveCancellation,
} from "@/services/hrms.service";
import type { ApiPaginationMeta } from "@/types/api";
import type { AuthenticatedUser } from "@/types/auth";
import type {
  EmployeeSummary,
  LeaveApplicationItem,
  LeaveBalanceItem,
  LeaveCancellationItem,
  LeaveDashboardData,
} from "@/types/hrms";

export function LeaveApprovalsWorkspace({
  user,
}: {
  user: AuthenticatedUser;
}) {
  const isAdmin = isFullAccessRole(user.role);
  const scope = isAdmin ? "all" : "team";

  const [tab, setTab] = React.useState<"applications" | "cancellations">(
    "applications"
  );
  const [statusFilter, setStatusFilter] = React.useState("PENDING");
  const [page, setPage] = React.useState(1);
  const [applications, setApplications] = React.useState<
    LeaveApplicationItem[]
  >([]);
  const [pagination, setPagination] = React.useState<ApiPaginationMeta>();
  const [cancellations, setCancellations] = React.useState<
    LeaveCancellationItem[]
  >([]);
  const [dashboard, setDashboard] = React.useState<LeaveDashboardData | null>(
    null
  );
  const [employees, setEmployees] = React.useState<EmployeeSummary[]>([]);

  // Detail & overlapping team view
  const [detailData, setDetailData] = React.useState<{
    application: LeaveApplicationItem;
    overlappingTeamLeaves: Array<{
      id: string;
      startDate: string;
      endDate: string;
      status: string;
      employee: { employeeCode: string; firstName: string; lastName: string };
      leaveType: { name: string; code: string };
    }>;
    balances: LeaveBalanceItem[];
  } | null>(null);

  // Review action modal
  const [reviewTarget, setReviewTarget] = React.useState<{
    item: LeaveApplicationItem;
    decision: "approve" | "reject";
    isOverride?: boolean;
  } | null>(null);
  const [reviewComment, setReviewComment] = React.useState("");
  const [acting, setActing] = React.useState(false);

  // Reassign approver modal (Admin)
  const [reassignTarget, setReassignTarget] =
    React.useState<LeaveApplicationItem | null>(null);
  const [newApproverId, setNewApproverId] = React.useState("");
  const [reassignComment, setReassignComment] = React.useState("");

  // Cancellation review modal
  const [cancelTarget, setCancelTarget] = React.useState<{
    item: LeaveCancellationItem;
    decision: "approve" | "reject";
  } | null>(null);

  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [reloadKey, setReloadKey] = React.useState(0);

  const triggerReload = React.useCallback(() => {
    setIsLoading(true);
    setReloadKey((k) => k + 1);
  }, []);

  React.useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const [appsRes, cancelRes, dashRes, empRes] = await Promise.all([
          fetchLeaveApplications({
            scope,
            status: statusFilter || undefined,
            page,
            pageSize: 15,
          }),
          fetchPendingLeaveCancellations(),
          fetchLeaveDashboard(),
          isAdmin ? fetchEmployees({ pageSize: 100 }) : Promise.resolve(null),
        ]);
        if (cancelled) return;
        if (!appsRes.success) {
          setError(appsRes.error.message ?? "Failed to load leave approvals");
          return;
        }
        setApplications(appsRes.data);
        setPagination(appsRes.meta?.pagination);
        if (cancelRes.success) setCancellations(cancelRes.data);
        if (dashRes.success) setDashboard(dashRes.data);
        if (empRes && empRes.success) setEmployees(empRes.data);
        setError(null);
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Failed to load leave approvals"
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
  }, [scope, statusFilter, page, isAdmin, reloadKey]);

  async function openDetail(app: LeaveApplicationItem) {
    const [detRes, balRes] = await Promise.all([
      fetchLeaveApplicationDetail(app.id),
      fetchLeaveBalances({ employeeId: app.employeeId, year: app.year }),
    ]);
    if (!detRes.success) {
      toast.error(detRes.error.message ?? "Could not load details");
      return;
    }
    setDetailData({
      application: detRes.data.application,
      overlappingTeamLeaves: detRes.data.overlappingTeamLeaves,
      balances: balRes.success ? balRes.data.balances : [],
    });
  }

  async function handleReviewSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!reviewTarget) return;
    setActing(true);
    try {
      const payload = {
        comment: reviewComment.trim() || undefined,
        isOverride: Boolean(reviewTarget.isOverride),
      };
      const res =
        reviewTarget.decision === "approve"
          ? await approveLeaveApplication(reviewTarget.item.id, payload)
          : await rejectLeaveApplication(reviewTarget.item.id, payload);
      if (!res.success) {
        toast.error(res.error.message ?? "Could not review leave");
        return;
      }
      toast.success(
        reviewTarget.decision === "approve"
          ? "Leave approved & attendance synced"
          : "Leave rejected & reservation released"
      );
      setReviewTarget(null);
      setReviewComment("");
      triggerReload();
    } finally {
      setActing(false);
    }
  }

  async function handleReassignSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!reassignTarget || !newApproverId) return;
    setActing(true);
    try {
      const res = await reassignLeaveApprover(reassignTarget.id, {
        approverEmployeeId: newApproverId,
        comment: reassignComment.trim() || undefined,
      });
      if (!res.success) {
        toast.error(res.error.message ?? "Could not reassign approver");
        return;
      }
      toast.success("Leave approver reassigned");
      setReassignTarget(null);
      setReassignComment("");
      triggerReload();
    } finally {
      setActing(false);
    }
  }

  async function handleCancelDecision(e: React.FormEvent) {
    e.preventDefault();
    if (!cancelTarget) return;
    setActing(true);
    try {
      const res = await reviewLeaveCancellation(
        cancelTarget.item.id,
        cancelTarget.decision,
        reviewComment.trim() || undefined
      );
      if (!res.success) {
        toast.error(res.error.message ?? "Could not process cancellation");
        return;
      }
      toast.success(
        cancelTarget.decision === "approve"
          ? "Cancellation approved and leave balance restored"
          : "Cancellation request rejected"
      );
      setCancelTarget(null);
      setReviewComment("");
      triggerReload();
    } finally {
      setActing(false);
    }
  }

  const columns: DataTableColumn<LeaveApplicationItem>[] = [
    {
      key: "employee",
      header: "Employee",
      cell: (a) => (
        <div>
          <p className="font-medium text-foreground">
            {a.employee.firstName} {a.employee.lastName}
          </p>
          <p className="text-xs text-muted-foreground">
            {a.employee.employeeCode} •{" "}
            {a.employee.department?.name ?? "Unassigned"}
          </p>
        </div>
      ),
    },
    {
      key: "leaveType",
      header: "Leave",
      cell: (a) => (
        <div>
          <p className="font-medium">
            {a.leaveType.name} ({formatLeaveDays(a.totalDays)}d)
          </p>
          <p className="text-xs text-muted-foreground">
            {formatDateDisplay(a.startDate)} → {formatDateDisplay(a.endDate)}
          </p>
        </div>
      ),
    },
    {
      key: "reason",
      header: "Reason",
      cell: (a) => <p className="max-w-xs line-clamp-2 text-xs">{a.reason}</p>,
    },
    {
      key: "status",
      header: "Status",
      cell: (a) => (
        <Badge variant={getLeaveStatusVariant(a.status)}>{a.status}</Badge>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      className: "text-right",
      cell: (a) => (
        <div className="flex flex-wrap justify-end gap-1">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => void openDetail(a)}
            title="Inspect balance & team overlaps"
          >
            <Eye className="size-4" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="text-destructive hover:text-destructive"
            onClick={async (e) => {
              e.stopPropagation();
              const res = await fetch(`/api/leaves/${a.id}`, {
                method: "DELETE",
                credentials: "include",
              });
              if (res.ok) window.location.reload();
            }}
          >
            Delete
          </Button>
          {a.status === "PENDING" ? (
            <>
              <Button
                size="sm"
                variant="outline"
                className="h-7 gap-1 border-emerald-500/40 text-emerald-700 hover:bg-emerald-500/10"
                onClick={() => {
                  setReviewTarget({ item: a, decision: "approve" });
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
                  setReviewTarget({ item: a, decision: "reject" });
                  setReviewComment("");
                }}
              >
                <X className="size-3.5" />
                Reject
              </Button>
            </>
          ) : isAdmin && a.status === "REJECTED" ? (
            <Button
              size="sm"
              variant="outline"
              className="h-7 gap-1 text-xs"
              onClick={() => {
                setReviewTarget({
                  item: a,
                  decision: "approve",
                  isOverride: true,
                });
                setReviewComment("");
              }}
            >
              <ShieldAlert className="size-3.5" />
              Override
            </Button>
          ) : null}
          {isAdmin && a.status === "PENDING" ? (
            <Button
              size="sm"
              variant="ghost"
              title="Reassign Approver"
              onClick={() => {
                setReassignTarget(a);
                setNewApproverId(a.assignedApprover?.id ?? "");
                setReassignComment("");
              }}
            >
              <UserCog className="size-4" />
            </Button>
          ) : null}
        </div>
      ),
    },
  ];

  const cancelCols: DataTableColumn<LeaveCancellationItem>[] = [
    {
      key: "employee",
      header: "Employee",
      cell: (c) => (
        <span className="font-medium">
          {c.employee.firstName} {c.employee.lastName} (
          {c.employee.employeeCode})
        </span>
      ),
    },
    {
      key: "leave",
      header: "Leave Period",
      cell: (c) => (
        <span className="text-xs">
          {c.leaveApplication.leaveType.name} •{" "}
          {formatDateDisplay(c.leaveApplication.startDate)} →{" "}
          {formatDateDisplay(c.leaveApplication.endDate)} (
          {formatLeaveDays(c.leaveApplication.totalDays)}d)
        </span>
      ),
    },
    {
      key: "reason",
      header: "Cancellation Reason",
      cell: (c) => <span className="text-xs">{c.reason}</span>,
    },
    {
      key: "actions",
      header: "Decision",
      className: "text-right",
      cell: (c) => (
        <div className="flex justify-end gap-1.5">
          <Button
            size="sm"
            variant="outline"
            className="h-7 gap-1 border-emerald-500/40 text-emerald-700"
            onClick={() => {
              setCancelTarget({ item: c, decision: "approve" });
              setReviewComment("");
            }}
          >
            <Check className="size-3.5" />
            Approve Restore
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="h-7 gap-1 border-rose-500/40 text-rose-700"
            onClick={() => {
              setCancelTarget({ item: c, decision: "reject" });
              setReviewComment("");
            }}
          >
            <X className="size-3.5" />
            Reject
          </Button>
        </div>
      ),
    },
  ];

  const sum = dashboard?.summary ?? {};

  return (
    <div className="space-y-6">
      <PageHeader
        title={isAdmin ? "Company Leave Approvals" : "Team Leave Approvals"}
        description={
          isAdmin
            ? "Review company leave applications, cancellation requests, approver reassignments, and overrides."
            : "Review pending leave & cancellation requests for your assigned direct reports."
        }
        actions={
          <Button variant="outline" size="sm" asChild>
            <Link href="/leaves/calendar">
              <CalendarDays className="size-4" />
              Team Leave Calendar
            </Link>
          </Button>
        }
      />

      {dashboard ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <DashboardCard
            title={isAdmin ? "Pending Requests" : "Team Members"}
            value={
              isAdmin
                ? (sum.pendingApplications ?? 0)
                : (sum.totalTeamMembers ?? 0)
            }
            subtitle={isAdmin ? "Company-wide queue" : "Assigned team size"}
            icon={Users}
            iconTone="indigo"
          />
          <DashboardCard
            title="On Leave Today"
            value={sum.employeesOnLeaveToday ?? 0}
            subtitle="Active approved leaves"
            icon={CalendarCheck}
            iconTone="emerald"
          />
          <DashboardCard
            title="Pending Approvals"
            value={
              isAdmin
                ? (sum.pendingApplications ?? 0)
                : (sum.pendingApprovals ?? 0)
            }
            subtitle="Requires action"
            icon={Clock}
            iconTone="amber"
          />
          <DashboardCard
            title="Pending Cancellations"
            value={sum.pendingCancellations ?? cancellations.length}
            subtitle="Approved leave cancellations"
            icon={ShieldAlert}
            iconTone="sky"
          />
        </div>
      ) : null}

      <Tabs
        value={tab}
        onValueChange={(v) => setTab(v as "applications" | "cancellations")}
      >
        <TabsList>
          <TabsTrigger value="applications">Leave Applications</TabsTrigger>
          <TabsTrigger value="cancellations">
            Cancellation Requests ({cancellations.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="applications" className="mt-4 space-y-4">
          <FilterBar>
            <select
              value={statusFilter}
              onChange={(e) => {
                setIsLoading(true);
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="h-9 rounded-lg border border-input bg-card px-2.5 text-xs text-foreground outline-none focus-visible:border-ring"
            >
              <option value="PENDING">Pending Approval</option>
              <option value="APPROVED">Approved</option>
              <option value="REJECTED">Rejected</option>
              <option value="CANCELLED">Cancelled</option>
              <option value="">All statuses</option>
            </select>
          </FilterBar>

          {error ? (
            <ErrorState description={error} onRetry={triggerReload} />
          ) : (
            <DataTable
              columns={columns}
              data={applications}
              keyExtractor={(a) => a.id}
              isLoading={isLoading}
              pagination={pagination}
              onPageChange={(next) => {
                setIsLoading(true);
                setPage(next);
              }}
              emptyTitle="No leave requests matching filter"
              emptyDescription="Leave requests submitted by team members appear here."
            />
          )}
        </TabsContent>

        <TabsContent value="cancellations" className="mt-4">
          <DataTable
            columns={cancelCols}
            data={cancellations}
            keyExtractor={(c) => c.id}
            isLoading={isLoading}
            emptyTitle="No pending cancellation requests"
            emptyDescription="Requests to cancel already-approved leaves appear here."
          />
        </TabsContent>
      </Tabs>

      {/* Inspect Balance + Team Overlap Modal */}
      <Dialog
        open={Boolean(detailData)}
        onOpenChange={(open) => {
          if (!open) setDetailData(null);
        }}
      >
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {detailData?.application.employee.firstName}{" "}
              {detailData?.application.employee.lastName} —{" "}
              {detailData?.application.leaveType.name}
            </DialogTitle>
            <DialogDescription>
              {detailData
                ? `${formatDateDisplay(detailData.application.startDate)} → ${formatDateDisplay(detailData.application.endDate)} (${formatLeaveDays(detailData.application.totalDays)} days)`
                : ""}
            </DialogDescription>
          </DialogHeader>
          {detailData ? (
            <div className="space-y-4 text-xs">
              <div className="rounded-lg border border-border/70 bg-muted/25 p-3">
                <p>
                  <span className="font-semibold">Reason: </span>
                  {detailData.application.reason}
                </p>
              </div>
              <div>
                <h4 className="mb-1.5 font-semibold uppercase text-muted-foreground">
                  Employee Current Leave Balances
                </h4>
                <div className="grid grid-cols-2 gap-2">
                  {detailData.balances.map((b) => (
                    <div
                      key={b.id}
                      className="flex justify-between rounded border border-border/70 px-2.5 py-1.5"
                    >
                      <span>{b.leaveType.code}</span>
                      <span className="font-semibold">
                        {formatLeaveDays(b.availableDays)} d avail
                      </span>
                    </div>
                  ))}
                </div>
              </div>
              <div>
                <h4 className="mb-1.5 font-semibold uppercase text-muted-foreground">
                  Overlapping Department / Team Leaves (
                  {detailData.overlappingTeamLeaves.length})
                </h4>
                {detailData.overlappingTeamLeaves.length === 0 ? (
                  <p className="text-muted-foreground">
                    No overlapping team absences during these dates.
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {detailData.overlappingTeamLeaves.map((ol) => (
                      <div
                        key={ol.id}
                        className="flex items-center justify-between rounded border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5"
                      >
                        <span>
                          {ol.employee.firstName} {ol.employee.lastName} (
                          {ol.leaveType.code})
                        </span>
                        <span>
                          {formatDateDisplay(ol.startDate)} –{" "}
                          {formatDateDisplay(ol.endDate)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>

      {/* Approve / Reject / Override Dialog */}
      <FormDialog
        open={Boolean(reviewTarget)}
        onOpenChange={(open) => {
          if (!open) setReviewTarget(null);
        }}
        title={
          reviewTarget?.isOverride
            ? "Admin Override Decision"
            : reviewTarget?.decision === "approve"
              ? "Approve Leave Request"
              : "Reject Leave Request"
        }
        description={
          reviewTarget
            ? `${reviewTarget.item.employee.firstName} ${reviewTarget.item.employee.lastName} — ${formatLeaveDays(reviewTarget.item.totalDays)}d ${reviewTarget.item.leaveType.code}`
            : ""
        }
        submitLabel={
          reviewTarget?.decision === "approve" ? "Approve Leave" : "Reject Leave"
        }
        isSubmitting={acting}
        onSubmit={handleReviewSubmit}
      >
        <div className="space-y-2">
          <Label>
            {reviewTarget?.isOverride
              ? "Mandatory Override Justification"
              : "Reviewer Comment (optional)"}
          </Label>
          <Input
            value={reviewComment}
            onChange={(e) => setReviewComment(e.target.value)}
            placeholder="Add decision note..."
            required={Boolean(reviewTarget?.isOverride)}
          />
        </div>
      </FormDialog>

      {/* Reassign Approver Dialog */}
      {isAdmin ? (
        <FormDialog
          open={Boolean(reassignTarget)}
          onOpenChange={(open) => {
            if (!open) setReassignTarget(null);
          }}
          title="Reassign Leave Approver"
          description="Route this pending leave request to another manager or administrator."
          submitLabel="Reassign"
          isSubmitting={acting}
          onSubmit={handleReassignSubmit}
        >
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label>New Approver</Label>
              <select
                className="flex h-9 w-full rounded-lg border border-input bg-card px-3 py-1.5 text-sm"
                value={newApproverId}
                onChange={(e) => setNewApproverId(e.target.value)}
                required
              >
                <option value="">Select approver...</option>
                {employees
                  .filter((e) => e.id !== reassignTarget?.employeeId)
                  .map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.employeeCode} — {emp.firstName} {emp.lastName}
                    </option>
                  ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label>Note (optional)</Label>
              <Input
                value={reassignComment}
                onChange={(e) => setReassignComment(e.target.value)}
                placeholder="Reason for reassignment..."
              />
            </div>
          </div>
        </FormDialog>
      ) : null}

      {/* Cancellation Review Dialog */}
      <FormDialog
        open={Boolean(cancelTarget)}
        onOpenChange={(open) => {
          if (!open) setCancelTarget(null);
        }}
        title={
          cancelTarget?.decision === "approve"
            ? "Approve Cancellation & Restore Balance"
            : "Reject Cancellation Request"
        }
        description={
          cancelTarget
            ? `${cancelTarget.item.employee.firstName} ${cancelTarget.item.employee.lastName}`
            : ""
        }
        submitLabel={
          cancelTarget?.decision === "approve"
            ? "Approve Cancellation"
            : "Reject"
        }
        isSubmitting={acting}
        onSubmit={handleCancelDecision}
      >
        <div className="space-y-2">
          <Label>Comment (optional)</Label>
          <Input
            value={reviewComment}
            onChange={(e) => setReviewComment(e.target.value)}
            placeholder="Decision note..."
          />
        </div>
      </FormDialog>
    </div>
  );
}
