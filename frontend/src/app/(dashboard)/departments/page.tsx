import { isFullAccessRole } from "@/types/auth";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { DepartmentsWorkspace } from "@/components/organization/DepartmentsWorkspace";
import { requirePageAuth } from "@/lib/server-session";

export const metadata: Metadata = {
  title: "Departments",
};

export const dynamic = "force-dynamic";

export default async function DepartmentsPage() {
  const user = await requirePageAuth();
  if (!isFullAccessRole(user.role)) {
    redirect("/dashboard");
  }

  return <DepartmentsWorkspace />;
}
