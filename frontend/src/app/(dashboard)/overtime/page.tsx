import type { Metadata } from "next";
import { OvertimeWorkspace } from "@/components/attendance/OvertimeWorkspace";
import { requirePageAuth } from "@/lib/server-session";

export const metadata: Metadata = {
  title: "Overtime",
};

export const dynamic = "force-dynamic";

export default async function OvertimePage() {
  const user = await requirePageAuth();
  return <OvertimeWorkspace user={user} />;
}
