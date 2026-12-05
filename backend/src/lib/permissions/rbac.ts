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
  PAYROLL_SELF: "payroll:self",
  PAYROLL_SALARY_READ: "payroll:salary_read",
  PAYROLL_SALARY_MANAGE: "payroll:salary_manage",
  PAYROLL_PROCESS: "payroll:process",
  PAYROLL_APPROVE: "payroll:approve",
  PAYROLL_FINALIZE: "payroll:finalize",
  PAYROLL_STATUTORY_MANAGE: "payroll:statutory_manage",
  PAYROLL_INCENTIVE_APPROVE: "payroll:incentive_approve",
  PAYROLL_ADVANCE_MANAGE: "payroll:advance_manage",
  PAYROLL_PAYMENT_MANAGE: "payroll:payment_manage",
  REPORTS_PAYROLL: "reports:payroll",
  TEAM_READ: "team:read",
  TEAM_MANAGE: "team:manage",
  ORG_CHART_READ: "org_chart:read",
  ORG_TRANSFER_MANAGE: "org_transfer:manage",
  REPORTS_ORG: "reports:org",
  PROJECT_READ: "project:read",
  PROJECT_MANAGE: "project:manage",
  TASK_READ: "task:read",
  TASK_MANAGE: "task:manage",
  TASK_ASSIGN: "task:assign",
  WORKLOAD_READ: "workload:read",
  TIMESHEET_SELF: "timesheet:self",
  TIMESHEET_READ_TEAM: "timesheet:read_team",
  TIMESHEET_APPROVE: "timesheet:approve",
  TIMESHEET_MANAGE: "timesheet:manage",
  TIMESHEET_POLICY_MANAGE: "timesheet:policy_manage",
  REPORTS_TIMESHEET: "reports:timesheet",
  PERFORMANCE_SELF: "performance:self",
  PERFORMANCE_READ_TEAM: "performance:read_team",
  PERFORMANCE_REVIEW: "performance:review",
  PERFORMANCE_MANAGE: "performance:manage",
  PERFORMANCE_PIP_MANAGE: "performance:pip_manage",
  REPORTS_PERFORMANCE: "reports:performance",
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
  {
    code: PERMISSIONS.PAYROLL_SELF,
    module: "payroll",
    action: "self",
    description: "View own payslips, salary summary, and submit advance/loan requests",
  },
  {
    code: PERMISSIONS.PAYROLL_SALARY_READ,
    module: "payroll",
    action: "salary_read",
    description: "View confidential employee salary structures and payroll records",
  },
  {
    code: PERMISSIONS.PAYROLL_SALARY_MANAGE,
    module: "payroll",
    action: "salary_manage",
    description: "Manage salary components, structures, assignments, and revisions",
  },
  {
    code: PERMISSIONS.PAYROLL_PROCESS,
    module: "payroll",
    action: "process",
    description: "Create payroll periods, calculate runs, and manage bonuses",
  },
  {
    code: PERMISSIONS.PAYROLL_APPROVE,
    module: "payroll",
    action: "approve",
    description: "Approve or reject calculated payroll runs",
  },
  {
    code: PERMISSIONS.PAYROLL_FINALIZE,
    module: "payroll",
    action: "finalize",
    description: "Finalize approved payroll runs and lock payslip snapshots",
  },
  {
    code: PERMISSIONS.PAYROLL_STATUTORY_MANAGE,
    module: "payroll",
    action: "statutory_manage",
    description: "Configure PF, ESI, Professional Tax, and TDS compliance rules",
  },
  {
    code: PERMISSIONS.PAYROLL_INCENTIVE_APPROVE,
    module: "payroll",
    action: "incentive_approve",
    description: "Review authorized performance incentive proposals",
  },
  {
    code: PERMISSIONS.PAYROLL_ADVANCE_MANAGE,
    module: "payroll",
    action: "advance_manage",
    description: "Approve, disburse, and track salary advances and loans",
  },
  {
    code: PERMISSIONS.PAYROLL_PAYMENT_MANAGE,
    module: "payroll",
    action: "payment_manage",
    description: "Track bank transfer payments and generate bank export files",
  },
  {
    code: PERMISSIONS.REPORTS_PAYROLL,
    module: "reports",
    action: "payroll",
    description: "View and export company payroll & statutory compliance reports",
  },
  {
    code: PERMISSIONS.TEAM_READ,
    module: "team",
    action: "read",
    description: "View organizational teams and members within authorized scope",
  },
  {
    code: PERMISSIONS.TEAM_MANAGE,
    module: "team",
    action: "manage",
    description: "Create teams, assign team leaders, and manage team membership",
  },
  {
    code: PERMISSIONS.ORG_CHART_READ,
    module: "org_chart",
    action: "read",
    description: "View interactive organization hierarchy chart",
  },
  {
    code: PERMISSIONS.ORG_TRANSFER_MANAGE,
    module: "org_transfer",
    action: "manage",
    description: "Initiate, approve, and track employee organizational transfers",
  },
  {
    code: PERMISSIONS.REPORTS_ORG,
    module: "reports",
    action: "org",
    description: "View and export organization structure & distribution reports",
  },
  {
    code: PERMISSIONS.PROJECT_READ,
    module: "project",
    action: "read",
    description: "View projects and project team assignments within authorized scope",
  },
  {
    code: PERMISSIONS.PROJECT_MANAGE,
    module: "project",
    action: "manage",
    description: "Create, edit, archive projects and manage project team allocations",
  },
  {
    code: PERMISSIONS.TASK_READ,
    module: "task",
    action: "read",
    description: "View tasks, subtasks, comments, and activity timelines",
  },
  {
    code: PERMISSIONS.TASK_MANAGE,
    module: "task",
    action: "manage",
    description: "Create, edit, delete tasks and manage dependencies",
  },
  {
    code: PERMISSIONS.TASK_ASSIGN,
    module: "task",
    action: "assign",
    description: "Assign or reassign tasks to employees",
  },
  {
    code: PERMISSIONS.WORKLOAD_READ,
    module: "workload",
    action: "read",
    description: "View employee project allocation and task workload analytics",
  },
  {
    code: PERMISSIONS.TIMESHEET_SELF,
    module: "timesheet",
    action: "self",
    description: "Create, edit, submit own timesheets and use time tracker",
  },
  {
    code: PERMISSIONS.TIMESHEET_READ_TEAM,
    module: "timesheet",
    action: "read_team",
    description: "View timesheets of authorized team members",
  },
  {
    code: PERMISSIONS.TIMESHEET_APPROVE,
    module: "timesheet",
    action: "approve",
    description: "Approve, reject, or request corrections on team timesheets",
  },
  {
    code: PERMISSIONS.TIMESHEET_MANAGE,
    module: "timesheet",
    action: "manage",
    description: "View all company timesheets and perform authorized overrides",
  },
  {
    code: PERMISSIONS.TIMESHEET_POLICY_MANAGE,
    module: "timesheet",
    action: "policy_manage",
    description: "Configure company timesheet policies and hour limits",
  },
  {
    code: PERMISSIONS.REPORTS_TIMESHEET,
    module: "reports",
    action: "timesheet",
    description: "View and export timesheet and attendance reconciliation reports",
  },
  {
    code: PERMISSIONS.PERFORMANCE_SELF,
    module: "performance",
    action: "self",
    description: "View own goals, KPIs, and submit self-assessments and 360 feedback",
  },
  {
    code: PERMISSIONS.PERFORMANCE_READ_TEAM,
    module: "performance",
    action: "read_team",
    description: "View performance reviews and goals of authorized team members",
  },
  {
    code: PERMISSIONS.PERFORMANCE_REVIEW,
    module: "performance",
    action: "review",
    description: "Evaluate team goals, KPIs, and submit manager performance reviews",
  },
  {
    code: PERMISSIONS.PERFORMANCE_MANAGE,
    module: "performance",
    action: "manage",
    description: "Configure review cycles, KPIs, rating scales, and finalize reviews",
  },
  {
    code: PERMISSIONS.PERFORMANCE_PIP_MANAGE,
    module: "performance",
    action: "pip_manage",
    description: "Manage Performance Improvement Plans and development recommendations",
  },
  {
    code: PERMISSIONS.REPORTS_PERFORMANCE,
    module: "reports",
    action: "performance",
    description: "View and export performance management reports",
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
    PERMISSIONS.PAYROLL_SELF,
    PERMISSIONS.PAYROLL_INCENTIVE_APPROVE,
    PERMISSIONS.TEAM_READ,
    PERMISSIONS.TEAM_MANAGE,
    PERMISSIONS.ORG_CHART_READ,
    PERMISSIONS.REPORTS_ORG,
    PERMISSIONS.PROJECT_READ,
    PERMISSIONS.PROJECT_MANAGE,
    PERMISSIONS.TASK_READ,
    PERMISSIONS.TASK_MANAGE,
    PERMISSIONS.TASK_ASSIGN,
    PERMISSIONS.WORKLOAD_READ,
    PERMISSIONS.TIMESHEET_SELF,
    PERMISSIONS.TIMESHEET_READ_TEAM,
    PERMISSIONS.TIMESHEET_APPROVE,
    PERMISSIONS.REPORTS_TIMESHEET,
    PERMISSIONS.PERFORMANCE_SELF,
    PERMISSIONS.PERFORMANCE_READ_TEAM,
    PERMISSIONS.PERFORMANCE_REVIEW,
    PERMISSIONS.REPORTS_PERFORMANCE,
  ],
  EMPLOYEE: [
    PERMISSIONS.DASHBOARD_VIEW,
    PERMISSIONS.COMPANY_READ,
    PERMISSIONS.BRANCH_READ,
    PERMISSIONS.DEPARTMENT_READ,
    PERMISSIONS.DESIGNATION_READ,
    PERMISSIONS.TEAM_READ,
    PERMISSIONS.ORG_CHART_READ,
    PERMISSIONS.EMPLOYEE_READ_SELF,
    PERMISSIONS.ATTENDANCE_SELF,
    PERMISSIONS.SHIFT_READ,
    PERMISSIONS.REGULARIZATION_SELF,
    PERMISSIONS.OVERTIME_SELF,
    PERMISSIONS.LEAVE_SELF,
    PERMISSIONS.PAYROLL_SELF,
    PERMISSIONS.PROJECT_READ,
    PERMISSIONS.TASK_READ,
    PERMISSIONS.TIMESHEET_SELF,
    PERMISSIONS.PERFORMANCE_SELF,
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
