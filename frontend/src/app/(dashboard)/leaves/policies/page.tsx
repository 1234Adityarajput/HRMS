import { isFullAccessRole } from "@/types/auth";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LeavePoliciesWorkspace } from "@/components/leaves/LeavePoliciesWorkspace";
import { requirePageAuth } from "@/lib/server-session";

export const metadata: Metadata = {
  title: "Leave Policies",
};

export const dynamic = "force-dynamic";

export default async function LeavePoliciesPage() {
  const user = await requirePageAuth();
  if (!isFullAccessRole(user.role)) {
    redirect("/leaves");
  }
  return <LeavePoliciesWorkspace />;
}
