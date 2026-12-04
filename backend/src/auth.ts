import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { authBaseConfig } from "@/lib/auth/auth.base";
import { recordAuditLog } from "@/modules/audit/services/audit.service";
import { authenticateCredentials } from "@/modules/auth/services/auth.service";
import type { SystemRole } from "@/types/auth";

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authBaseConfig,
  providers: [
    Credentials({
      id: "credentials",
      name: "Enterprise Credentials",
      credentials: {
        email: { label: "Work Email", type: "email" },
        password: { label: "Password", type: "password" },
        rememberMe: { label: "Remember Me", type: "text" },
      },
      async authorize(credentials, request) {
        const ipAddress =
          request?.headers?.get("x-forwarded-for")?.split(",")[0]?.trim() ??
          request?.headers?.get("x-real-ip") ??
          null;
        const userAgent = request?.headers?.get("user-agent") ?? null;

        return authenticateCredentials(
          credentials?.email,
          credentials?.password,
          { ipAddress, userAgent },
          credentials?.rememberMe
        );
      },
    }),
  ],
  events: {
    async signOut(message) {
      if ("token" in message && message.token?.sub) {
        await recordAuditLog({
          actorUserId: message.token.sub,
          actorEmail: message.token.email ?? null,
          actorRole: (message.token.role as SystemRole | undefined) ?? null,
          action: "LOGOUT",
          entityType: "User",
          entityId: message.token.sub,
          summary: `User ${message.token.email ?? message.token.sub} signed out`,
        });
      }
    },
  },
});
