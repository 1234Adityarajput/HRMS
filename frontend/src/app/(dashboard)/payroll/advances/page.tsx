import { isFullAccessRole } from "@/types/auth";
import type { Metadata } from "next";
import { AdvancesLoansWorkspace } from "@/components/payroll/AdvancesLoansWorkspace";
import { requirePageAuth } from "@/lib/server-session";

export const metadata: Metadata = {
  title: "Salary Advances & Employee Loans",
};

export const dynamic = "force-dynamic";

export default async function AdvancesLoansPage() {
  const user = await requirePageAuth();
  return <AdvancesLoansWorkspace isAdmin={isFullAccessRole(user.role)} />;
}
