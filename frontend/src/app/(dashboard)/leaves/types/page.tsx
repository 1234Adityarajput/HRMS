import { isFullAccessRole } from "@/types/auth";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LeaveTypesWorkspace } from "@/components/leaves/LeaveTypesWorkspace";
import { requirePageAuth } from "@/lib/server-session";

export const metadata: Metadata = {
  title: "Leave Types",
};

export const dynamic = "force-dynamic";

export default async function LeaveTypesPage() {
  const user = await requirePageAuth();
  if (!isFullAccessRole(user.role)) {
    redirect("/leaves");
  }
  return <LeaveTypesWorkspace />;
}
