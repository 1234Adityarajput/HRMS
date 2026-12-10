import { isFullAccessRole } from "@/types/auth";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PayrollProcessingWorkspace } from "@/components/payroll/PayrollProcessingWorkspace";
import { requirePageAuth } from "@/lib/server-session";

export const metadata: Metadata = {
  title: "Process Payroll",
};

export const dynamic = "force-dynamic";

export default async function ProcessPayrollPage() {
  const user = await requirePageAuth();
  if (!isFullAccessRole(user.role)) redirect("/payroll");
  return <PayrollProcessingWorkspace />;
}
