"use client";

import * as React from "react";
import { Calendar, Clock, Coffee, Timer, UserCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";
import {
  formatDateDisplay,
  formatMinutes,
  formatTimeDisplay,
  getAttendanceBadgeVariant,
} from "@/components/attendance/attendance-formatters";
import type { AttendanceRecord } from "@/types/hrms";

export function AttendanceDetailDialog({
  record,
  open,
  onOpenChange,
  timezone,
}: {
  record: AttendanceRecord | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  timezone?: string;
}) {
  if (!record) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2.5">
            <span>Attendance Details</span>
            <Badge variant={getAttendanceBadgeVariant(record.status)}>
              {record.status.replace("_", " ")}
            </Badge>
          </DialogTitle>
          <DialogDescription>
            {record.employee.firstName} {record.employee.lastName} (
            {record.employee.employeeCode}) • {formatDateDisplay(record.attendanceDate)}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 text-sm">
          <div className="grid grid-cols-2 gap-3 rounded-lg border border-border/80 bg-muted/30 p-3.5">
            <div>
              <p className="text-xs text-muted-foreground">Check In</p>
              <p className="mt-0.5 flex items-center gap-1.5 font-medium">
                <Clock className="h-3.5 w-3.5 text-primary" />
                {formatTimeDisplay(record.checkInTime, timezone)}
              </p>
              {record.isLate ? (
                <p className="mt-0.5 text-xs text-amber-600">
                  Late by {record.lateByMinutes} min
                </p>
              ) : null}
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Check Out</p>
              <p className="mt-0.5 flex items-center gap-1.5 font-medium">
                <UserCheck className="h-3.5 w-3.5 text-emerald-600" />
                {formatTimeDisplay(record.checkOutTime, timezone)}
              </p>
              {record.isEarlyDeparture ? (
                <p className="mt-0.5 text-xs text-amber-600">
                  Early by {record.earlyDepartureMinutes} min
                </p>
              ) : null}
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Working Hours</p>
              <p className="mt-0.5 flex items-center gap-1.5 font-medium">
                <Timer className="h-3.5 w-3.5 text-indigo-600" />
                {formatMinutes(record.totalWorkingMinutes)}
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Break Duration</p>
              <p className="mt-0.5 flex items-center gap-1.5 font-medium">
                <Coffee className="h-3.5 w-3.5 text-amber-600" />
                {formatMinutes(record.totalBreakMinutes)}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="rounded-lg border border-border/70 p-3">
              <span className="text-muted-foreground">Assigned Shift</span>
              <p className="mt-1 font-medium text-foreground">
                {record.shift
                  ? `${record.shift.name} (${record.shift.startTime} - ${record.shift.endTime})`
                  : "Unassigned / Standard Policy"}
              </p>
            </div>
            <div className="rounded-lg border border-border/70 p-3">
              <span className="text-muted-foreground">Overtime (Calc / Approved)</span>
              <p className="mt-1 font-medium text-foreground">
                {formatMinutes(record.calculatedOvertimeMinutes)} /{" "}
                <span className="text-emerald-600">
                  {formatMinutes(record.approvedOvertimeMinutes)}
                </span>
              </p>
            </div>
          </div>

          {record.breaks && record.breaks.length > 0 ? (
            <div>
              <h4 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                <Coffee className="h-3.5 w-3.5" />
                Break Sessions ({record.breaks.length})
              </h4>
              <div className="space-y-1.5">
                {record.breaks.map((brk) => (
                  <div
                    key={brk.id}
                    className="flex items-center justify-between rounded-md border border-border/60 px-3 py-2 text-xs"
                  >
                    <span>
                      {formatTimeDisplay(brk.breakStartTime, timezone)} -{" "}
                      {brk.breakEndTime
                        ? formatTimeDisplay(brk.breakEndTime, timezone)
                        : "Ongoing"}
                    </span>
                    <Badge variant={brk.status === "ACTIVE" ? "warning" : "secondary"}>
                      {brk.status === "ACTIVE"
                        ? "Active"
                        : `${brk.durationMinutes} min`}
                    </Badge>
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          {(record.notes || record.manualReason || record.isRegularized) && (
            <>
              <Separator />
              <div className="space-y-1.5 text-xs">
                {record.isManualEntry ? (
                  <p className="flex items-center gap-1.5 font-medium text-indigo-600">
                    <Calendar className="h-3.5 w-3.5" />
                    Manual / Admin Adjusted Entry
                  </p>
                ) : null}
                {record.isRegularized ? (
                  <p className="font-medium text-emerald-600">
                    Regularized via approved correction request
                  </p>
                ) : null}
                {record.manualReason ? (
                  <p className="text-muted-foreground">
                    <span className="font-medium text-foreground">Reason: </span>
                    {record.manualReason}
                  </p>
                ) : null}
                {record.notes ? (
                  <p className="text-muted-foreground">
                    <span className="font-medium text-foreground">Notes: </span>
                    {record.notes}
                  </p>
                ) : null}
              </div>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
