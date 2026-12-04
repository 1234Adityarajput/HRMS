import type { Metadata } from "next";
import { EmployeeLeaveDashboardWorkspace } from "@/components/leaves/EmployeeLeaveDashboardWorkspace";
import { requirePageAuth } from "@/lib/server-session";

export const metadata: Metadata = {
  title: "My Leaves",
};

export const dynamic = "force-dynamic";

export default async function LeavesPage() {
  await requirePageAuth();
  return <EmployeeLeaveDashboardWorkspace />;
}
