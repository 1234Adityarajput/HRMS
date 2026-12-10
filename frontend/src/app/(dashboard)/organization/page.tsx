import { isFullAccessRole } from "@/types/auth";
import type { Metadata } from "next";
import { OrganizationOverviewWorkspace } from "@/components/organization/OrganizationOverviewWorkspace";
import { requirePageAuth } from "@/lib/server-session";

export const metadata: Metadata = {
  title: "Organization Overview",
};

export const dynamic = "force-dynamic";

export default async function OrganizationPage() {
  const user = await requirePageAuth();
  return <OrganizationOverviewWorkspace isAdmin={isFullAccessRole(user.role)} />;
}
