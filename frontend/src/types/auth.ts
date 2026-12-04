export const SYSTEM_ROLES = ["ADMIN", "MANAGER", "EMPLOYEE"] as const;

export type SystemRole = (typeof SYSTEM_ROLES)[number];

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
