import "next-auth";
import "next-auth/jwt";
import type { SystemRole, UserAccountStatus } from "@/types/auth";

declare module "next-auth" {
  interface User {
    role: SystemRole;
    status: UserAccountStatus;
    employeeId?: string | null;
    mustChangePassword?: boolean;
    rememberMe?: boolean;
  }

  interface Session {
    user: {
      id: string;
      email: string;
      name: string;
      role: SystemRole;
      status: UserAccountStatus;
      employeeId?: string | null;
      mustChangePassword?: boolean;
    };
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    role?: SystemRole;
    status?: UserAccountStatus;
    employeeId?: string | null;
    mustChangePassword?: boolean;
    rememberMe?: boolean;
    sessionExpiresAt?: number;
  }
}
