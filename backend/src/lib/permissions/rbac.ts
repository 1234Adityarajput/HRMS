import { ForbiddenError } from "@/utils/errors";
import type { SystemRole } from "@/types/auth";

export const PERMISSIONS = {
  DASHBOARD_VIEW: "dashboard:view",
  COMPANY_READ: "company:read",
  COMPANY_MANAGE: "company:manage",
  BRANCH_READ: "branch:read",
  BRANCH_MANAGE: "branch:manage",
  DEPARTMENT_READ: "department:read",
  DEPARTMENT_MANAGE: "department:manage",
  DESIGNATION_READ: "designation:read",
  DESIGNATION_MANAGE: "designation:manage",
  EMPLOYEE_READ_ALL: "employee:read_all",
  EMPLOYEE_READ_TEAM: "employee:read_team",
  EMPLOYEE_READ_SELF: "employee:read_self",
  EMPLOYEE_MANAGE: "employee:manage",
  USER_MANAGE: "user:manage",
  ROLE_MANAGE: "role:manage",
  AUDIT_READ: "audit:read",
  SETTINGS_MANAGE: "settings:manage",
  ATTENDANCE_SELF: "attendance:self",
  ATTENDANCE_READ_TEAM: "attendance:read_team",
  ATTENDANCE_READ_ALL: "attendance:read_all",
  ATTENDANCE_MANAGE: "attendance:manage",
  SHIFT_READ: "shift:read",
  SHIFT_MANAGE: "shift:manage",
  REGULARIZATION_SELF: "regularization:self",
  REGULARIZATION_APPROVE: "regularization:approve",
  OVERTIME_SELF: "overtime:self",
  OVERTIME_APPROVE: "overtime:approve",
  REPORTS_ATTENDANCE: "reports:attendance",
  LEAVE_SELF: "leave:self",
  LEAVE_READ_TEAM: "leave:read_team",
  LEAVE_READ_ALL: "leave:read_all",
  LEAVE_APPROVE: "leave:approve",
  LEAVE_MANAGE: "leave:manage",
  LEAVE_POLICY_MANAGE: "leave:policy_manage",
  LEAVE_BALANCE_ADJUST: "leave:balance_adjust",
  REPORTS_LEAVE: "reports:leave",
} as const;

export type PermissionCode = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

export const PERMISSION_DEFINITIONS: Array<{
  code: PermissionCode;
  module: string;
  action: string;
  description: string;
}> = [
  {
    code: PERMISSIONS.DASHBOARD_VIEW,
    module: "dashboard",
    action: "view",
    description: "View workspace dashboard overview",
  },
  {
    code: PERMISSIONS.COMPANY_READ,
    module: "company",
    action: "read",
    description: "Read company profile metadata",
  },
  {
    code: PERMISSIONS.COMPANY_MANAGE,
    module: "company",
    action: "manage",
    description: "Manage company profile and configuration",
  },
  {
    code: PERMISSIONS.BRANCH_READ,
    module: "branch",
    action: "read",
    description: "Read branch directory",
  },
  {
    code: PERMISSIONS.BRANCH_MANAGE,
    module: "branch",
    action: "manage",
    description: "Create, update, and deactivate branches",
  },
  {
    code: PERMISSIONS.DEPARTMENT_READ,
    module: "department",
    action: "read",
    description: "Read department hierarchy",
  },
  {
    code: PERMISSIONS.DEPARTMENT_MANAGE,
    module: "department",
    action: "manage",
    description: "Create, update, and archive departments",
  },
  {
    code: PERMISSIONS.DESIGNATION_READ,
    module: "designation",
    action: "read",
    description: "Read job designations and levels",
  },
  {
    code: PERMISSIONS.DESIGNATION_MANAGE,
    module: "designation",
    action: "manage",
    description: "Manage job designations and levels",
  },
  {
    code: PERMISSIONS.EMPLOYEE_READ_ALL,
    module: "employee",
    action: "read_all",
    description: "View all company employees",
  },
  {
    code: PERMISSIONS.EMPLOYEE_READ_TEAM,
    module: "employee",
    action: "read_team",
    description: "View direct and dotted-line subordinates",
  },
  {
    code: PERMISSIONS.EMPLOYEE_READ_SELF,
    module: "employee",
    action: "read_self",
    description: "View own employee profile",
  },
  {
    code: PERMISSIONS.EMPLOYEE_MANAGE,
    module: "employee",
    action: "manage",
    description: "Create and manage employee records",
  },
  {
    code: PERMISSIONS.USER_MANAGE,
    module: "user",
    action: "manage",
    description: "Manage user accounts and statuses",
  },
  {
    code: PERMISSIONS.ROLE_MANAGE,
    module: "role",
    action: "manage",
    description: "Manage roles and permission assignments",
  },
  {
    code: PERMISSIONS.AUDIT_READ,
    module: "audit",
    action: "read",
    description: "View security and compliance audit logs",
  },
  {
    code: PERMISSIONS.SETTINGS_MANAGE,
    module: "settings",
    action: "manage",
    description: "Manage system-wide HRMS settings",
  },
  {
    code: PERMISSIONS.ATTENDANCE_SELF,
    module: "attendance",
    action: "self",
    description: "Record own check-in, check-out, breaks, and view own history",
  },
  {
    code: PERMISSIONS.ATTENDANCE_READ_TEAM,
    module: "attendance",
    action: "read_team",
    description: "View assigned team attendance and schedules",
  },
  {
    code: PERMISSIONS.ATTENDANCE_READ_ALL,
    module: "attendance",
    action: "read_all",
    description: "View company-wide attendance records",
  },
  {
    code: PERMISSIONS.ATTENDANCE_MANAGE,
    module: "attendance",
    action: "manage",
    description: "Create manual attendance and perform admin corrections",
  },
  {
    code: PERMISSIONS.SHIFT_READ,
    module: "shift",
    action: "read",
    description: "View shift definitions and own shift schedule",
  },
  {
    code: PERMISSIONS.SHIFT_MANAGE,
    module: "shift",
    action: "manage",
    description: "Create, update, deactivate shifts and assign shift schedules",
  },
  {
    code: PERMISSIONS.REGULARIZATION_SELF,
    module: "regularization",
    action: "self",
    description: "Submit and view own attendance regularization requests",
  },
  {
    code: PERMISSIONS.REGULARIZATION_APPROVE,
    module: "regularization",
    action: "approve",
    description: "Review and approve/reject attendance regularization requests",
  },
  {
    code: PERMISSIONS.OVERTIME_SELF,
    module: "overtime",
    action: "self",
    description: "Submit and view own overtime requests",
  },
  {
    code: PERMISSIONS.OVERTIME_APPROVE,
    module: "overtime",
    action: "approve",
    description: "Review and approve/reject overtime requests",
  },
  {
    code: PERMISSIONS.REPORTS_ATTENDANCE,
    module: "reports",
    action: "attendance",
    description: "View and export attendance & overtime reports",
  },
  {
    code: PERMISSIONS.LEAVE_SELF,
    module: "leave",
    action: "self",
    description: "Apply for leave, view own balance, history, and withdraw/cancel requests",
  },
  {
    code: PERMISSIONS.LEAVE_READ_TEAM,
    module: "leave",
    action: "read_team",
    description: "View assigned team leave applications, balances, and calendar",
  },
  {
    code: PERMISSIONS.LEAVE_READ_ALL,
    module: "leave",
    action: "read_all",
    description: "View company-wide leave applications, balances, and calendars",
  },
  {
    code: PERMISSIONS.LEAVE_APPROVE,
    module: "leave",
    action: "approve",
    description: "Approve or reject leave and cancellation requests",
  },
  {
    code: PERMISSIONS.LEAVE_MANAGE,
    module: "leave",
    action: "manage",
    description: "Override leave decisions and manage company leave operations",
  },
  {
    code: PERMISSIONS.LEAVE_POLICY_MANAGE,
    module: "leave",
    action: "policy_manage",
    description: "Create, update, and assign leave types and leave policies",
  },
  {
    code: PERMISSIONS.LEAVE_BALANCE_ADJUST,
    module: "leave",
    action: "balance_adjust",
    description: "Perform authorized manual leave balance adjustments",
  },
  {
    code: PERMISSIONS.REPORTS_LEAVE,
    module: "reports",
    action: "leave",
    description: "View and export leave management reports",
  },
];

export const ROLE_PERMISSIONS: Record<SystemRole, readonly PermissionCode[]> = {
  ADMIN: Object.values(PERMISSIONS),
  MANAGER: [
    PERMISSIONS.DASHBOARD_VIEW,
    PERMISSIONS.COMPANY_READ,
    PERMISSIONS.BRANCH_READ,
    PERMISSIONS.DEPARTMENT_READ,
    PERMISSIONS.DESIGNATION_READ,
    PERMISSIONS.EMPLOYEE_READ_TEAM,
    PERMISSIONS.EMPLOYEE_READ_SELF,
    PERMISSIONS.ATTENDANCE_SELF,
    PERMISSIONS.ATTENDANCE_READ_TEAM,
    PERMISSIONS.SHIFT_READ,
    PERMISSIONS.REGULARIZATION_SELF,
    PERMISSIONS.REGULARIZATION_APPROVE,
    PERMISSIONS.OVERTIME_SELF,
    PERMISSIONS.OVERTIME_APPROVE,
    PERMISSIONS.REPORTS_ATTENDANCE,
    PERMISSIONS.LEAVE_SELF,
    PERMISSIONS.LEAVE_READ_TEAM,
    PERMISSIONS.LEAVE_APPROVE,
    PERMISSIONS.REPORTS_LEAVE,
  ],
  EMPLOYEE: [
    PERMISSIONS.DASHBOARD_VIEW,
    PERMISSIONS.COMPANY_READ,
    PERMISSIONS.DEPARTMENT_READ,
    PERMISSIONS.EMPLOYEE_READ_SELF,
    PERMISSIONS.ATTENDANCE_SELF,
    PERMISSIONS.SHIFT_READ,
    PERMISSIONS.REGULARIZATION_SELF,
    PERMISSIONS.OVERTIME_SELF,
    PERMISSIONS.LEAVE_SELF,
  ],
};

export function hasPermission(
  role: SystemRole,
  permission: PermissionCode
): boolean {
  return ROLE_PERMISSIONS[role].includes(permission);
}

export function hasAnyRole(
  role: SystemRole,
  allowedRoles: readonly SystemRole[]
): boolean {
  return allowedRoles.includes(role);
}

export function assertRole(
  role: SystemRole,
  allowedRoles: readonly SystemRole[]
): void {
  if (!hasAnyRole(role, allowedRoles)) {
    throw new ForbiddenError(
      "Your role does not have access to this resource."
    );
  }
}

export function assertPermission(
  role: SystemRole,
  permission: PermissionCode
): void {
  if (!hasPermission(role, permission)) {
    throw new ForbiddenError(`Missing required permission: ${permission}`);
  }
}
