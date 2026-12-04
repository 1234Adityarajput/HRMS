import type { Metadata } from "next";
import { RegularizationsWorkspace } from "@/components/attendance/RegularizationsWorkspace";
import { requirePageAuth } from "@/lib/server-session";

export const metadata: Metadata = {
  title: "Attendance Regularizations",
};

export const dynamic = "force-dynamic";

export default async function RegularizationsPage() {
  const user = await requirePageAuth();
  return <RegularizationsWorkspace user={user} />;
}
