import { isFullAccessRole } from "@/types/auth";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PayrollHistoryWorkspace } from "@/components/payroll/PayrollHistoryWorkspace";
import { requirePageAuth } from "@/lib/server-session";

export const metadata: Metadata = {
  title: "Payroll History & Audit Trail",
};

export const dynamic = "force-dynamic";

export default async function PayrollHistoryPage() {
  const user = await requirePageAuth();
  if (!isFullAccessRole(user.role)) redirect("/payroll");
  return <PayrollHistoryWorkspace />;
}
