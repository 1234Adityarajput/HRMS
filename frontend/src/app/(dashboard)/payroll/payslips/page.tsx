import type { Metadata } from "next";
import { PayslipsWorkspace } from "@/components/payroll/PayslipsWorkspace";
import { requirePageAuth } from "@/lib/server-session";

export const metadata: Metadata = {
  title: "Payslips",
};

export const dynamic = "force-dynamic";

export default async function PayslipsPage() {
  await requirePageAuth();
  return <PayslipsWorkspace />;
}
