"use client";

import * as React from "react";
import type { AuthenticatedUser } from "@/types/auth";

interface AuthContextValue {
  user: AuthenticatedUser | null;
  setUser: (user: AuthenticatedUser | null) => void;
}

const AuthContext = React.createContext<AuthContextValue | undefined>(
  undefined
);

export function AuthContextProvider({
  children,
  initialUser = null,
}: {
  children: React.ReactNode;
  initialUser?: AuthenticatedUser | null;
}) {
  const [user, setUser] = React.useState<AuthenticatedUser | null>(initialUser);

  return (
    <AuthContext.Provider value={{ user, setUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useCurrentUser(): AuthContextValue {
  const ctx = React.useContext(AuthContext);
  if (!ctx) {
    throw new Error("useCurrentUser must be used inside AuthContextProvider");
  }
  return ctx;
}
