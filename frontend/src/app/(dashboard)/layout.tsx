import * as React from "react";
import { AuthContextProvider } from "@/components/providers/AuthContextProvider";
import { AppLayout } from "@/layouts/AppLayout";
import { requirePageAuth } from "@/lib/server-session";

export const dynamic = "force-dynamic";

export default async function DashboardShellLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requirePageAuth();

  return (
    <AuthContextProvider initialUser={user}>
      <AppLayout user={user}>{children}</AppLayout>
    </AuthContextProvider>
  );
}
