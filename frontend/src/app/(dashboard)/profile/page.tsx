import type { Metadata } from "next";
import { MyProfileWorkspace } from "@/components/employees/MyProfileWorkspace";
import { requirePageAuth } from "@/lib/server-session";

export const metadata: Metadata = {
  title: "My Profile",
};

export const dynamic = "force-dynamic";

export default async function MyProfilePage() {
  await requirePageAuth();
  return <MyProfileWorkspace />;
}
