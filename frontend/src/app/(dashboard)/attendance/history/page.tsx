import type { Metadata } from "next";
import { AttendanceHistoryWorkspace } from "@/components/attendance/AttendanceHistoryWorkspace";
import { requirePageAuth } from "@/lib/server-session";

export const metadata: Metadata = {
  title: "Attendance History",
};

export const dynamic = "force-dynamic";

export default async function AttendanceHistoryPage() {
  const user = await requirePageAuth();
  return <AttendanceHistoryWorkspace user={user} />;
}
