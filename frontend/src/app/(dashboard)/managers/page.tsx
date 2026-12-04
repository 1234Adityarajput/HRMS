import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ManagersWorkspace } from "@/components/managers/ManagersWorkspace";
import { requirePageAuth } from "@/lib/server-session";

export const metadata: Metadata = {
  title: "Reporting Hierarchy",
};

export const dynamic = "force-dynamic";

export default async function ManagersPage() {
  const user = await requirePageAuth();
  if (user.role !== "ADMIN") {
    redirect("/dashboard");
  }

  return <ManagersWorkspace />;
}
