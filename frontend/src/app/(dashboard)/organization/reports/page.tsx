import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { OrgReportsWorkspace } from "@/components/organization/OrgReportsWorkspace";
import { requirePageAuth } from "@/lib/server-session";

export const metadata: Metadata = {
  title: "Organization Reports",
};

export const dynamic = "force-dynamic";

export default async function OrgReportsPage() {
  const user = await requirePageAuth();
  if (user.role === "EMPLOYEE") redirect("/org-chart");
  return <OrgReportsWorkspace />;
}
