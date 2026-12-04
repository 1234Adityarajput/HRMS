import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AttendanceReportsWorkspace } from "@/components/attendance/AttendanceReportsWorkspace";
import { requirePageAuth } from "@/lib/server-session";

export const metadata: Metadata = {
  title: "Attendance Reports",
};

export const dynamic = "force-dynamic";

export default async function ReportsPage() {
  const user = await requirePageAuth();
  if (user.role === "EMPLOYEE") {
    redirect("/dashboard");
  }
  return <AttendanceReportsWorkspace user={user} />;
}
