import { isFullAccessRole } from "@/types/auth";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { BonusesIncentivesWorkspace } from "@/components/payroll/BonusesIncentivesWorkspace";
import { requirePageAuth } from "@/lib/server-session";

export const metadata: Metadata = {
  title: "Bonuses & Incentives",
};

export const dynamic = "force-dynamic";

export default async function BonusesIncentivesPage() {
  const user = await requirePageAuth();
  if (user.role === "EMPLOYEE") redirect("/payroll");
  return <BonusesIncentivesWorkspace isAdmin={isFullAccessRole(user.role)} />;
}
