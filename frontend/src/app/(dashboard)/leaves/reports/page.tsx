import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LeaveReportsWorkspace } from "@/components/leaves/LeaveReportsWorkspace";
import { requirePageAuth } from "@/lib/server-session";

export const metadata: Metadata = {
  title: "Leave Reports",
};

export const dynamic = "force-dynamic";

export default async function LeaveReportsPage() {
  const user = await requirePageAuth();
  if (user.role === "EMPLOYEE") {
    redirect("/leaves");
  }
  return <LeaveReportsWorkspace user={user} />;
}
