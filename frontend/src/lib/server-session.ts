import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getSessionFromBackend } from "@/services/auth.service";
import type { AuthenticatedUser } from "@/types/auth";

export async function getServerSessionUser(): Promise<AuthenticatedUser | null> {
  const cookieStore = await cookies();
  const cookieHeader = cookieStore.toString();
  return getSessionFromBackend(cookieHeader);
}

export async function requirePageAuth(): Promise<AuthenticatedUser> {
  const user = await getServerSessionUser();
  if (!user || user.status !== "ACTIVE") {
    redirect("/login");
  }
  return user;
}
