import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { EmployeesWorkspace } from "@/components/employees/EmployeesWorkspace";
import { requirePageAuth } from "@/lib/server-session";

export const metadata: Metadata = {
  title: "Employees",
};

export const dynamic = "force-dynamic";

export default async function EmployeesPage() {
  const user = await requirePageAuth();
  if (user.role === "EMPLOYEE") {
    redirect("/dashboard");
  }

  return <EmployeesWorkspace user={user} />;
}
