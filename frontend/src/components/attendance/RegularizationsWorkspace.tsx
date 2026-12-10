"use client";
import { isFullAccessRole } from "@/types/auth";

import * as React from "react";
import { Check, FileUp, Plus, X } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DataTable, type DataTableColumn } from "@/components/shared/DataTable";
import { ErrorState } from "@/components/shared/ErrorState";
import { FilterBar } from "@/components/shared/FilterBar";
import { FormDialog } from "@/components/shared/FormDialog";
import {
  formatDateDisplay,
  formatTimeDisplay,
  getWorkflowBadgeVariant,
} from "@/components/attendance/attendance-formatters";
import { PageHeader } from "@/layouts/PageHeader";
import { regularizationFormSchema } from "@/lib/validators";
import {
  approveRegularization,
  fetchRegularizations,
  rejectRegularization,
  submitRegularization,
} from "@/services/hrms.service";
import type { ApiPaginationMeta } from "@/types/api";
import type { AuthenticatedUser } from "@/types/auth";
import type { RegularizationItem } from "@/types/hrms";

export function RegularizationsWorkspace({
  user,
}: {
  user: AuthenticatedUser;
}) {
  const canApprove = isFullAccessRole(user.role) || user.role === "MANAGER";
  const defaultScope: "self" | "team" | "all" =
    isFullAccessRole(user.role) ? "all" : user.role === "MANAGER" ? "team" : "self";

  const [tab, setTab] = React.useState<"self" | "approvals">(
    canApprove ? "approvals" : "self"
  );
  const [items, setItems] = React.useState<RegularizationItem[]>([]);
  const [pagination, setPagination] = React.useState<ApiPaginationMeta>();
  const [statusFilter, setStatusFilter] = React.useState("");
  const [page, setPage] = React.useState(1);

  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [reloadKey, setReloadKey] = React.useState(0);

  // Submit dialog
  const [createOpen, setCreateOpen] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [formState, setFormState] = React.useState({
    attendanceDate: new Date().toISOString().slice(0, 10),
    requestedCheckIn: "09:00",
    requestedCheckOut: "18:00",
    reason: "",
  });
  const [attachmentFile, setAttachmentFile] = React.useState<File | null>(null);

  // Review dialog
  const [reviewTarget, setReviewTarget] = React.useState<{
    item: RegularizationItem;
    decision: "approve" | "reject";
  } | null>(null);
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
        const res = await fetchRegularizations({
          scope,
          status: statusFilter || undefined,
          page,
          pageSize: 15,
        });
        if (cancelled) return;
        if (!res.success) {
          setError(res.error.message ?? "Failed to load regularization requests");
          return;
        }
        setItems(res.data);
        setPagination(res.meta?.pagination);
        setError(null);
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Failed to load regularization requests"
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
  }, [tab, defaultScope, statusFilter, page, reloadKey]);

  async function handleCreateSubmit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = regularizationFormSchema.safeParse(formState);
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Invalid correction details");
      return;
    }

    setSaving(true);
    try {
      const res = await submitRegularization({
        attendanceDate: parsed.data.attendanceDate,
        requestedCheckIn: parsed.data.requestedCheckIn || undefined,
        requestedCheckOut: parsed.data.requestedCheckOut || undefined,
        reason: parsed.data.reason,
        file: attachmentFile,
      });

      if (!res.success) {
        toast.error(res.error?.message ?? "Could not submit regularization");
        return;
      }
      toast.success("Regularization request submitted for review");
      setCreateOpen(false);
      setFormState({
        attendanceDate: new Date().toISOString().slice(0, 10),
        requestedCheckIn: "09:00",
        requestedCheckOut: "18:00",
        reason: "",
      });
      setAttachmentFile(null);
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
          ? await approveRegularization(
              reviewTarget.item.id,
              reviewComment.trim() || undefined
            )
          : await rejectRegularization(
              reviewTarget.item.id,
              reviewComment.trim() || undefined
            );

      if (!res.success) {
        toast.error(res.error?.message ?? "Could not process review");
        return;
      }
      toast.success(
        reviewTarget.decision === "approve"
          ? "Approved and attendance recalculated"
          : "Regularization request rejected"
      );
      setReviewTarget(null);
      setReviewComment("");
      triggerReload();
    } finally {
      setReviewing(false);
    }
  }

  const columns: DataTableColumn<RegularizationItem>[] = [
    ...(tab === "approvals"
      ? [
          {
            key: "employee",
            header: "Employee",
            cell: (r: RegularizationItem) => (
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
      : [
          {
            key: "deleteAction",
            header: "Actions",
            cell: (r: RegularizationItem) =>
              r.status === "PENDING" ? (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="text-destructive hover:text-destructive"
                  onClick={async () => {
                    const res = await fetch(`/api/regularizations/${r.id}`, {
                      method: "DELETE",
                      credentials: "include",
                    });
                    if (res.ok) window.location.reload();
                  }}
                >
                  Delete
                </Button>
              ) : null,
          },
        ]),
    {
      key: "attendanceDate",
      header: "Date",
      cell: (r) => (
        <span className="font-medium">
          {formatDateDisplay(r.attendanceDate)}
        </span>
      ),
    },
    {
      key: "requestedTimes",
      header: "Requested Punch Times",
      cell: (r) => (
        <div className="text-xs">
          <p>
            In: <span className="font-medium">{formatTimeDisplay(r.requestedCheckIn, "UTC")}</span>
          </p>
          <p>
            Out: <span className="font-medium">{formatTimeDisplay(r.requestedCheckOut, "UTC")}</span>
          </p>
        </div>
      ),
    },
    {
      key: "reason",
      header: "Reason",
      cell: (r) => (
        <div className="max-w-xs text-xs">
          <p className="line-clamp-2 text-foreground">{r.reason}</p>
          {r.attachmentName ? (
            <p className="mt-0.5 text-[11px] text-primary">
              Attachment: {r.attachmentName}
            </p>
          ) : null}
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
            cell: (r: RegularizationItem) =>
              r.status === "PENDING" ? (
                <div className="flex justify-end gap-1.5">
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-7 gap-1 border-emerald-500/40 text-emerald-700 hover:bg-emerald-500/10"
                    onClick={() => {
                      setReviewTarget({ item: r, decision: "approve" });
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
                <div className="flex items-center gap-2">
                  <span className="text-xs text-muted-foreground">Reviewed</span>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="text-destructive hover:text-destructive"
                    onClick={async () => {
                      const res = await fetch(`/api/regularizations/${r.id}`, {
                        method: "DELETE",
                        credentials: "include",
                      });
                      if (res.ok) window.location.reload();
                    }}
                  >
                    Delete
                  </Button>
                </div>
              ),
          },
        ]
      : [
          {
            key: "deleteAction",
            header: "Actions",
            cell: (r: RegularizationItem) =>
              r.status === "PENDING" ? (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="text-destructive hover:text-destructive"
                  onClick={async () => {
                    const res = await fetch(`/api/regularizations/${r.id}`, {
                      method: "DELETE",
                      credentials: "include",
                    });
                    if (res.ok) window.location.reload();
                  }}
                >
                  Delete
                </Button>
              ) : null,
          },
        ]),
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Attendance Regularization"
        description="Submit attendance correction requests for missed punches or review team regularization approvals."
        actions={
          user.employeeId ? (
            <Button size="sm" onClick={() => setCreateOpen(true)}>
              <Plus className="size-4" />
              Request Regularization
            </Button>
          ) : null
        }
      />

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
          <TabsContent value="approvals" className="mt-4 space-y-4" />
          <TabsContent value="self" className="mt-4 space-y-4" />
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
        <select
          value={statusFilter}
          onChange={(e) => {
            setIsLoading(true);
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="h-9 rounded-lg border border-input bg-card px-2.5 text-xs text-foreground outline-none focus-visible:border-ring"
        >
          <option value="">All request statuses</option>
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
          emptyTitle="No regularization requests"
          emptyDescription="Submitted correction requests appear here with real-time approval status."
        />
      )}

      {/* Submit Regularization Modal */}
      <FormDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        title="Request Attendance Regularization"
        description="Provide corrected punch timings and justification. Approved requests automatically recalculate working hours."
        submitLabel="Submit Request"
        isSubmitting={saving}
        onSubmit={handleCreateSubmit}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2">
            <Label>Attendance Date</Label>
            <Input
              type="date"
              value={formState.attendanceDate}
              onChange={(e) =>
                setFormState((f) => ({
                  ...f,
                  attendanceDate: e.target.value,
                }))
              }
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label>Requested Check-In (HH:mm UTC)</Label>
            <Input
              type="time"
              value={formState.requestedCheckIn}
              onChange={(e) =>
                setFormState((f) => ({
                  ...f,
                  requestedCheckIn: e.target.value,
                }))
              }
            />
          </div>
          <div className="space-y-1.5">
            <Label>Requested Check-Out (HH:mm UTC)</Label>
            <Input
              type="time"
              value={formState.requestedCheckOut}
              onChange={(e) =>
                setFormState((f) => ({
                  ...f,
                  requestedCheckOut: e.target.value,
                }))
              }
            />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label>Reason for Correction</Label>
            <Input
              value={formState.reason}
              onChange={(e) =>
                setFormState((f) => ({ ...f, reason: e.target.value }))
              }
              placeholder="e.g. Missed evening biometric punch due to client call"
              required
            />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label className="flex items-center gap-1.5">
              <FileUp className="h-3.5 w-3.5 text-muted-foreground" />
              Supporting Attachment (optional PDF/Image, max 5MB)
            </Label>
            <Input
              type="file"
              accept=".pdf,image/png,image/jpeg,image/webp"
              onChange={(e) =>
                setAttachmentFile(e.target.files?.[0] ?? null)
              }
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
            ? "Approve Regularization Request"
            : "Reject Regularization Request"
        }
        description={
          reviewTarget
            ? `${reviewTarget.item.employee.firstName} ${reviewTarget.item.employee.lastName} — ${formatDateDisplay(reviewTarget.item.attendanceDate)}`
            : ""
        }
        submitLabel={
          reviewTarget?.decision === "approve"
            ? "Approve & Recalculate"
            : "Reject Request"
        }
        isSubmitting={reviewing}
        onSubmit={handleReviewSubmit}
      >
        <div className="space-y-2">
          <Label>Reviewer Comment (optional)</Label>
          <Input
            value={reviewComment}
            onChange={(e) => setReviewComment(e.target.value)}
            placeholder="Add decision note for audit trail..."
          />
        </div>
      </FormDialog>
    </div>
  );
}
