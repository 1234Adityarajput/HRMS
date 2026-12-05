export function formatInr(value: number | string | null | undefined): string {
  const num = Number(value ?? 0);
  if (Number.isNaN(num)) return "₹0.00";
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(num);
}

export function formatMonthKey(monthKey: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(monthKey);
  if (!match) return monthKey;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, 1);
  return date.toLocaleDateString("en-IN", { month: "short", year: "numeric" });
}

export function getCurrentMonthKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

export function getCurrentFinancialYear(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth() + 1;
  const startYear = month >= 4 ? year : year - 1;
  const endShort = String((startYear + 1) % 100).padStart(2, "0");
  return `${startYear}-${endShort}`;
}

export function getPayrollBadgeVariant(
  status: string
): "success" | "warning" | "destructive" | "info" | "secondary" {
  switch (status) {
    case "FINALIZED":
    case "PAID":
    case "APPROVED":
      return "success";
    case "PENDING_APPROVAL":
    case "PROCESSING":
    case "CALCULATED":
    case "PENDING":
      return "warning";
    case "REJECTED":
    case "FAILED":
      return "destructive";
    case "DISBURSED":
    case "ACTIVE":
      return "info";
    default:
      return "secondary";
  }
}

export function getStatusBadgeLabel(status: string): string {
  return status.replace(/_/g, " ");
}
