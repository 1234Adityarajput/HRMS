import { isFullAccessRole } from "@/types/auth";
import type { Metadata } from "next";
import { BranchesWorkspace } from "@/components/organization/BranchesWorkspace";
import { requirePageAuth } from "@/lib/server-session";

export const metadata: Metadata = {
  title: "Branches & Locations",
};

export const dynamic = "force-dynamic";

export default async function BranchesPage() {
  const user = await requirePageAuth();
  return <BranchesWorkspace isAdmin={isFullAccessRole(user.role)} />;
}
