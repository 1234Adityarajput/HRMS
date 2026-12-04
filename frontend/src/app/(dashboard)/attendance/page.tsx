import type { Metadata } from "next";
import { EmployeeAttendanceWorkspace } from "@/components/attendance/EmployeeAttendanceWorkspace";
import { requirePageAuth } from "@/lib/server-session";

export const metadata: Metadata = {
  title: "My Attendance",
};

export const dynamic = "force-dynamic";

export default async function AttendancePage() {
  const user = await requirePageAuth();
  return <EmployeeAttendanceWorkspace user={user} />;
}
