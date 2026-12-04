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
  if (user.role !== "ADMIN") {
    redirect("/leaves");
  }
  return <AdminLeaveDashboardWorkspace />;
}
