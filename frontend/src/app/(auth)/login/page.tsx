import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/auth/LoginForm";
import { getServerSessionUser } from "@/lib/server-session";

export const metadata: Metadata = {
  title: "Sign In",
};

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const user = await getServerSessionUser();
  if (user && user.status === "ACTIVE") {
    redirect("/dashboard");
  }

  return <LoginForm />;
}
