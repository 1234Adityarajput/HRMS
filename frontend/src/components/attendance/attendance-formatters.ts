import type {
  AttendanceStatus,
  OvertimeStatus,
  RegularizationStatus,
  ShiftType,
} from "@/types/hrms";

export const WEEKDAY_NAMES = [
  "Sun",
  "Mon",
  "Tue",
  "Wed",
  "Thu",
  "Fri",
  "Sat",
] as const;

export function formatMinutes(minutes: number | null | undefined): string {
  if (minutes === null || minutes === undefined || minutes <= 0) return "0m";
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

export function formatTimeDisplay(
  iso: string | null | undefined,
  timeZone?: string
): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  const effectiveTz = !timeZone || timeZone === "UTC" ? "Asia/Kolkata" : timeZone;
  return new Intl.DateTimeFormat("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: effectiveTz,
  }).format(d);
}

export function formatDateDisplay(iso: string | null | undefined): string {
  if (!iso) return "—";
  const dateOnly = iso.slice(0, 10);
  const d = new Date(`${dateOnly}T00:00:00.000Z`);
  if (Number.isNaN(d.getTime())) return dateOnly;
  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "short",
    day: "2-digit",
    timeZone: "UTC",
  }).format(d);
}

export function getAttendanceBadgeVariant(
  status: AttendanceStatus
): "success" | "warning" | "destructive" | "info" | "secondary" | "default" {
  switch (status) {
    case "PRESENT":
      return "success";
    case "LATE":
    case "HALF_DAY":
      return "warning";
    case "ABSENT":
      return "destructive";
    case "HOLIDAY":
    case "ON_LEAVE":
      return "info";
    case "WEEKLY_OFF":
    default:
      return "secondary";
  }
}

export function getWorkflowBadgeVariant(
  status: RegularizationStatus | OvertimeStatus
): "success" | "warning" | "destructive" | "secondary" {
  switch (status) {
    case "APPROVED":
      return "success";
    case "PENDING":
      return "warning";
    case "REJECTED":
      return "destructive";
    case "CANCELLED":
    default:
      return "secondary";
  }
}

export function formatShiftTypeLabel(type: ShiftType): string {
  return type.charAt(0) + type.slice(1).toLowerCase();
}

export function formatWeeklyOffDays(days: number[] | undefined): string {
  if (!days || days.length === 0) return "None";
  return days.map((d) => WEEKDAY_NAMES[d] ?? String(d)).join(", ");
}
