import { isFullAccessRole } from "@/types/auth";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { StatutoryConfigWorkspace } from "@/components/payroll/StatutoryConfigWorkspace";
import { requirePageAuth } from "@/lib/server-session";

export const metadata: Metadata = {
  title: "Statutory Compliance",
};

export const dynamic = "force-dynamic";

export default async function StatutoryCompliancePage() {
  const user = await requirePageAuth();
  if (!isFullAccessRole(user.role)) redirect("/payroll");
  return <StatutoryConfigWorkspace />;
}
