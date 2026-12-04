import type { Metadata } from "next";
import { LeaveBalancesWorkspace } from "@/components/leaves/LeaveBalancesWorkspace";
import { requirePageAuth } from "@/lib/server-session";

export const metadata: Metadata = {
  title: "Leave Balances",
};

export const dynamic = "force-dynamic";

export default async function LeaveBalancesPage() {
  const user = await requirePageAuth();
  return <LeaveBalancesWorkspace user={user} />;
}
