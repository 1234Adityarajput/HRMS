import type { Metadata } from "next";
import { ApplyLeaveWorkspace } from "@/components/leaves/ApplyLeaveWorkspace";
import { requirePageAuth } from "@/lib/server-session";

export const metadata: Metadata = {
  title: "Apply for Leave",
};

export const dynamic = "force-dynamic";

export default async function ApplyLeavePage() {
  await requirePageAuth();
  return <ApplyLeaveWorkspace />;
}
