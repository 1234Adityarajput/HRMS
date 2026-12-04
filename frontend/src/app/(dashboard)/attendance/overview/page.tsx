import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AttendanceOverviewWorkspace } from "@/components/attendance/AttendanceOverviewWorkspace";
import { requirePageAuth } from "@/lib/server-session";

export const metadata: Metadata = {
  title: "Attendance Overview",
};

export const dynamic = "force-dynamic";

export default async function AttendanceOverviewPage() {
  const user = await requirePageAuth();
  if (user.role === "EMPLOYEE") {
    redirect("/attendance");
  }
  return <AttendanceOverviewWorkspace user={user} />;
}
