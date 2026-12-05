import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AdminPayrollDashboardWorkspace } from "@/components/payroll/AdminPayrollDashboardWorkspace";
import { requirePageAuth } from "@/lib/server-session";

export const metadata: Metadata = {
  title: "Payroll Dashboard",
};

export const dynamic = "force-dynamic";

export default async function PayrollAdminPage() {
  const user = await requirePageAuth();
  if (user.role !== "ADMIN") redirect("/payroll");
  return <AdminPayrollDashboardWorkspace />;
}
