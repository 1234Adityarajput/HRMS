import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ShiftsWorkspace } from "@/components/shifts/ShiftsWorkspace";
import { requirePageAuth } from "@/lib/server-session";

export const metadata: Metadata = {
  title: "Shift Management",
};

export const dynamic = "force-dynamic";

export default async function ShiftsPage() {
  const user = await requirePageAuth();
  if (user.role !== "ADMIN") {
    redirect("/attendance");
  }
  return <ShiftsWorkspace />;
}
