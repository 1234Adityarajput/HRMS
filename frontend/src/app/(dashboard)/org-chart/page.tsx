import type { Metadata } from "next";
import { OrgChartWorkspace } from "@/components/organization/OrgChartWorkspace";
import { requirePageAuth } from "@/lib/server-session";

export const metadata: Metadata = {
  title: "Organization Chart",
};

export const dynamic = "force-dynamic";

export default async function OrgChartPage() {
  await requirePageAuth();
  return <OrgChartWorkspace />;
}
