import { isFullAccessRole } from "@/types/auth";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PayrollPaymentsWorkspace } from "@/components/payroll/PayrollPaymentsWorkspace";
import { requirePageAuth } from "@/lib/server-session";

export const metadata: Metadata = {
  title: "Bank Payments & Disbursements",
};

export const dynamic = "force-dynamic";

export default async function PayrollPaymentsPage() {
  const user = await requirePageAuth();
  if (!isFullAccessRole(user.role)) redirect("/payroll");
  return <PayrollPaymentsWorkspace />;
}
