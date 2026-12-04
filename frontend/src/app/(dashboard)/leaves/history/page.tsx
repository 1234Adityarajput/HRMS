import type { Metadata } from "next";
import { LeaveHistoryWorkspace } from "@/components/leaves/LeaveHistoryWorkspace";
import { requirePageAuth } from "@/lib/server-session";

export const metadata: Metadata = {
  title: "Leave History",
};

export const dynamic = "force-dynamic";

export default async function LeaveHistoryPage() {
  await requirePageAuth();
  return <LeaveHistoryWorkspace />;
}
