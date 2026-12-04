"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, CalendarCheck, FileUp, Info, Send } from "lucide-react";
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
import { ErrorState } from "@/components/shared/ErrorState";
import { LoadingState } from "@/components/shared/LoadingState";
import { formatLeaveDays } from "@/components/leaves/leave-formatters";
import { PageHeader } from "@/layouts/PageHeader";
import { applyLeaveFormSchema } from "@/lib/validators";
import {
  fetchLeaveTypes,
  previewLeaveApplication,
  submitLeaveApplication,
} from "@/services/hrms.service";
import type {
  HalfDaySession,
  LeavePreviewData,
  LeaveTypeItem,
} from "@/types/hrms";

const SELECT_CLS =
  "flex h-9 w-full rounded-lg border border-input bg-card px-3 py-1.5 text-sm text-foreground outline-none focus-visible:border-ring";

export function ApplyLeaveWorkspace() {
  const router = useRouter();
  const [leaveTypes, setLeaveTypes] = React.useState<LeaveTypeItem[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const todayStr = new Date().toISOString().slice(0, 10);
  const [leaveTypeId, setLeaveTypeId] = React.useState("");
  const [startDate, setStartDate] = React.useState(todayStr);
  const [endDate, setEndDate] = React.useState(todayStr);
  const [isHalfDay, setIsHalfDay] = React.useState(false);
  const [halfDaySession, setHalfDaySession] =
    React.useState<HalfDaySession>("FIRST_HALF");
  const [reason, setReason] = React.useState("");
  const [emergencyContact, setEmergencyContact] = React.useState("");
  const [file, setFile] = React.useState<File | null>(null);

  const [preview, setPreview] = React.useState<LeavePreviewData | null>(null);
  const [previewError, setPreviewError] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  React.useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const res = await fetchLeaveTypes({ pageSize: 50, isActive: "true" });
        if (cancelled) return;
        if (!res.success) {
          setError(res.error.message ?? "Failed to load leave types");
          return;
        }
        setLeaveTypes(res.data);
        if (res.data.length > 0) {
          setLeaveTypeId(res.data[0]!.id);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Failed to load leave types"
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
  }, []);

  React.useEffect(() => {
    if (!leaveTypeId || !startDate || !endDate) return;
    let cancelled = false;
    async function runPreview() {
      const effectiveEnd = isHalfDay ? startDate : endDate;
      if (effectiveEnd < startDate) {
        setPreview(null);
        setPreviewError("Start date cannot be after end date.");
        return;
      }
      try {
        const res = await previewLeaveApplication({
          leaveTypeId,
          startDate,
          endDate: effectiveEnd,
          isHalfDay,
        });
        if (cancelled) return;
        if (!res.success) {
          setPreview(null);
          setPreviewError(res.error.message);
          return;
        }
        setPreview(res.data);
        setPreviewError(null);
      } catch {
        if (!cancelled) setPreviewError("Could not calculate leave preview.");
      }
    }
    void runPreview();
    return () => {
      cancelled = true;
    };
  }, [leaveTypeId, startDate, endDate, isHalfDay]);

  async function handleSubmit(e: React.FormEvent, saveAsDraft = false) {
    e.preventDefault();
    const effectiveEnd = isHalfDay ? startDate : endDate;

    const parsed = applyLeaveFormSchema.safeParse({
      leaveTypeId,
      startDate,
      endDate: effectiveEnd,
      isHalfDay,
      halfDaySession: isHalfDay ? halfDaySession : undefined,
      reason,
      emergencyContact: emergencyContact || undefined,
    });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Please review form inputs");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await submitLeaveApplication({
        ...parsed.data,
        saveAsDraft,
        file,
      });
      if (!res.success) {
        toast.error(res.error.message ?? "Leave application failed");
        return;
      }
      toast.success(
        saveAsDraft
          ? "Leave application saved as draft"
          : "Leave application submitted for approval"
      );
      router.push("/leaves/history");
    } finally {
      setIsSubmitting(false);
    }
  }

  if (isLoading) return <LoadingState variant="cards" rows={2} />;
  if (error) return <ErrorState description={error} />;

  const selectedType = leaveTypes.find((t) => t.id === leaveTypeId);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Apply for Leave"
        description="Submit a leave request. Leave days, weekly offs, holidays, and remaining balances are calculated live by the server."
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Leave Request Details</CardTitle>
            <CardDescription>
              All eligibility rules and date overlaps are validated server-side
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={(e) => void handleSubmit(e, false)}
              className="space-y-4"
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5 sm:col-span-2">
                  <Label>Leave Type</Label>
                  <select
                    className={SELECT_CLS}
                    value={leaveTypeId}
                    onChange={(e) => setLeaveTypeId(e.target.value)}
                    required
                  >
                    {leaveTypes.map((lt) => (
                      <option key={lt.id} value={lt.id}>
                        {lt.name} ({lt.code}) — {lt.isPaid ? "Paid" : "Unpaid"}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <Label>Start Date</Label>
                  <Input
                    type="date"
                    value={startDate}
                    onChange={(e) => {
                      setStartDate(e.target.value);
                      if (isHalfDay || e.target.value > endDate) {
                        setEndDate(e.target.value);
                      }
                    }}
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label>End Date</Label>
                  <Input
                    type="date"
                    value={isHalfDay ? startDate : endDate}
                    disabled={isHalfDay}
                    min={startDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    required
                  />
                </div>

                <div className="flex flex-wrap items-center gap-4 sm:col-span-2">
                  <label className="flex items-center gap-2 text-xs font-medium">
                    <input
                      type="checkbox"
                      checked={isHalfDay}
                      disabled={selectedType ? !selectedType.halfDayAllowed : false}
                      onChange={(e) => {
                        setIsHalfDay(e.target.checked);
                        if (e.target.checked) setEndDate(startDate);
                      }}
                    />
                    Apply as Half-Day Leave
                  </label>

                  {isHalfDay ? (
                    <select
                      className="h-9 rounded-lg border border-input bg-card px-2.5 text-xs"
                      value={halfDaySession}
                      onChange={(e) =>
                        setHalfDaySession(e.target.value as HalfDaySession)
                      }
                    >
                      <option value="FIRST_HALF">First Half (Morning)</option>
                      <option value="SECOND_HALF">Second Half (Afternoon)</option>
                    </select>
                  ) : null}
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <Label>Reason</Label>
                  <Input
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="Provide clear context for your manager..."
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label>
                    Emergency Contact{" "}
                    {preview?.policy?.requireEmergencyContact
                      ? "(Required by policy)"
                      : "(Optional)"}
                  </Label>
                  <Input
                    value={emergencyContact}
                    onChange={(e) => setEmergencyContact(e.target.value)}
                    placeholder="Phone or alternate contact..."
                    required={Boolean(preview?.policy?.requireEmergencyContact)}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label className="flex items-center gap-1.5">
                    <FileUp className="h-3.5 w-3.5 text-muted-foreground" />
                    Supporting Document{" "}
                    {selectedType?.requiresDocument ? "(Required)" : "(Optional)"}
                  </Label>
                  <Input
                    type="file"
                    accept=".pdf,image/png,image/jpeg,image/webp"
                    onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-2">
                <Button type="submit" disabled={isSubmitting || Boolean(previewError)}>
                  <Send className="size-4" />
                  {isSubmitting ? "Submitting..." : "Submit Leave Request"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={isSubmitting}
                  onClick={(e) => void handleSubmit(e, true)}
                >
                  Save as Draft
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        {/* Live Calculation Summary */}
        <Card className="h-fit">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <CalendarCheck className="h-4 w-4 text-primary" />
              Backend Duration Preview
            </CardTitle>
            <CardDescription>
              Real-time policy & balance impact calculation
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            {previewError ? (
              <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
                {previewError}
              </div>
            ) : preview ? (
              <>
                <div className="flex items-center justify-between border-b border-border/70 pb-2 text-xs">
                  <span className="text-muted-foreground">Leave Type</span>
                  <Badge variant="outline">
                    {preview.leaveType.name} ({preview.leaveType.code})
                  </Badge>
                </div>

                <div className="space-y-2 rounded-lg border border-border/70 bg-muted/25 p-3 text-xs">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Chargeable Leave Days</span>
                    <span className="font-bold text-foreground">
                      {formatLeaveDays(preview.totalDays)} day(s)
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Excluded Weekly Offs</span>
                    <span>{preview.excludedWeeklyOffDays} day(s)</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Excluded Holidays</span>
                    <span>{preview.excludedHolidayDays} day(s)</span>
                  </div>
                  <div className="flex justify-between border-t border-border/70 pt-2">
                    <span className="text-muted-foreground">Available Balance</span>
                    <span className="font-semibold">
                      {formatLeaveDays(preview.availableBalance)} d
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Remaining After Request</span>
                    <span
                      className={`font-bold ${
                        preview.remainingBalance < 0
                          ? "text-destructive"
                          : "text-emerald-600"
                      }`}
                    >
                      {formatLeaveDays(preview.remainingBalance)} d
                    </span>
                  </div>
                </div>

                {preview.warnings.length > 0 ? (
                  <div className="space-y-1.5 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-300">
                    {preview.warnings.map((w) => (
                      <p key={w} className="flex items-start gap-1.5">
                        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                        <span>{w}</span>
                      </p>
                    ))}
                  </div>
                ) : (
                  <p className="flex items-center gap-1.5 text-xs text-emerald-600">
                    <Info className="h-3.5 w-3.5" />
                    Eligible for submission under active policy.
                  </p>
                )}
              </>
            ) : (
              <p className="text-xs text-muted-foreground">
                Select dates and leave type to calculate duration.
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
