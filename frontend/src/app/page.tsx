import { redirect } from "next/navigation";
import { getServerSessionUser } from "@/lib/server-session";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const user = await getServerSessionUser();
  if (user && user.status === "ACTIVE") {
    redirect("/dashboard");
  }
  redirect("/login");
}
