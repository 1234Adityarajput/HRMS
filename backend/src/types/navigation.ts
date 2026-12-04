import type { SystemRole } from "@/types/auth";

export type NavItemStatus = "active" | "planned";

export interface NavItemConfig {
  id: string;
  label: string;
  href: string;
  icon: string;
  status: NavItemStatus;
  group: string;
  description?: string;
  badge?: string;
}

export interface NavGroupConfig {
  label: string;
  items: NavItemConfig[];
}

export type RoleNavigationMap = Record<SystemRole, NavGroupConfig[]>;
