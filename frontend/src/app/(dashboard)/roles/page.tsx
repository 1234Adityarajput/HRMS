import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { RolesWorkspace } from "@/components/roles/RolesWorkspace";
import { requirePageAuth } from "@/lib/server-session";

export const metadata: Metadata = {
  title: "Roles & Permissions",
};

export const dynamic = "force-dynamic";

export default async function RolesPage() {
  const user = await requirePageAuth();
  if (user.role !== "ADMIN") {
    redirect("/dashboard");
  }

  return <RolesWorkspace />;
}
