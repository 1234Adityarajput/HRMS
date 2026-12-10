import { isFullAccessRole } from "@/types/auth";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SalaryStructuresWorkspace } from "@/components/payroll/SalaryStructuresWorkspace";
import { requirePageAuth } from "@/lib/server-session";

export const metadata: Metadata = {
  title: "Salary Structures & Components",
};

export const dynamic = "force-dynamic";

export default async function SalaryStructuresPage() {
  const user = await requirePageAuth();
  if (!isFullAccessRole(user.role)) redirect("/payroll");
  return <SalaryStructuresWorkspace />;
}
