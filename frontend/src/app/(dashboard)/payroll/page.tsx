import type { Metadata } from "next";
import { EmployeePayrollDashboardWorkspace } from "@/components/payroll/EmployeePayrollDashboardWorkspace";
import { requirePageAuth } from "@/lib/server-session";

export const metadata: Metadata = {
  title: "My Compensation & Payslips",
};

export const dynamic = "force-dynamic";

export default async function PayrollPage() {
  await requirePageAuth();
  return <EmployeePayrollDashboardWorkspace />;
}
