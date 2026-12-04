import type { Metadata } from "next";
import { LeaveCalendarWorkspace } from "@/components/leaves/LeaveCalendarWorkspace";
import { requirePageAuth } from "@/lib/server-session";

export const metadata: Metadata = {
  title: "Leave Calendar",
};

export const dynamic = "force-dynamic";

export default async function LeaveCalendarPage() {
  const user = await requirePageAuth();
  return <LeaveCalendarWorkspace user={user} />;
}
