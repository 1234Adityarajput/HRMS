"use client";

import * as React from "react";
import Link from "next/link";
import { Ban, Eye, Plus, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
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
  fetchLeaveApplications,
  fetchLeaveTypes,
  requestLeaveCancellation,
  withdrawLeaveApplication,
} from "@/services/hrms.service";
import type { ApiPaginationMeta } from "@/types/api";
import type { LeaveApplicationItem, LeaveTypeItem } from "@/types/hrms";

const SELECT_CLS =
  "h-9 rounded-lg border border-input bg-card px-2.5 text-xs text-foreground outline-none focus-visible:border-ring";

export function LeaveHistoryWorkspace() {
  const [items, setItems] = React.useState<LeaveApplicationItem[]>([]);
  const [leaveTypes, setLeaveTypes] = React.useState<LeaveTypeItem[]>([]);
  const [pagination, setPagination] = React.useState<ApiPaginationMeta>();
  const [leaveTypeId, setLeaveTypeId] = React.useState("");
  const [status, setStatus] = React.useState("");
  const [startDate, setStartDate] = React.useState("");
  const [endDate, setEndDate] = React.useState("");
  const [page, setPage] = React.useState(1);

  const [detailApp, setDetailApp] =
    React.useState<LeaveApplicationItem | null>(null);
  const [withdrawTarget, setWithdrawTarget] =
    React.useState<LeaveApplicationItem | null>(null);
  const [cancelTarget, setCancelTarget] =
    React.useState<LeaveApplicationItem | null>(null);
  const [cancelReason, setCancelReason] = React.useState("");
  const [acting, setActing] = React.useState(false);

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
        const [appsRes, typesRes] = await Promise.all([
          fetchLeaveApplications({
            scope: "self",
            page,
            pageSize: 15,
            leaveTypeId: leaveTypeId || undefined,
            status: status || undefined,
            startDate: startDate || undefined,
            endDate: endDate || undefined,
          }),
          fetchLeaveTypes({ pageSize: 50 }),
        ]);
        if (cancelled) return;
        if (!appsRes.success) {
          setError(appsRes.error.message ?? "Failed to load leave history");
          return;
        }
        setItems(appsRes.data);
        setPagination(appsRes.meta?.pagination);
        if (typesRes.success) setLeaveTypes(typesRes.data);
        setError(null);
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Failed to load leave history"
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
  }, [page, leaveTypeId, status, startDate, endDate, reloadKey]);

  async function handleWithdraw() {
    if (!withdrawTarget) return;
    setActing(true);
    try {
      const res = await withdrawLeaveApplication(withdrawTarget.id);
      if (!res.success) {
        toast.error(res.error.message ?? "Could not withdraw application");
        return;
      }
      toast.success("Application withdrawn and reserved balance released");
      setWithdrawTarget(null);
      triggerReload();
    } finally {
      setActing(false);
    }
  }

  async function handleCancelSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!cancelTarget) return;
    setActing(true);
    try {
      const res = await requestLeaveCancellation(
        cancelTarget.id,
        cancelReason.trim()
      );
      if (!res.success) {
        toast.error(res.error.message ?? "Could not request cancellation");
        return;
      }
      toast.success(
        res.data.application.status === "CANCELLED"
          ? "Leave cancelled and balance restored"
          : "Cancellation request sent for approval"
      );
      setCancelTarget(null);
      setCancelReason("");
      triggerReload();
    } finally {
      setActing(false);
    }
  }

  const columns: DataTableColumn<LeaveApplicationItem>[] = [
    {
      key: "leaveType",
      header: "Leave Type",
      cell: (a) => (
        <div>
          <p className="font-medium text-foreground">{a.leaveType.name}</p>
          <p className="text-xs text-muted-foreground">
            {a.isHalfDay
              ? `Half Day (${a.halfDaySession?.replace("_", " ") ?? ""})`
              : "Full Day"}
          </p>
        </div>
      ),
    },
    {
      key: "dates",
      header: "Dates",
      cell: (a) => (
        <span className="text-xs">
          {formatDateDisplay(a.startDate)} → {formatDateDisplay(a.endDate)}
        </span>
      ),
    },
    {
      key: "totalDays",
      header: "Days",
      cell: (a) => (
        <span className="font-semibold">{formatLeaveDays(a.totalDays)} d</span>
      ),
    },
    {
      key: "appliedAt",
      header: "Applied",
      cell: (a) => formatDateDisplay(a.appliedAt),
    },
    {
      key: "approver",
      header: "Approver",
      cell: (a) => (
        <span className="text-xs text-muted-foreground">
          {a.assignedApprover
            ? `${a.assignedApprover.firstName} ${a.assignedApprover.lastName}`
            : "Admin / Policy"}
        </span>
      ),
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
      header: "",
      className: "text-right",
      cell: (a) => (
        <div className="flex justify-end gap-1">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setDetailApp(a)}
            title="View details"
          >
            <Eye className="size-4" />
          </Button>
          {(a.status === "PENDING" || a.status === "DRAFT") && (
            <Button
              variant="outline"
              size="sm"
              className="h-7 px-2 text-xs"
              onClick={() => setWithdrawTarget(a)}
            >
              <Undo2 className="size-3.5" />
              Withdraw
            </Button>
          )}
          {a.status === "APPROVED" && (
            <Button
              variant="outline"
              size="sm"
              className="h-7 px-2 text-xs text-destructive"
              onClick={() => {
                setCancelTarget(a);
                setCancelReason("");
              }}
            >
              <Ban className="size-3.5" />
              Cancel
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Leave History"
        description="Track leave applications, approval comments, withdraw pending requests, or cancel approved time off."
        actions={
          <Button size="sm" asChild>
            <Link href="/leaves/apply">
              <Plus className="size-4" />
              Apply for Leave
            </Link>
          </Button>
        }
      />

      <FilterBar
        hasActiveFilters={Boolean(leaveTypeId || status || startDate || endDate)}
        onReset={() => {
          setIsLoading(true);
          setLeaveTypeId("");
          setStatus("");
          setStartDate("");
          setEndDate("");
          setPage(1);
        }}
      >
        <select
          value={leaveTypeId}
          onChange={(e) => {
            setIsLoading(true);
            setLeaveTypeId(e.target.value);
            setPage(1);
          }}
          className={SELECT_CLS}
        >
          <option value="">All leave types</option>
          {leaveTypes.map((lt) => (
            <option key={lt.id} value={lt.id}>
              {lt.name} ({lt.code})
            </option>
          ))}
        </select>

        <select
          value={status}
          onChange={(e) => {
            setIsLoading(true);
            setStatus(e.target.value);
            setPage(1);
          }}
          className={SELECT_CLS}
        >
          <option value="">All statuses</option>
          <option value="PENDING">Pending</option>
          <option value="APPROVED">Approved</option>
          <option value="REJECTED">Rejected</option>
          <option value="WITHDRAWN">Withdrawn</option>
          <option value="CANCELLED">Cancelled</option>
          <option value="DRAFT">Draft</option>
        </select>

        <Input
          type="date"
          value={startDate}
          onChange={(e) => {
            setIsLoading(true);
            setStartDate(e.target.value);
            setPage(1);
          }}
          className="h-9 w-36 text-xs"
        />
        <Input
          type="date"
          value={endDate}
          onChange={(e) => {
            setIsLoading(true);
            setEndDate(e.target.value);
            setPage(1);
          }}
          className="h-9 w-36 text-xs"
        />
      </FilterBar>

      {error ? (
        <ErrorState description={error} onRetry={triggerReload} />
      ) : (
        <DataTable
          columns={columns}
          data={items}
          keyExtractor={(a) => a.id}
          isLoading={isLoading}
          pagination={pagination}
          onPageChange={(next) => {
            setIsLoading(true);
            setPage(next);
          }}
          emptyTitle="No leave applications found"
          emptyDescription="Apply for leave or clear your filters to view past applications."
        />
      )}

      {/* Detail Dialog */}
      <Dialog
        open={Boolean(detailApp)}
        onOpenChange={(open) => {
          if (!open) setDetailApp(null);
        }}
      >
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <span>{detailApp?.leaveType.name}</span>
              {detailApp ? (
                <Badge variant={getLeaveStatusVariant(detailApp.status)}>
                  {detailApp.status}
                </Badge>
              ) : null}
            </DialogTitle>
            <DialogDescription>
              {detailApp
                ? `${formatDateDisplay(detailApp.startDate)} – ${formatDateDisplay(detailApp.endDate)} (${formatLeaveDays(detailApp.totalDays)} day(s))`
                : ""}
            </DialogDescription>
          </DialogHeader>
          {detailApp ? (
            <div className="space-y-3 text-xs">
              <div className="rounded-lg border border-border/70 bg-muted/25 p-3 space-y-1">
                <p>
                  <span className="font-semibold">Reason: </span>
                  {detailApp.reason}
                </p>
                {detailApp.reviewComment ? (
                  <p>
                    <span className="font-semibold">Approver Comment: </span>
                    {detailApp.reviewComment}
                  </p>
                ) : null}
                <p className="text-muted-foreground">
                  Excluded: {detailApp.excludedWeeklyOffDays} weekly off(s),{" "}
                  {detailApp.excludedHolidayDays} holiday(s)
                </p>
              </div>
              {detailApp.approvals && detailApp.approvals.length > 0 ? (
                <div>
                  <h4 className="mb-1.5 font-semibold uppercase tracking-wide text-muted-foreground">
                    Approval History
                  </h4>
                  <div className="space-y-1.5">
                    {detailApp.approvals.map((h) => (
                      <div
                        key={h.id}
                        className="flex items-center justify-between rounded border border-border/60 px-2.5 py-1.5"
                      >
                        <div>
                          <span className="font-medium">{h.action}</span>{" "}
                          <span className="text-muted-foreground">
                            ({h.actorRole})
                          </span>
                          {h.comment ? (
                            <p className="text-muted-foreground">{h.comment}</p>
                          ) : null}
                        </div>
                        <span className="text-muted-foreground">
                          {formatDateDisplay(h.createdAt)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          ) : null}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(withdrawTarget)}
        onOpenChange={(open) => {
          if (!open) setWithdrawTarget(null);
        }}
        title="Withdraw Leave Application?"
        description="Withdrawing cancels this pending request and immediately releases any reserved pending balance."
        confirmLabel="Withdraw Request"
        variant="destructive"
        isLoading={acting}
        onConfirm={handleWithdraw}
      />

      <FormDialog
        open={Boolean(cancelTarget)}
        onOpenChange={(open) => {
          if (!open) setCancelTarget(null);
        }}
        title="Request Leave Cancellation"
        description="Provide a reason to cancel this approved leave. Balance and attendance records are restored upon finalization."
        submitLabel="Submit Cancellation"
        isSubmitting={acting}
        onSubmit={handleCancelSubmit}
      >
        <div className="space-y-2">
          <Label>Cancellation Reason</Label>
          <Input
            value={cancelReason}
            onChange={(e) => setCancelReason(e.target.value)}
            placeholder="e.g. Project schedule changed, working during these dates"
            required
          />
        </div>
      </FormDialog>
    </div>
  );
}
