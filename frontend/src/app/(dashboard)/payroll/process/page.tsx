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
  if (user.role !== "ADMIN") redirect("/payroll");
  return <PayrollProcessingWorkspace />;
}
