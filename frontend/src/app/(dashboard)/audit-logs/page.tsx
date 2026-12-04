import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuditLogsWorkspace } from "@/components/audit/AuditLogsWorkspace";
import { requirePageAuth } from "@/lib/server-session";

export const metadata: Metadata = {
  title: "Audit Logs",
};

export const dynamic = "force-dynamic";

export default async function AuditLogsPage() {
  const user = await requirePageAuth();
  if (user.role !== "ADMIN") {
    redirect("/dashboard");
  }

  return <AuditLogsWorkspace />;
}
