import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { DesignationsWorkspace } from "@/components/organization/DesignationsWorkspace";
import { requirePageAuth } from "@/lib/server-session";

export const metadata: Metadata = {
  title: "Designations",
};

export const dynamic = "force-dynamic";

export default async function DesignationsPage() {
  const user = await requirePageAuth();
  if (user.role !== "ADMIN") {
    redirect("/dashboard");
  }

  return <DesignationsWorkspace />;
}
