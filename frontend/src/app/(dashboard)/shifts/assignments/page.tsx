import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ShiftAssignmentsWorkspace } from "@/components/shifts/ShiftAssignmentsWorkspace";
import { requirePageAuth } from "@/lib/server-session";

export const metadata: Metadata = {
  title: "Shift Assignments",
};

export const dynamic = "force-dynamic";

export default async function ShiftAssignmentsPage() {
  const user = await requirePageAuth();
  if (user.role === "EMPLOYEE") {
    redirect("/attendance");
  }
  return <ShiftAssignmentsWorkspace user={user} />;
}
