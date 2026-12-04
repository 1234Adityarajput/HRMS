import type { Metadata } from "next";
import { InitialAdminSetupForm } from "@/components/auth/InitialAdminSetupForm";
import { getSetupStatus } from "@/services/setup.service";

export const metadata: Metadata = {
  title: "Initial Setup",
};

export const dynamic = "force-dynamic";

export default async function SetupPage() {
  const status = await getSetupStatus();

  return (
    <InitialAdminSetupForm
      databaseConnected={status.databaseConnected}
      setupTokenConfigured={status.setupTokenConfigured}
      hasAdminAccount={status.hasAdminAccount}
    />
  );
}
