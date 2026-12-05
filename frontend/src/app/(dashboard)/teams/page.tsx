import type { Metadata } from "next";
import { TeamsWorkspace } from "@/components/organization/TeamsWorkspace";
import { requirePageAuth } from "@/lib/server-session";

export const metadata: Metadata = {
  title: "Teams",
};

export const dynamic = "force-dynamic";

export default async function TeamsPage() {
  const user = await requirePageAuth();
  return <TeamsWorkspace role={user.role} />;
}
