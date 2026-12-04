import type { NextAuthConfig } from "next-auth";
import { getAuthSecretForConfig } from "@/lib/env";
import type { SystemRole, UserAccountStatus } from "@/types/auth";

export const SESSION_COOKIE_NAME =
  process.env.NODE_ENV === "production"
    ? "__Secure-hrms.session-token"
    : "hrms.session-token";

export const DEFAULT_SESSION_MAX_AGE_SECONDS = 8 * 60 * 60; // 8 hours
export const REMEMBER_ME_MAX_AGE_SECONDS = 30 * 24 * 60 * 60; // 30 days

export const authBaseConfig = {
  secret: getAuthSecretForConfig(),
  trustHost: true,
  session: {
    strategy: "jwt",
    maxAge: REMEMBER_ME_MAX_AGE_SECONDS,
    updateAge: 60 * 60,
  },
  cookies: {
    sessionToken: {
      name: SESSION_COOKIE_NAME,
      options: {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        secure: process.env.NODE_ENV === "production",
      },
    },
  },
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        const ttlSeconds = user.rememberMe
          ? REMEMBER_ME_MAX_AGE_SECONDS
          : DEFAULT_SESSION_MAX_AGE_SECONDS;
        token.sub = user.id;
        token.role = user.role;
        token.status = user.status;
        token.employeeId = user.employeeId ?? null;
        token.mustChangePassword = Boolean(user.mustChangePassword);
        token.rememberMe = Boolean(user.rememberMe);
        token.sessionExpiresAt = Date.now() + ttlSeconds * 1000;
      }

      if (
        typeof token.sessionExpiresAt === "number" &&
        Date.now() > token.sessionExpiresAt
      ) {
        return null;
      }

      return token;
    },
    async session({ session, token }) {
      if (
        !token?.sub ||
        (typeof token.sessionExpiresAt === "number" &&
          Date.now() > token.sessionExpiresAt)
      ) {
        return session;
      }

      if (session.user) {
        session.user.id = token.sub;
        session.user.role = (token.role as SystemRole) ?? "EMPLOYEE";
        session.user.status =
          (token.status as UserAccountStatus) ?? "INACTIVE";
        session.user.employeeId =
          typeof token.employeeId === "string" ? token.employeeId : null;
        session.user.mustChangePassword = Boolean(token.mustChangePassword);
      }
      return session;
    },
  },
  providers: [],
} satisfies NextAuthConfig;
