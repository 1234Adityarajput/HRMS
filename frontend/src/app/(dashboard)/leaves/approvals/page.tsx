import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LeaveApprovalsWorkspace } from "@/components/leaves/LeaveApprovalsWorkspace";
import { requirePageAuth } from "@/lib/server-session";

export const metadata: Metadata = {
  title: "Leave Approvals",
};

export const dynamic = "force-dynamic";

export default async function LeaveApprovalsPage() {
  const user = await requirePageAuth();
  if (user.role === "EMPLOYEE") {
    redirect("/leaves");
  }
  return <LeaveApprovalsWorkspace user={user} />;
}
