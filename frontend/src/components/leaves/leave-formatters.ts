import type { LeaveApplicationStatus } from "@/types/hrms";

export function formatLeaveDays(value: string | number | null | undefined): string {
  const num = Number(value ?? 0);
  if (Number.isNaN(num)) return "0";
  return Number.isInteger(num) ? String(num) : num.toFixed(2).replace(/0$/, "");
}

export function getLeaveStatusVariant(
  status: LeaveApplicationStatus
): "success" | "warning" | "destructive" | "info" | "secondary" | "default" {
  switch (status) {
    case "APPROVED":
      return "success";
    case "PENDING":
      return "warning";
    case "REJECTED":
      return "destructive";
    case "DRAFT":
      return "info";
    case "WITHDRAWN":
    case "CANCELLED":
    default:
      return "secondary";
  }
}

export function formatTransactionLabel(type: string): string {
  return type
    .split("_")
    .map((p) => p.charAt(0) + p.slice(1).toLowerCase())
    .join(" ");
}
