import { isFullAccessRole } from "@/types/auth";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PayrollReportsWorkspace } from "@/components/payroll/PayrollReportsWorkspace";
import { requirePageAuth } from "@/lib/server-session";

export const metadata: Metadata = {
  title: "Payroll & Statutory Reports",
};

export const dynamic = "force-dynamic";

export default async function PayrollReportsPage() {
  const user = await requirePageAuth();
  if (!isFullAccessRole(user.role)) redirect("/payroll");
  return <PayrollReportsWorkspace />;
}
