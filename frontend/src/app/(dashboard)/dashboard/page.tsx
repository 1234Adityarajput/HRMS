import type { Metadata } from "next";
import { RoleDashboardView } from "@/components/dashboard/RoleDashboardView";
import { requirePageAuth } from "@/lib/server-session";

export const metadata: Metadata = {
  title: "Dashboard",
};

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const user = await requirePageAuth();

  return <RoleDashboardView user={user} />;
}
