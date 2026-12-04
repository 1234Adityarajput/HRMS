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
  if (user.role !== "ADMIN") {
    redirect("/leaves");
  }
  return <LeavePoliciesWorkspace />;
}
