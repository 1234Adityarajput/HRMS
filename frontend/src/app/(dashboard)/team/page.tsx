import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { MyTeamWorkspace } from "@/components/managers/MyTeamWorkspace";
import { requirePageAuth } from "@/lib/server-session";

export const metadata: Metadata = {
  title: "My Team",
};

export const dynamic = "force-dynamic";

export default async function MyTeamPage() {
  const user = await requirePageAuth();
  if (user.role === "EMPLOYEE") {
    redirect("/dashboard");
  }

  return <MyTeamWorkspace />;
}
