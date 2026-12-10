import { apiRequest } from "@/services/http-client";
import type { AuthenticatedUser } from "@/types/auth";

export interface SessionMeResponse {
  authenticated: boolean;
  user: AuthenticatedUser | null;
}

export async function signInWithCredentials(params: {
  email: string;
  password: string;
  rememberMe?: boolean;
}): Promise<{ ok: boolean; error?: string; user?: AuthenticatedUser }> {
  try {
    const res = await apiRequest<{ user: AuthenticatedUser }>(
      "/api/auth/login",
      {
        method: "POST",
        body: {
          email: params.email.toLowerCase(),
          password: params.password,
          rememberMe: Boolean(params.rememberMe),
        },
      }
    );

    if (!res.success) {
      return { ok: false, error: res.error.message };
    }

    return { ok: true, user: res.data.user };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error ? err.message : "Authentication request failed",
    };
  }
}

export async function signOutSession(): Promise<void> {
  try {
    await apiRequest<{ loggedOut: boolean }>("/api/auth/logout", {
      method: "POST",
    });
  } catch {
    // Proceed with client redirect even if backend logout request fails
  }
}

export async function getSessionFromBackend(
  cookieHeader?: string
): Promise<AuthenticatedUser | null> {
  try {
    const res = await apiRequest<SessionMeResponse>("/api/auth/me", {
      method: "GET",
      cookieHeader,
    });
    if (!res.success || !res.data.authenticated || !res.data.user) {
      return null;
    }
    return res.data.user;
  } catch {
    return null;
  }
}

export async function requestPasswordReset(email: string) {
  return apiRequest<{ accepted: boolean }>("/api/auth/forgot-password", {
    method: "POST",
    body: { email },
  });
}

export async function completePasswordReset(params: {
  token: string;
  newPassword: string;
}) {
  return apiRequest<{ reset: boolean }>("/api/auth/reset-password", {
    method: "POST",
    body: params,
  });
}

export async function changePasswordWithOldPassword(params: {
  email: string;
  oldPassword: string;
  newPassword: string;
  confirmPassword: string;
}) {
  return apiRequest<{ changed: boolean }>("/api/auth/change-password", {
    method: "POST",
    body: params,
  });
}
