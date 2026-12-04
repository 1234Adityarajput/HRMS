import type { Metadata } from "next";
import { EmployeeProfileView } from "@/components/employees/EmployeeProfileView";
import { requirePageAuth } from "@/lib/server-session";

export const metadata: Metadata = {
  title: "Employee Profile",
};

export const dynamic = "force-dynamic";

export default async function EmployeeDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requirePageAuth();
  const { id } = await params;

  return <EmployeeProfileView employeeId={id} user={user} />;
}
