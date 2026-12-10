export const SYSTEM_ROLES = [
  "SUPER_ADMIN",
  "ADMIN",
  "HR",
  "MANAGER",
  "EMPLOYEE",
] as const;

export type SystemRole = (typeof SYSTEM_ROLES)[number];

export function isFullAccessRole(role?: string | null): boolean {
  return role === "SUPER_ADMIN" || role === "ADMIN" || role === "HR";
}

export type UserAccountStatus =
  | "ACTIVE"
  | "INACTIVE"
  | "SUSPENDED"
  | "PENDING_VERIFICATION";

export interface AuthenticatedUser {
  id: string;
  email: string;
  name: string;
  role: SystemRole;
  status: UserAccountStatus;
  employeeId?: string | null;
  mustChangePassword?: boolean;
}
