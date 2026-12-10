import { isFullAccessRole } from "@/types/auth";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AdminLeaveDashboardWorkspace } from "@/components/leaves/AdminLeaveDashboardWorkspace";
import { requirePageAuth } from "@/lib/server-session";

export const metadata: Metadata = {
  title: "Leave Administration",
};

export const dynamic = "force-dynamic";

export default async function AdminLeavesPage() {
  const user = await requirePageAuth();
  if (!isFullAccessRole(user.role)) {
    redirect("/leaves");
  }
  return <AdminLeaveDashboardWorkspace />;
}
