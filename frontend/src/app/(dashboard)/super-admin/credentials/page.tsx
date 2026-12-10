import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { UserCredentialsWorkspace } from "@/components/super-admin/UserCredentialsWorkspace";
import { requirePageAuth } from "@/lib/server-session";

export const metadata: Metadata = {
  title: "User Credentials | Super Admin",
};

export const dynamic = "force-dynamic";

export default async function SuperAdminCredentialsPage() {
  const user = await requirePageAuth();
  if (user.role !== "SUPER_ADMIN") {
    redirect("/dashboard");
  }

  return <UserCredentialsWorkspace />;
}
