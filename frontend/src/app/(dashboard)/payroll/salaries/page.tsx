import { isFullAccessRole } from "@/types/auth";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { EmployeeSalariesWorkspace } from "@/components/payroll/EmployeeSalariesWorkspace";
import { requirePageAuth } from "@/lib/server-session";

export const metadata: Metadata = {
  title: "Employee Salaries & Revisions",
};

export const dynamic = "force-dynamic";

export default async function EmployeeSalariesPage() {
  const user = await requirePageAuth();
  if (!isFullAccessRole(user.role)) redirect("/payroll");
  return <EmployeeSalariesWorkspace />;
}
