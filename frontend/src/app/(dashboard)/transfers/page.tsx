import { isFullAccessRole } from "@/types/auth";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { TransfersWorkspace } from "@/components/organization/TransfersWorkspace";
import { requirePageAuth } from "@/lib/server-session";

export const metadata: Metadata = {
  title: "Employee Transfers & Org History",
};

export const dynamic = "force-dynamic";

export default async function TransfersPage() {
  const user = await requirePageAuth();
  if (user.role === "EMPLOYEE") redirect("/profile");
  return <TransfersWorkspace isAdmin={isFullAccessRole(user.role)} />;
}
