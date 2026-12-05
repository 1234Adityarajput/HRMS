import type { SystemRole, UserAccountStatus } from "@/types/auth";

export type EmploymentType =
  | "FULL_TIME"
  | "PART_TIME"
  | "CONTRACT"
  | "INTERN"
  | "CONSULTANT";

export type EmploymentStatus =
  | "ACTIVE"
  | "PROBATION"
  | "ON_LEAVE"
  | "NOTICE_PERIOD"
  | "TERMINATED"
  | "RESIGNED";

export type WorkMode = "ONSITE" | "REMOTE" | "HYBRID";

export type Gender = "MALE" | "FEMALE" | "NON_BINARY" | "PREFER_NOT_TO_SAY";

export type ReportingType = "PRIMARY" | "DOTTED_LINE" | "PROJECT";

export interface BranchItem {
  id: string;
  name: string;
  code: string;
  email?: string | null;
  phone?: string | null;
  addressLine1?: string | null;
  addressLine2?: string | null;
  city?: string | null;
  state?: string | null;
  country?: string | null;
  postalCode?: string | null;
  timezone?: string | null;
  isHeadquarters: boolean;
  isActive?: boolean;
  managerEmployee?: {
    id: string;
    employeeCode: string;
    firstName: string;
    lastName: string;
    workEmail: string;
  } | null;
  _count?: {
    employees: number;
    departments: number;
    teams: number;
  };
}

export interface BranchDetail extends BranchItem {
  departments: Array<{
    id: string;
    name: string;
    code: string;
    isActive: boolean;
    _count: { employees: number };
  }>;
  employees: Array<{
    id: string;
    employeeCode: string;
    firstName: string;
    lastName: string;
    workEmail: string;
    isActive: boolean;
    employmentStatus: EmploymentStatus;
    department?: { id: string; name: string; code: string } | null;
    designation?: { id: string; title: string } | null;
  }>;
}

export interface CostCenterItem {
  id: string;
  name: string;
  code: string;
  description?: string | null;
  annualBudget?: string | number | null;
  isActive: boolean;
  _count?: { departments: number };
}

export interface CompanyProfileItem {
  id: string;
  name: string;
  legalName?: string | null;
  code: string;
  email?: string | null;
  phone?: string | null;
  website?: string | null;
  taxId?: string | null;
  registrationNo?: string | null;
  timezone: string;
  currency: string;
  addressLine1?: string | null;
  addressLine2?: string | null;
  city?: string | null;
  state?: string | null;
  country?: string | null;
  postalCode?: string | null;
  requireTransferApproval: boolean;
  allowMultiTeamMembership: boolean;
}

export interface EmployeeManagerLink {
  id: string;
  reportingType: ReportingType;
  manager: {
    id: string;
    employeeCode: string;
    firstName: string;
    lastName: string;
    workEmail: string;
  };
}

export interface EmployeeSummary {
  id: string;
  employeeCode: string;
  firstName: string;
  middleName?: string | null;
  lastName: string;
  workEmail: string;
  phone?: string | null;
  workPhone?: string | null;
  employmentType: EmploymentType;
  employmentStatus: EmploymentStatus;
  workMode: WorkMode;
  workLocation?: string | null;
  joiningDate: string;
  avatarUrl?: string | null;
  isActive: boolean;
  branch?: { id: string; name: string; code: string } | null;
  department?: { id: string; name: string; code: string } | null;
  designation?: {
    id: string;
    title: string;
    code: string;
    level: number;
  } | null;
  user?: {
    id: string;
    email: string;
    status: UserAccountStatus;
    role: { code: SystemRole; name: string };
  } | null;
  managers: EmployeeManagerLink[];
}

export interface EmployeeDetail extends EmployeeSummary {
  personalEmail?: string | null;
  dateOfBirth?: string | null;
  gender?: Gender | null;
  addressLine1?: string | null;
  addressLine2?: string | null;
  city?: string | null;
  state?: string | null;
  country?: string | null;
  postalCode?: string | null;
  emergencyContactName?: string | null;
  emergencyContactRelation?: string | null;
  emergencyContactPhone?: string | null;
  confirmationDate?: string | null;
  exitDate?: string | null;
  highestQualification?: string | null;
  experienceYears?: string | number | null;
  skills: string[];
  notes?: string | null;
  subordinates: Array<{
    id: string;
    reportingType: ReportingType;
    employee: {
      id: string;
      employeeCode: string;
      firstName: string;
      lastName: string;
      workEmail: string;
      employmentStatus: EmploymentStatus;
      designation?: { title: string } | null;
      department?: { name: string } | null;
    };
  }>;
}

export interface DepartmentSummary {
  id: string;
  name: string;
  code: string;
  description?: string | null;
  annualBudget?: string | number | null;
  isActive: boolean;
  branch?: { id: string; name: string; code: string } | null;
  parentDepartment?: { id: string; name: string; code: string } | null;
  costCenter?: { id: string; name: string; code: string } | null;
  headEmployee?: {
    id: string;
    employeeCode: string;
    firstName: string;
    lastName: string;
    workEmail: string;
  } | null;
  _count: {
    employees: number;
    designations: number;
    subDepartments?: number;
    teams?: number;
  };
}

export interface DepartmentDetail extends Omit<DepartmentSummary, "_count"> {
  costCenter?: {
    id: string;
    name: string;
    code: string;
    annualBudget?: string | number | null;
  } | null;
  subDepartments?: Array<{
    id: string;
    name: string;
    code: string;
    isActive: boolean;
  }>;
  teams?: Array<{
    id: string;
    name: string;
    code: string;
    isActive: boolean;
    _count: { members: number };
  }>;
  employees: Array<{
    id: string;
    employeeCode: string;
    firstName: string;
    lastName: string;
    workEmail: string;
    employmentStatus: EmploymentStatus;
    isActive: boolean;
    designation?: { id: string; title: string } | null;
  }>;
  designations: Array<{
    id: string;
    title: string;
    code: string;
    level: number;
    isActive: boolean;
  }>;
  fromTransfers?: Array<{
    id: string;
    effectiveDate: string;
    reason: string;
    status: string;
    employee: { id: string; employeeCode: string; firstName: string; lastName: string };
    toDepartment?: { id: string; name: string; code: string } | null;
  }>;
  toTransfers?: Array<{
    id: string;
    effectiveDate: string;
    reason: string;
    status: string;
    employee: { id: string; employeeCode: string; firstName: string; lastName: string };
    fromDepartment?: { id: string; name: string; code: string } | null;
  }>;
}

export interface DesignationSummary {
  id: string;
  title: string;
  code: string;
  level: number;
  employmentCategory?: EmploymentType | null;
  description?: string | null;
  isActive: boolean;
  department?: { id: string; name: string; code: string } | null;
  reportingDesignation?: {
    id: string;
    title: string;
    code: string;
    level: number;
  } | null;
  _count: {
    employees: number;
  };
}

export interface DesignationDetail extends Omit<DesignationSummary, "_count"> {
  employees: Array<{
    id: string;
    employeeCode: string;
    firstName: string;
    lastName: string;
    workEmail: string;
    employmentStatus: EmploymentStatus;
    isActive: boolean;
    department?: { id: string; name: string } | null;
  }>;
}

export interface ManagerAssignmentItem {
  id: string;
  reportingType: ReportingType;
  effectiveFrom: string;
  effectiveTo?: string | null;
  isActive: boolean;
  employee: {
    id: string;
    employeeCode: string;
    firstName: string;
    lastName: string;
    workEmail: string;
    employmentStatus: EmploymentStatus;
    isActive: boolean;
    department?: { id: string; name: string; code: string } | null;
    designation?: { id: string; title: string } | null;
  };
  manager: {
    id: string;
    employeeCode: string;
    firstName: string;
    lastName: string;
    workEmail: string;
    designation?: { id: string; title: string } | null;
  };
}

export interface PermissionItem {
  id: string;
  code: string;
  module: string;
  action: string;
  description?: string | null;
}

export interface RoleWithPermissions {
  id: string;
  code: SystemRole;
  name: string;
  description?: string | null;
  isSystem: boolean;
  userCount: number;
  permissions: PermissionItem[];
}

export interface AuditLogItem {
  id: string;
  actorUserId?: string | null;
  actorEmail?: string | null;
  actorRole?: SystemRole | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  summary: string;
  ipAddress?: string | null;
  createdAt: string;
}

export interface AdminDashboardData {
  role: "ADMIN";
  summary: {
    totalEmployees: number;
    activeEmployees: number;
    inactiveEmployees: number;
    totalDepartments: number;
    totalManagers: number;
  };
  departmentDistribution: Array<{
    id: string;
    name: string;
    code: string;
    count: number;
  }>;
  statusDistribution: Array<{
    status: EmploymentStatus;
    count: number;
  }>;
  recentEmployees: Array<{
    id: string;
    employeeCode: string;
    firstName: string;
    lastName: string;
    workEmail: string;
    joiningDate: string;
    employmentStatus: EmploymentStatus;
    isActive: boolean;
    department?: { name: string } | null;
    designation?: { title: string } | null;
  }>;
  recentAuditLogs: Array<{
    id: string;
    actorEmail?: string | null;
    action: string;
    entityType: string;
    summary: string;
    createdAt: string;
  }>;
}

export interface ManagerDashboardData {
  role: "MANAGER";
  summary: {
    totalAssignedEmployees: number;
    activeTeamMembers: number;
    departmentCount: number;
  };
  teamDepartmentDistribution: Array<{
    id: string;
    name: string;
    code: string;
    count: number;
  }>;
  recentTeamAdditions: Array<{
    id: string;
    employeeCode: string;
    firstName: string;
    lastName: string;
    workEmail: string;
    joiningDate: string;
    employmentStatus: EmploymentStatus;
    workMode: WorkMode;
    isActive: boolean;
    department?: { id: string; name: string; code: string } | null;
    designation?: { id: string; title: string } | null;
  }>;
  teamMembers: Array<{
    id: string;
    employeeCode: string;
    firstName: string;
    lastName: string;
    workEmail: string;
    joiningDate: string;
    employmentStatus: EmploymentStatus;
    workMode: WorkMode;
    isActive: boolean;
    department?: { id: string; name: string; code: string } | null;
    designation?: { id: string; title: string } | null;
  }>;
}

export interface EmployeeDashboardData {
  role: "EMPLOYEE";
  profile: {
    id: string;
    employeeCode: string;
    fullName: string;
    workEmail: string;
    department: string;
    designation: string;
    branch: string;
    reportingManager: string;
    joiningDate: string;
    employmentStatus: EmploymentStatus;
    workMode: WorkMode;
    avatarUrl?: string | null;
  } | null;
}

export type RoleDashboardData =
  | AdminDashboardData
  | ManagerDashboardData
  | EmployeeDashboardData;

// =============================================================================
// PHASE 3: ATTENDANCE, SHIFTS, REGULARIZATION, OVERTIME & NOTIFICATIONS
// =============================================================================

export type ShiftType =
  | "GENERAL"
  | "MORNING"
  | "EVENING"
  | "NIGHT"
  | "ROTATIONAL"
  | "FLEXIBLE";

export type AttendanceStatus =
  | "PRESENT"
  | "ABSENT"
  | "HALF_DAY"
  | "LATE"
  | "ON_LEAVE"
  | "WEEKLY_OFF"
  | "HOLIDAY";

export type BreakStatus = "ACTIVE" | "ENDED";

export type RegularizationStatus =
  | "PENDING"
  | "APPROVED"
  | "REJECTED"
  | "CANCELLED";

export type OvertimeStatus =
  | "PENDING"
  | "APPROVED"
  | "REJECTED"
  | "CANCELLED";

export type NotificationType =
  | "ATTENDANCE_CHECK_IN"
  | "ATTENDANCE_CHECK_OUT"
  | "REGULARIZATION_SUBMITTED"
  | "REGULARIZATION_APPROVED"
  | "REGULARIZATION_REJECTED"
  | "OVERTIME_SUBMITTED"
  | "OVERTIME_APPROVED"
  | "OVERTIME_REJECTED"
  | "SHIFT_ASSIGNED"
  | "LEAVE_SUBMITTED"
  | "LEAVE_APPROVED"
  | "LEAVE_REJECTED"
  | "LEAVE_CANCELLATION_REQUESTED"
  | "LEAVE_CANCELLATION_APPROVED"
  | "LEAVE_CANCELLATION_REJECTED"
  | "LEAVE_BALANCE_ADJUSTED"
  | "LEAVE_UPCOMING"
  | "PAYROLL_APPROVAL_REQUIRED"
  | "PAYROLL_APPROVED"
  | "PAYROLL_REJECTED"
  | "PAYROLL_FINALIZED"
  | "PAYSLIP_AVAILABLE"
  | "ADVANCE_DECISION"
  | "LOAN_DECISION"
  | "PAYROLL_PAID"
  | "ORG_TRANSFER_REQUESTED"
  | "ORG_TRANSFER_APPROVED"
  | "ORG_TRANSFER_REJECTED"
  | "TEAM_ASSIGNED"
  | "GENERAL";

export interface ShiftItem {
  id: string;
  companyId: string;
  name: string;
  code: string;
  shiftType: ShiftType;
  startTime: string;
  endTime: string;
  crossesMidnight: boolean;
  breakDurationMinutes: number;
  expectedWorkingMinutes: number;
  gracePeriodMinutes: number;
  lateArrivalThresholdMinutes: number;
  earlyDepartureThresholdMinutes: number;
  overtimeEligible: boolean;
  weeklyOffDays: number[];
  isActive: boolean;
  description?: string | null;
  createdAt: string;
  _count?: {
    assignments: number;
  };
  assignments?: Array<{
    id: string;
    effectiveFrom: string;
    effectiveTo?: string | null;
    employee: {
      id: string;
      employeeCode: string;
      firstName: string;
      lastName: string;
      department?: { id: string; name: string } | null;
      designation?: { id: string; title: string } | null;
    };
  }>;
}

export interface ShiftAssignmentItem {
  id: string;
  employeeId: string;
  shiftId: string;
  departmentId?: string | null;
  effectiveFrom: string;
  effectiveTo?: string | null;
  isActive: boolean;
  notes?: string | null;
  shift: {
    id: string;
    name: string;
    code: string;
    shiftType: ShiftType;
    startTime: string;
    endTime: string;
    crossesMidnight?: boolean;
    gracePeriodMinutes?: number;
    weeklyOffDays?: number[];
  };
  employee?: {
    id: string;
    employeeCode: string;
    firstName: string;
    lastName: string;
    workEmail?: string;
    department?: { id: string; name: string } | null;
    designation?: { id: string; title: string } | null;
  };
}

export interface AttendanceBreakItem {
  id: string;
  attendanceId: string;
  employeeId: string;
  breakStartTime: string;
  breakEndTime?: string | null;
  durationMinutes: number;
  status: BreakStatus;
  notes?: string | null;
  attendance?: {
    attendanceDate: string;
    status: AttendanceStatus;
  };
}

export interface AttendanceRecord {
  id: string;
  employeeId: string;
  shiftId?: string | null;
  attendanceDate: string;
  checkInTime?: string | null;
  checkOutTime?: string | null;
  totalBreakMinutes: number;
  totalWorkingMinutes: number;
  calculatedOvertimeMinutes: number;
  approvedOvertimeMinutes: number;
  isLate: boolean;
  lateByMinutes: number;
  isEarlyDeparture: boolean;
  earlyDepartureMinutes: number;
  status: AttendanceStatus;
  isManualEntry: boolean;
  isRegularized: boolean;
  notes?: string | null;
  manualReason?: string | null;
  shift?: {
    id: string;
    name: string;
    code: string;
    startTime: string;
    endTime: string;
    shiftType: ShiftType;
    gracePeriodMinutes: number;
    expectedWorkingMinutes: number;
  } | null;
  employee: {
    id: string;
    employeeCode: string;
    firstName: string;
    lastName: string;
    workEmail?: string;
    department?: { id: string; name: string; code: string } | null;
    designation?: { id: string; title: string } | null;
  };
  breaks: AttendanceBreakItem[];
}

export interface AttendancePolicyItem {
  timezone: string;
  defaultGracePeriodMinutes: number;
  halfDayThresholdMinutes: number;
  fullDayThresholdMinutes: number;
  overtimeMinMinutes: number;
  maxDailyBreakMinutes: number;
  weeklyOffDays: number[];
}

export interface HolidayItem {
  id: string;
  companyId: string;
  name: string;
  date: string;
  isOptional: boolean;
  isActive: boolean;
  description?: string | null;
}

export interface AttendanceTodayData {
  dateString: string;
  timezone: string;
  policy: AttendancePolicyItem;
  shift: ShiftItem | null;
  holiday: HolidayItem | null;
  attendance: AttendanceRecord | null;
  activeBreak: AttendanceBreakItem | null;
}

export interface AttendanceSummary {
  month: string;
  totalWorkingDays: number;
  presentDays: number;
  absentDays: number;
  halfDays: number;
  lateArrivals: number;
  earlyDepartures: number;
  totalWorkingMinutes: number;
  totalCalculatedOvertimeMinutes: number;
  totalApprovedOvertimeMinutes: number;
}

export interface AttendanceOverviewData {
  date: string;
  timezone: string;
  summary: {
    totalEmployees: number;
    presentToday: number;
    absentToday: number;
    lateArrivals: number;
    onBreak: number;
    checkedOut: number;
    pendingRegularizations: number;
    pendingOvertime: number;
    totalCalculatedOvertimeMinutes: number;
    totalApprovedOvertimeMinutes: number;
  };
  records: AttendanceRecord[];
}

export interface RegularizationItem {
  id: string;
  employeeId: string;
  attendanceId?: string | null;
  attendanceDate: string;
  requestedCheckIn?: string | null;
  requestedCheckOut?: string | null;
  reason: string;
  attachmentStorageKey?: string | null;
  attachmentName?: string | null;
  status: RegularizationStatus;
  reviewComment?: string | null;
  reviewedAt?: string | null;
  createdAt: string;
  employee: {
    id: string;
    employeeCode: string;
    firstName: string;
    lastName: string;
    workEmail?: string;
    department?: { name: string } | null;
    designation?: { title: string } | null;
  };
  attendance?: {
    id: string;
    checkInTime?: string | null;
    checkOutTime?: string | null;
    status: AttendanceStatus;
  } | null;
}

export interface OvertimeRequestItem {
  id: string;
  employeeId: string;
  attendanceId: string;
  attendanceDate: string;
  calculatedMinutes: number;
  requestedMinutes: number;
  approvedMinutes: number;
  reason: string;
  status: OvertimeStatus;
  reviewComment?: string | null;
  reviewedAt?: string | null;
  createdAt: string;
  employee: {
    id: string;
    employeeCode: string;
    firstName: string;
    lastName: string;
    department?: { id: string; name: string } | null;
  };
  attendance: {
    id: string;
    totalWorkingMinutes: number;
    calculatedOvertimeMinutes: number;
    approvedOvertimeMinutes: number;
  };
}

export interface OvertimeSummary {
  month: string;
  totals: {
    calculatedMinutes: number;
    requestedMinutes: number;
    approvedMinutes: number;
    rejectedMinutes: number;
  };
  byEmployee: Array<{
    employeeId: string;
    employeeCode: string;
    name: string;
    department: string;
    calculatedMinutes: number;
    approvedMinutes: number;
  }>;
  byDepartment: Array<{
    department: string;
    calculatedMinutes: number;
    approvedMinutes: number;
  }>;
}

export interface AttendanceReportData {
  reportType: string;
  columns: Array<{ key: string; header: string }>;
  rows: Array<Record<string, string | number | boolean | null | undefined>>;
}

export interface NotificationItem {
  id: string;
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  linkUrl?: string | null;
  isRead: boolean;
  readAt?: string | null;
  createdAt: string;
}

export interface NotificationsPayload {
  items: NotificationItem[];
  unreadCount: number;
}

// =============================================================================
// PHASE 4: LEAVE MANAGEMENT TYPES
// =============================================================================

export type HalfDaySession = "FIRST_HALF" | "SECOND_HALF";
export type LeaveApplicationStatus =
  | "DRAFT"
  | "PENDING"
  | "APPROVED"
  | "REJECTED"
  | "CANCELLED"
  | "WITHDRAWN";

export interface LeaveTypeItem {
  id: string;
  companyId: string;
  name: string;
  code: string;
  description?: string | null;
  isPaid: boolean;
  maxAnnualAllocation: string | number;
  monthlyAccrualDays: string | number;
  carryForwardAllowed: boolean;
  maxCarryForwardDays: string | number;
  encashmentAllowed: boolean;
  minNoticeDays: number;
  maxConsecutiveDays?: number | null;
  halfDayAllowed: boolean;
  negativeBalanceAllowed: boolean;
  requiresDocument: boolean;
  applicableEmploymentTypes: EmploymentType[];
  applicableDepartmentIds: string[];
  applicableGenders: Gender[];
  isActive: boolean;
  _count?: { applications: number; policyRules: number };
}

export interface LeavePolicyRuleItem {
  id: string;
  policyId: string;
  leaveTypeId: string;
  annualAllocation: string | number;
  monthlyAccrual: string | number;
  carryForwardAllowed: boolean;
  maxCarryForward: string | number;
  maxAccumulation: string | number;
  probationAllowed: boolean;
  requiresApproval: boolean;
  leaveType?: {
    id: string;
    name: string;
    code: string;
    isPaid: boolean;
    isActive: boolean;
  };
}

export interface LeavePolicyItem {
  id: string;
  name: string;
  code: string;
  description?: string | null;
  effectiveFrom: string;
  effectiveTo?: string | null;
  excludeWeeklyOffs: boolean;
  excludeHolidays: boolean;
  allowPastDateLeave: boolean;
  maxPastDateDays: number;
  probationRestricted: boolean;
  probationMonths: number;
  joiningDateEligibilityDays: number;
  requiresApproval: boolean;
  reservePendingBalance: boolean;
  allowApprovedCancellation: boolean;
  requireCancellationApproval: boolean;
  allowManagerSelfApproval: boolean;
  requireEmergencyContact: boolean;
  isDefault: boolean;
  isActive: boolean;
  rules: LeavePolicyRuleItem[];
  assignments?: Array<{
    id: string;
    employeeId?: string | null;
    departmentId?: string | null;
    effectiveFrom: string;
    effectiveTo?: string | null;
    isActive: boolean;
    employee?: {
      id: string;
      employeeCode: string;
      firstName: string;
      lastName: string;
    } | null;
    department?: { id: string; name: string; code: string } | null;
  }>;
}

export interface LeaveBalanceItem {
  id: string;
  employeeId: string;
  leaveTypeId: string;
  year: number;
  openingBalance: string | number;
  annualAllocation: string | number;
  accruedBalance: string | number;
  usedDays: string | number;
  pendingDays: string | number;
  carryForwardDays: string | number;
  expiredDays: string | number;
  manualAdjustmentDays: string | number;
  encashedDays: string | number;
  availableDays: string | number;
  leaveType: {
    id: string;
    name: string;
    code: string;
    isPaid: boolean;
    halfDayAllowed: boolean;
    negativeBalanceAllowed: boolean;
    requiresDocument: boolean;
    minNoticeDays: number;
    maxConsecutiveDays?: number | null;
    isActive: boolean;
  };
}

export interface LeaveBalanceTransactionItem {
  id: string;
  transactionType: string;
  days: string | number;
  balanceBefore: string | number;
  balanceAfter: string | number;
  reason: string;
  year: number;
  createdAt: string;
  employee?: {
    id: string;
    employeeCode: string;
    firstName: string;
    lastName: string;
  };
  leaveType?: { id: string; name: string; code: string };
}

export interface LeavePreviewData {
  leaveType: {
    id: string;
    name: string;
    code: string;
    requiresDocument: boolean;
    halfDayAllowed: boolean;
    negativeBalanceAllowed: boolean;
    minNoticeDays: number;
    maxConsecutiveDays?: number | null;
  };
  policy: {
    id: string;
    name: string;
    requireEmergencyContact: boolean;
    excludeWeeklyOffs: boolean;
    excludeHolidays: boolean;
  } | null;
  totalDays: number;
  calendarDays: number;
  excludedWeeklyOffDays: number;
  excludedHolidayDays: number;
  leaveDates: string[];
  availableBalance: number;
  remainingBalance: number;
  warnings: string[];
}

export interface LeaveApplicationItem {
  id: string;
  employeeId: string;
  leaveTypeId: string;
  year: number;
  startDate: string;
  endDate: string;
  isHalfDay: boolean;
  halfDaySession?: HalfDaySession | null;
  totalDays: string | number;
  excludedWeeklyOffDays: number;
  excludedHolidayDays: number;
  leaveDates: string[];
  reason: string;
  emergencyContact?: string | null;
  attachmentName?: string | null;
  status: LeaveApplicationStatus;
  reviewComment?: string | null;
  reviewedAt?: string | null;
  appliedAt: string;
  leaveType: {
    id: string;
    name: string;
    code: string;
    isPaid: boolean;
  };
  employee: {
    id: string;
    employeeCode: string;
    firstName: string;
    lastName: string;
    workEmail?: string;
    department?: { id: string; name: string; code: string } | null;
    designation?: { id: string; title: string } | null;
  };
  assignedApprover?: {
    id: string;
    employeeCode: string;
    firstName: string;
    lastName: string;
  } | null;
  approvals?: Array<{
    id: string;
    actorRole: SystemRole;
    action: string;
    comment?: string | null;
    isOverride: boolean;
    createdAt: string;
  }>;
  cancellations?: Array<{
    id: string;
    reason: string;
    status: "PENDING" | "APPROVED" | "REJECTED";
    reviewComment?: string | null;
    createdAt: string;
  }>;
}

export interface LeaveCancellationItem {
  id: string;
  leaveApplicationId: string;
  reason: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  createdAt: string;
  employee: {
    id: string;
    employeeCode: string;
    firstName: string;
    lastName: string;
  };
  leaveApplication: {
    id: string;
    startDate: string;
    endDate: string;
    totalDays: string | number;
    leaveType: { name: string; code: string };
  };
}

export interface LeaveCalendarData {
  startDate: string;
  endDate: string;
  events: Array<{
    id: string;
    employeeId: string;
    employeeCode: string;
    employeeName: string;
    department: string;
    leaveType: string;
    leaveCode: string;
    startDate: string;
    endDate: string;
    totalDays: number;
    isHalfDay: boolean;
    halfDaySession?: HalfDaySession | null;
    status: LeaveApplicationStatus;
    reason?: string | null;
  }>;
  holidays: HolidayItem[];
}

export interface LeaveDashboardData {
  role: SystemRole;
  year: number;
  summary: Record<string, number>;
  balances?: LeaveBalanceItem[];
  ownBalances?: LeaveBalanceItem[];
  upcomingApproved?: LeaveApplicationItem[];
  upcomingTeamLeaves?: LeaveApplicationItem[];
  recentTeamApplications?: LeaveApplicationItem[];
  recentApplications?: LeaveApplicationItem[];
  leaveTypeDistribution?: Array<{ name: string; days: number }>;
  departmentDistribution?: Array<{ name: string; days: number }>;
  monthlyTrends?: Array<{ month: string; days: number }>;
}

// =============================================================================
// PHASE 5: PAYROLL & SALARY MANAGEMENT TYPES
// =============================================================================

export type SalaryComponentCategory =
  | "EARNING"
  | "DEDUCTION"
  | "EMPLOYER_CONTRIBUTION";

export type SalaryCalculationType =
  | "FIXED"
  | "PERCENTAGE_OF_BASIC"
  | "PERCENTAGE_OF_GROSS"
  | "PERCENTAGE_OF_CTC";

export type PayrollCalculationMethod =
  | "CALENDAR_DAYS"
  | "FIXED_PAYABLE_DAYS"
  | "WORKING_DAYS";

export type StatutoryType = "PF" | "ESI" | "PROFESSIONAL_TAX" | "TDS";

export type TaxRegime = "NEW_REGIME" | "OLD_REGIME";

export type BonusType =
  | "MONTHLY"
  | "QUARTERLY"
  | "ANNUAL"
  | "PERFORMANCE"
  | "FESTIVAL"
  | "ONE_TIME"
  | "RECURRING_ALLOWANCE";

export type BonusStatus = "PENDING" | "APPROVED" | "REJECTED" | "PAID";

export type AdvanceLoanStatus =
  | "PENDING"
  | "APPROVED"
  | "DISBURSED"
  | "ACTIVE"
  | "REJECTED"
  | "CLOSED";

export type PayrollStatus =
  | "DRAFT"
  | "PROCESSING"
  | "CALCULATED"
  | "PENDING_APPROVAL"
  | "APPROVED"
  | "REJECTED"
  | "FINALIZED"
  | "PAID";

export type PaymentStatus = "PENDING" | "PROCESSING" | "PAID" | "FAILED";

export interface SalaryComponentItem {
  id: string;
  companyId: string;
  name: string;
  code: string;
  category: SalaryComponentCategory;
  calculationType: SalaryCalculationType;
  defaultValue: string | number;
  isTaxable: boolean;
  isStatutoryApplicable: boolean;
  effectiveFrom: string;
  isActive: boolean;
  description?: string | null;
}

export interface SalaryStructureComponentItem {
  id: string;
  salaryStructureId: string;
  salaryComponentId: string;
  calculationType: SalaryCalculationType;
  value: string | number;
  sortOrder: number;
  salaryComponent: SalaryComponentItem;
}

export interface SalaryStructureItem {
  id: string;
  companyId: string;
  name: string;
  code: string;
  description?: string | null;
  calculationMethod: PayrollCalculationMethod;
  fixedPayableDays: number;
  effectiveFrom: string;
  isActive: boolean;
  components: SalaryStructureComponentItem[];
  _count?: { assignments: number };
}

export interface ComputedComponentLine {
  salaryComponentId: string;
  code: string;
  name: string;
  category: SalaryComponentCategory;
  calculationType: SalaryCalculationType;
  configuredValue: number;
  monthlyAmount: number;
  isTaxable: boolean;
  isStatutoryApplicable: boolean;
}

export interface SalaryStructureBreakdown {
  annualCtc: number;
  monthlyCtc: number;
  monthlyGross: number;
  monthlyBasic: number;
  monthlyHra: number;
  monthlyEmployerContrib: number;
  monthlyDeductionsEst: number;
  monthlyNetEst: number;
  lines: ComputedComponentLine[];
}

export interface EmployeeSalaryAssignmentItem {
  id: string;
  employeeId: string;
  salaryStructureId: string;
  annualCtc: string | number;
  monthlyGross: string | number;
  monthlyNetEst: string | number;
  componentOverrides?: Record<string, number> | null;
  effectiveFrom: string;
  effectiveTo?: string | null;
  isActive: boolean;
  remarks?: string | null;
  employee?: {
    id: string;
    employeeCode: string;
    firstName: string;
    lastName: string;
    department?: { id: string; name: string } | null;
    designation?: { id: string; title: string } | null;
  };
  salaryStructure: SalaryStructureItem;
}

export interface SalaryRevisionItem {
  id: string;
  employeeId: string;
  previousAnnualCtc: string | number;
  newAnnualCtc: string | number;
  revisionPercentage: string | number;
  effectiveFrom: string;
  reason?: string | null;
  createdAt: string;
}

export interface EmployeePayrollProfileItem {
  id: string;
  employeeId: string;
  bankAccountName?: string | null;
  bankAccountNumberMasked?: string | null;
  bankIfscCode?: string | null;
  bankName?: string | null;
  panNumber?: string | null;
  uanNumber?: string | null;
  pfMemberId?: string | null;
  esiNumber?: string | null;
  pfApplicable: boolean;
  esiApplicable: boolean;
  ptApplicable: boolean;
  tdsApplicable: boolean;
  workState?: string | null;
  taxRegime: TaxRegime;
}

export interface EmployeeSalaryHistoryPayload {
  employee: {
    id: string;
    employeeCode: string;
    firstName: string;
    lastName: string;
    department?: { name: string } | null;
    designation?: { title: string } | null;
  };
  activeAssignment: EmployeeSalaryAssignmentItem | null;
  activeBreakdown: SalaryStructureBreakdown | null;
  assignments: EmployeeSalaryAssignmentItem[];
  revisions: SalaryRevisionItem[];
  payrollProfile: EmployeePayrollProfileItem | null;
}

export interface StatutoryConfigurationItem {
  id: string;
  statutoryType: StatutoryType;
  name: string;
  stateCode?: string | null;
  financialYear?: string | null;
  effectiveFrom: string;
  effectiveTo?: string | null;
  version: number;
  isActive: boolean;
  rulesJson: Record<string, unknown>;
}

export interface TaxDeclarationItem {
  id: string;
  employeeId: string;
  financialYear: string;
  regime: TaxRegime;
  declaredExemptions: string | number;
  section80C: string | number;
  section80D: string | number;
  hraExemption: string | number;
  otherExemptions: string | number;
  isVerified: boolean;
  remarks?: string | null;
  employee?: {
    id: string;
    employeeCode: string;
    firstName: string;
    lastName: string;
  };
}

export interface BonusItem {
  id: string;
  employeeId: string;
  title: string;
  bonusType: BonusType;
  amount: string | number;
  payMonth: string;
  isRecurring: boolean;
  status: BonusStatus;
  remarks?: string | null;
  employee: {
    id: string;
    employeeCode: string;
    firstName: string;
    lastName: string;
    department?: { name: string } | null;
  };
}

export interface IncentiveItem {
  id: string;
  employeeId: string;
  title: string;
  amount: string | number;
  payMonth: string;
  status: BonusStatus;
  remarks?: string | null;
  employee: {
    id: string;
    employeeCode: string;
    firstName: string;
    lastName: string;
    department?: { name: string } | null;
  };
}

export interface SalaryAdvanceItem {
  id: string;
  employeeId: string;
  amount: string | number;
  recoveredAmount: string | number;
  outstandingBalance: string | number;
  installments: number;
  monthlyRecovery: string | number;
  startMonth: string;
  reason: string;
  status: AdvanceLoanStatus;
  decisionComment?: string | null;
  createdAt: string;
  employee?: {
    id: string;
    employeeCode: string;
    firstName: string;
    lastName: string;
  };
}

export interface EmployeeLoanItem {
  id: string;
  employeeId: string;
  loanType: string;
  principalAmount: string | number;
  interestRateAnnual: string | number;
  totalPayable: string | number;
  tenureMonths: number;
  monthlyEmi: string | number;
  recoveredAmount: string | number;
  outstandingBalance: string | number;
  startMonth: string;
  reason: string;
  status: AdvanceLoanStatus;
  decisionComment?: string | null;
  createdAt: string;
  employee?: {
    id: string;
    employeeCode: string;
    firstName: string;
    lastName: string;
  };
}

export interface LoanRepaymentItem {
  id: string;
  employeeId: string;
  advanceId?: string | null;
  loanId?: string | null;
  repaymentMonth: string;
  amount: string | number;
  balanceBefore: string | number;
  balanceAfter: string | number;
  remarks?: string | null;
  createdAt: string;
}

export interface PayrollPeriodItem {
  id: string;
  month: number;
  year: number;
  monthKey: string;
  financialYear: string;
  startDate: string;
  endDate: string;
  totalCalendarDays: number;
  standardWorkingDays: number;
  isLocked: boolean;
  runs?: Array<{ id: string; runNumber: number; status: PayrollStatus }>;
}

export interface PayrollRunItem {
  id: string;
  payrollPeriodId: string;
  runNumber: number;
  monthKey: string;
  financialYear: string;
  isSupplementary: boolean;
  status: PayrollStatus;
  totalEmployees: number;
  errorCount: number;
  totalGross: string | number;
  totalDeductions: string | number;
  totalNet: string | number;
  totalEmployerCost: string | number;
  calculatedAt?: string | null;
  submittedAt?: string | null;
  approvedAt?: string | null;
  finalizedAt?: string | null;
  paidAt?: string | null;
  remarks?: string | null;
  payrollPeriod?: PayrollPeriodItem;
  employeePayrolls?: EmployeePayrollItem[];
  approvals?: Array<{
    id: string;
    action: string;
    actorRole: SystemRole;
    comment?: string | null;
    createdAt: string;
  }>;
}

export interface EmployeePayrollItem {
  id: string;
  payrollRunId: string;
  employeeId: string;
  monthKey: string;
  calculationMethod: PayrollCalculationMethod;
  calendarDays: number;
  workingDays: number;
  presentDays: string | number;
  absentDays: string | number;
  paidLeaveDays: string | number;
  unpaidLeaveDays: string | number;
  halfDays: string | number;
  weeklyOffDays: number;
  holidayDays: number;
  payableDays: string | number;
  approvedOvertimeHours: string | number;
  basicSalary: string | number;
  hraAmount: string | number;
  allowancesTotal: string | number;
  overtimeAmount: string | number;
  bonusTotal: string | number;
  totalEarnings: string | number;
  grossSalary: string | number;
  unpaidLeaveDeduction: string | number;
  pfEmployee: string | number;
  pfEmployer: string | number;
  esiEmployee: string | number;
  esiEmployer: string | number;
  professionalTax: string | number;
  tdsAmount: string | number;
  loanRecovery: string | number;
  advanceRecovery: string | number;
  otherDeductions: string | number;
  totalDeductions: string | number;
  employerContributions: string | number;
  netSalary: string | number;
  ctcMonthly: string | number;
  hasErrors: boolean;
  errorMessages: string[];
  warningMessages: string[];
  status: PayrollStatus;
  employee: {
    id: string;
    employeeCode: string;
    firstName: string;
    lastName: string;
    department?: { name: string } | null;
    designation?: { title: string } | null;
  };
  earnings?: Array<{
    id: string;
    componentCode: string;
    componentName: string;
    amount: string | number;
    isTaxable: boolean;
  }>;
  deductions?: Array<{
    id: string;
    componentCode: string;
    componentName: string;
    amount: string | number;
    isStatutory: boolean;
  }>;
  payslip?: { id: string; payslipNumber: string } | null;
}

export interface PayslipSnapshotJson {
  payslipNumber?: string;
  monthKey?: string;
  financialYear?: string;
  company?: {
    name?: string;
    legalName?: string;
    address?: string;
  };
  employee?: {
    id?: string;
    employeeCode?: string;
    name?: string;
    department?: string;
    designation?: string;
    joiningDate?: string;
    bankName?: string | null;
    bankAccountMasked?: string | null;
    panNumber?: string | null;
    uanNumber?: string | null;
  };
  attendance?: {
    calendarDays?: number;
    payableDays?: number;
    presentDays?: number;
    paidLeaveDays?: number;
    unpaidLeaveDays?: number;
    approvedOvertimeMinutes?: number;
  };
  earnings?: Array<{ code: string; name: string; amount: number }>;
  deductions?: Array<{
    code: string;
    name: string;
    amount: number;
    isStatutory?: boolean;
  }>;
  totals?: {
    basicSalary?: number;
    hraAmount?: number;
    allowancesTotal?: number;
    bonusTotal?: number;
    overtimeAmount?: number;
    grossSalary?: number;
    pfEmployee?: number;
    esiEmployee?: number;
    professionalTax?: number;
    tdsAmount?: number;
    totalDeductions?: number;
    netSalary?: number;
    netSalaryInWords?: string;
  };
}

export interface PayslipItem {
  id: string;
  payslipNumber: string;
  employeeId: string;
  monthKey: string;
  financialYear: string;
  generatedAt: string;
  snapshotJson: PayslipSnapshotJson;
  employee?: {
    id: string;
    employeeCode: string;
    firstName: string;
    lastName: string;
    department?: { name: string } | null;
  };
}

export interface PayrollPaymentItem {
  id: string;
  payrollRunId: string;
  employeePayrollId: string;
  employeeId: string;
  amount: string | number;
  paymentMode: string;
  status: PaymentStatus;
  referenceNumber?: string | null;
  paymentDate?: string | null;
  remarks?: string | null;
  payrollRun?: {
    monthKey: string;
    financialYear: string;
  };
  employee: {
    id: string;
    employeeCode: string;
    firstName: string;
    lastName: string;
    department?: { name: string } | null;
    payrollProfile?: {
      bankName?: string | null;
      bankAccountNumber?: string | null;
      bankIfscCode?: string | null;
    } | null;
  };
}

export interface PayrollReportData {
  reportType: string;
  columns: Array<{ key: string; header: string }>;
  rows: Array<Record<string, string | number | null | undefined>>;
}

// =============================================================================
// PHASE 6: DEPARTMENT, TEAM, ORG CHART & TRANSFER TYPES
// =============================================================================

export type TransferStatus =
  | "PENDING"
  | "APPROVED"
  | "REJECTED"
  | "APPLIED"
  | "CANCELLED";

export interface TeamItem {
  id: string;
  branchId?: string | null;
  departmentId: string;
  leaderEmployeeId?: string | null;
  name: string;
  code: string;
  description?: string | null;
  isActive: boolean;
  branch?: { id: string; name: string; code: string } | null;
  department: {
    id: string;
    name: string;
    code: string;
    headEmployeeId?: string | null;
  };
  leaderEmployee?: {
    id: string;
    employeeCode: string;
    firstName: string;
    lastName: string;
    workEmail: string;
    designation?: { title: string } | null;
  } | null;
  _count: { members: number };
}

export interface TeamDetail extends TeamItem {
  members: Array<{
    id: string;
    employeeId: string;
    roleInTeam: string;
    joinedAt: string;
    leftAt?: string | null;
    isActive: boolean;
    employee: {
      id: string;
      employeeCode: string;
      firstName: string;
      lastName: string;
      workEmail: string;
      employmentStatus: EmploymentStatus;
      designation?: { id: string; title: string } | null;
    };
  }>;
  fromTransfers?: Array<{
    id: string;
    effectiveDate: string;
    reason: string;
    status: TransferStatus;
    employee: { id: string; employeeCode: string; firstName: string; lastName: string };
    toTeam?: { id: string; name: string; code: string } | null;
  }>;
  toTransfers?: Array<{
    id: string;
    effectiveDate: string;
    reason: string;
    status: TransferStatus;
    employee: { id: string; employeeCode: string; firstName: string; lastName: string };
    fromTeam?: { id: string; name: string; code: string } | null;
  }>;
}

export interface EmployeeTransferItem {
  id: string;
  employeeId: string;
  effectiveDate: string;
  reason: string;
  status: TransferStatus;
  reviewComment?: string | null;
  createdAt: string;
  employee: {
    id: string;
    employeeCode: string;
    firstName: string;
    lastName: string;
  };
  fromBranch?: { id: string; name: string; code: string } | null;
  toBranch?: { id: string; name: string; code: string } | null;
  fromDepartment?: { id: string; name: string; code: string } | null;
  toDepartment?: { id: string; name: string; code: string } | null;
  fromTeam?: { id: string; name: string; code: string } | null;
  toTeam?: { id: string; name: string; code: string } | null;
  fromDesignation?: { id: string; title: string; code: string } | null;
  toDesignation?: { id: string; title: string; code: string } | null;
  fromManager?: {
    id: string;
    employeeCode: string;
    firstName: string;
    lastName: string;
  } | null;
  toManager?: {
    id: string;
    employeeCode: string;
    firstName: string;
    lastName: string;
  } | null;
}

export interface OrgChartData {
  company: {
    id: string;
    name: string;
    code: string;
    city?: string | null;
    country?: string | null;
  };
  branches: Array<{
    id: string;
    name: string;
    code: string;
    city?: string | null;
    country?: string | null;
    isHeadquarters: boolean;
    managerEmployee?: {
      id: string;
      employeeCode: string;
      firstName: string;
      lastName: string;
      designation?: { title: string } | null;
    } | null;
  }>;
  departments: Array<{
    id: string;
    name: string;
    code: string;
    branchId?: string | null;
    parentDepartmentId?: string | null;
    headEmployee?: {
      id: string;
      employeeCode: string;
      firstName: string;
      lastName: string;
      designation?: { title: string } | null;
    } | null;
  }>;
  teams: Array<{
    id: string;
    name: string;
    code: string;
    branchId?: string | null;
    departmentId: string;
    leaderEmployee?: {
      id: string;
      employeeCode: string;
      firstName: string;
      lastName: string;
      designation?: { title: string } | null;
    } | null;
  }>;
  employees: Array<{
    id: string;
    employeeCode: string;
    firstName: string;
    lastName: string;
    workEmail: string;
    workLocation?: string | null;
    employmentStatus: EmploymentStatus;
    branchId?: string | null;
    departmentId?: string | null;
    designation?: { id: string; title: string; level: number } | null;
    managers: Array<{
      reportingType: ReportingType;
      manager: {
        id: string;
        employeeCode: string;
        firstName: string;
        lastName: string;
      };
    }>;
    teamMemberships: Array<{ teamId: string; roleInTeam: string }>;
  }>;
}

export interface OrgDashboardData {
  company: CompanyProfileItem;
  summary: {
    totalBranches: number;
    totalDepartments: number;
    totalTeams: number;
    totalDesignations: number;
    totalCostCenters: number;
  };
  branchDistribution: Array<{ name: string; code: string; employees: number }>;
  departmentDistribution: Array<{ name: string; code: string; employees: number }>;
  teamDistribution: Array<{ name: string; code: string; members: number }>;
  recentTransfers: EmployeeTransferItem[];
}

export interface PayrollDashboardData {
  currentMonthKey: string;
  summary: {
    eligibleEmployees: number;
    totalGrossSalary: number;
    totalDeductions: number;
    totalNetSalary: number;
    employeesWithErrors: number;
    pendingProcessing: number;
    pendingApproval: number;
    approvedRuns: number;
    finalizedRuns: number;
  };
  monthlyExpenseTrend: Array<{
    monthKey: string;
    gross: number;
    net: number;
    deductions: number;
  }>;
  departmentDistribution: Array<{
    department: string;
    netSalary: number;
  }>;
  recentRuns: PayrollRunItem[];
}

// =============================================================================
// PHASE 7: PROJECT & TASK MANAGEMENT TYPES
// =============================================================================

export type ProjectStatus =
  | "PLANNING"
  | "NOT_STARTED"
  | "IN_PROGRESS"
  | "ON_HOLD"
  | "COMPLETED"
  | "CANCELLED";

export type ProjectPriority = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";

export type TaskStatus =
  | "BACKLOG"
  | "TO_DO"
  | "IN_PROGRESS"
  | "IN_REVIEW"
  | "BLOCKED"
  | "COMPLETED"
  | "CANCELLED";

export type TaskPriority = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";

export interface ProjectMemberItem {
  id: string;
  projectId: string;
  employeeId: string;
  role: string;
  allocationPercentage: number;
  startDate: string;
  endDate?: string | null;
  isActive: boolean;
  removedAt?: string | null;
  employee: {
    id: string;
    firstName: string;
    lastName: string;
    employeeCode: string;
    department?: { id: string; name: string } | null;
    designation?: { id: string; title: string } | null;
  };
}

export interface ProjectItem {
  id: string;
  companyId: string;
  departmentId?: string | null;
  managerId?: string | null;
  code: string;
  name: string;
  description?: string | null;
  objectives?: string | null;
  deliverables?: string | null;
  status: ProjectStatus;
  priority: ProjectPriority;
  startDate?: string | null;
  endDate?: string | null;
  budget?: string | number | null;
  isActive: boolean;
  isArchived: boolean;
  createdAt: string;
  updatedAt: string;
  department?: { id: string; name: string; code: string } | null;
  manager?: {
    id: string;
    firstName: string;
    lastName: string;
    employeeCode: string;
  } | null;
  members?: ProjectMemberItem[];
  tasks?: TaskItem[];
  _count?: {
    members: number;
    tasks: number;
  };
}

export interface TaskCommentItem {
  id: string;
  taskId: string;
  authorId: string;
  parentCommentId?: string | null;
  content: string;
  isEdited: boolean;
  createdAt: string;
  updatedAt: string;
  author: {
    id: string;
    firstName: string;
    lastName: string;
    employeeCode: string;
  };
  replies?: TaskCommentItem[];
}

export interface TaskActivityItem {
  id: string;
  taskId: string;
  action: string;
  field?: string | null;
  oldValue?: string | null;
  newValue?: string | null;
  summary: string;
  createdAt: string;
  actor?: {
    id: string;
    firstName: string;
    lastName: string;
    employeeCode: string;
  } | null;
}

export interface TaskItem {
  id: string;
  companyId: string;
  projectId: string;
  parentTaskId?: string | null;
  taskKey: string;
  title: string;
  description?: string | null;
  category?: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  startDate?: string | null;
  dueDate?: string | null;
  completedAt?: string | null;
  estimatedHours?: string | number | null;
  actualHours: string | number;
  createdAt: string;
  updatedAt: string;
  project?: { id: string; code: string; name: string; managerId?: string | null };
  parentTask?: { id: string; taskKey: string; title: string } | null;
  assignees?: Array<{
    id: string;
    employeeId: string;
    employee: {
      id: string;
      firstName: string;
      lastName: string;
      employeeCode: string;
    };
  }>;
  subtasks?: TaskItem[];
  dependencies?: Array<{
    id: string;
    type: string;
    dependsOnTask: { id: string; taskKey: string; title: string; status: TaskStatus };
  }>;
  dependents?: Array<{
    id: string;
    type: string;
    task: { id: string; taskKey: string; title: string; status: TaskStatus };
  }>;
  comments?: TaskCommentItem[];
  activities?: TaskActivityItem[];
  attachments?: Array<{
    id: string;
    fileName: string;
    fileUrl: string;
    mimeType?: string | null;
    createdAt: string;
  }>;
  labels?: Array<{ id: string; name: string; color: string }>;
  _count?: {
    subtasks: number;
    comments: number;
    dependencies: number;
  };
}

export interface ProjectDashboardData {
  totalProjects: number;
  activeProjects: number;
  completedProjects: number;
  totalTasks: number;
  completedTasks: number;
  overdueTasks: number;
  totalEstimatedHours: number;
  totalActualHours: number;
  projectsByStatus: Record<string, number>;
  tasksByStatus: Record<string, number>;
}

export interface ProjectAnalyticsData {
  project: {
    id: string;
    code: string;
    name: string;
    status: ProjectStatus;
    budget?: string | number | null;
  };
  activeMembers: number;
  totalTasks: number;
  completedTasks: number;
  completionRate: number;
  overdueTasks: number;
  estimatedHours: number;
  actualHours: number;
  byStatus: Record<string, number>;
  byPriority: Record<string, number>;
}

export interface EmployeeWorkloadItem {
  employeeId: string;
  employeeCode: string;
  name: string;
  department: string | null;
  designation: string | null;
  totalAllocationPercentage: number;
  activeProjectCount: number;
  activeTaskCount: number;
  overdueTaskCount: number;
  estimatedHours: number;
}

// =============================================================================
// PHASE 8: TIMESHEET MANAGEMENT TYPES
// =============================================================================

export type TimesheetStatus =
  | "DRAFT"
  | "SUBMITTED"
  | "APPROVED"
  | "REJECTED"
  | "CORRECTION_REQUESTED";

export type TimeSessionStatus = "RUNNING" | "PAUSED" | "COMPLETED" | "CANCELLED";

export interface TimesheetPolicyItem {
  id: string;
  dailyMaxHours: string | number;
  weeklyTargetHours: string | number;
  weeklyMaxHours: string | number;
  overtimeThresholdDaily: string | number;
  allowFutureEntries: boolean;
  requireTaskSelection: boolean;
  allowHolidayLogging: boolean;
}

export interface TimesheetEntryItem {
  id: string;
  timesheetId?: string | null;
  employeeId: string;
  projectId: string;
  taskId?: string | null;
  workDate: string;
  startTime: string;
  endTime: string;
  breakMinutes: number;
  totalHours: string | number;
  isOvertime: boolean;
  isBillable: boolean;
  source: string;
  description?: string | null;
  status: TimesheetStatus;
  project?: { id: string; code: string; name: string };
  task?: { id: string; taskKey: string; title: string } | null;
  employee?: {
    id: string;
    firstName: string;
    lastName: string;
    employeeCode: string;
  };
}



export interface InterviewItem {
  id: string;
  roundName: string;
  type: string;
  status: string;
  scheduledAt: string;
  durationMins: number;
  meetingLink?: string | null;
  application: {
    candidate: { id: string; firstName: string; lastName: string };
    jobOpening: { id: string; code: string; title: string };
  };
}

export interface JobOfferItem {
  id: string;
  version: number;
  designation: string;
  offeredSalary: string | number;
  joiningDate: string;
  status: string;
  candidate: {
    id: string;
    firstName: string;
    lastName: string;
    hiredEmployeeId?: string | null;
  };
  jobOpening: { id: string; code: string; title: string };
}

export interface TimesheetItem {
  id: string;
  employeeId: string;
  periodType: "DAILY" | "WEEKLY";
  periodStart: string;
  periodEnd: string;
  status: TimesheetStatus;
  totalHours: string | number;
  overtimeHours: string | number;
  submittedAt?: string | null;
  approvedAt?: string | null;
  rejectionReason?: string | null;
  employee?: {
    id: string;
    firstName: string;
    lastName: string;
    employeeCode: string;
  };
  entries?: TimesheetEntryItem[];
  approvals?: Array<{
    id: string;
    action: TimesheetStatus;
    comment?: string | null;
    createdAt: string;
    reviewer?: { id: string; firstName: string; lastName: string } | null;
  }>;
  _count?: { entries: number };
}

export interface TimeSessionItem {
  id: string;
  projectId: string;
  taskId?: string | null;
  description?: string | null;
  status: TimeSessionStatus;
  startedAt: string;
  lastResumedAt?: string | null;
  pausedAt?: string | null;
  elapsedSeconds: number;
  project?: { id: string; code: string; name: string };
  task?: { id: string; taskKey: string; title: string } | null;
}

export interface TimesheetDashboardData {
  totalLoggedHours: number;
  approvedHours: number;
  overtimeHours: number;
  pendingApprovals: number;
  approvedTimesheets: number;
  rejectedTimesheets: number;
}

export interface AttendanceReconciliationItem {
  employeeId: string;
  employeeName: string;
  employeeCode: string;
  date: string;
  attendanceHours: number;
  timesheetHours: number;
  discrepancy: number;
  status: string;
}

// =============================================================================
// PHASE 9: PERFORMANCE MANAGEMENT TYPES
// =============================================================================

export type PerformanceCycleStatus =
  | "DRAFT"
  | "ACTIVE"
  | "PAUSED"
  | "COMPLETED"
  | "ARCHIVED";

export type PerformanceReviewStatus =
  | "NOT_STARTED"
  | "SELF_ASSESSMENT_DRAFT"
  | "SELF_ASSESSMENT_SUBMITTED"
  | "MANAGER_REVIEW_PENDING"
  | "HR_REVIEW_PENDING"
  | "RETURNED_FOR_CORRECTION"
  | "COMPLETED";

export type GoalStatus =
  | "NOT_STARTED"
  | "IN_PROGRESS"
  | "COMPLETED"
  | "DELAYED"
  | "CANCELLED";

export interface PerformanceDashboardData {
  activeCycles: number;
  totalReviews: number;
  pendingSelfAssessments: number;
  pendingManagerReviews: number;
  completedReviews: number;
  averageScore: number;
  totalGoals: number;
  completedGoals: number;
}

export interface PerformanceCycleItem {
  id: string;
  name: string;
  description?: string | null;
  frequency: string;
  status: PerformanceCycleStatus;
  startDate: string;
  endDate: string;
  goalWeight: number;
  kpiWeight: number;
  competencyWeight: number;
  _count?: { reviews: number; goals: number };
}

export interface PerformanceGoalItem {
  id: string;
  title: string;
  description?: string | null;
  priority: string;
  progressPercent: number;
  status: GoalStatus;
  deadline?: string | null;
  employee?: {
    id: string;
    firstName: string;
    lastName: string;
    employeeCode: string;
  };
  cycle?: { id: string; name: string } | null;
}

export interface KPIItem {
  id: string;
  name: string;
  category: string;
  unit: string;
  targetValue: string | number;
  weightage: number;
}

export interface PerformanceReviewItem {
  id: string;
  cycleId: string;
  employeeId: string;
  status: PerformanceReviewStatus;
  selfRating?: string | number | null;
  selfAchievements?: string | null;
  managerRating?: string | number | null;
  managerFeedback?: string | null;
  overallScore?: string | number | null;
  ratingLabel?: string | null;
  cycle?: { id: string; name: string; status: PerformanceCycleStatus };
  employee?: {
    id: string;
    firstName: string;
    lastName: string;
    employeeCode: string;
  };
}



export interface InterviewItem {
  id: string;
  roundName: string;
  type: string;
  status: string;
  scheduledAt: string;
  durationMins: number;
  meetingLink?: string | null;
  application: {
    candidate: { id: string; firstName: string; lastName: string };
    jobOpening: { id: string; code: string; title: string };
  };
}

export interface JobOfferItem {
  id: string;
  version: number;
  designation: string;
  offeredSalary: string | number;
  joiningDate: string;
  status: string;
  candidate: {
    id: string;
    firstName: string;
    lastName: string;
    hiredEmployeeId?: string | null;
  };
  jobOpening: { id: string; code: string; title: string };
}

export interface FeedbackRequestItem {
  id: string;
  title: string;
  isAnonymous: boolean;
  deadline?: string | null;
  subject: {
    id: string;
    firstName: string;
    lastName: string;
    employeeCode: string;
  };
  responses: Array<{
    id: string;
    rating: number;
    strengths: string;
    improvements: string;
    reviewer?: { id: string; firstName: string; lastName: string } | null;
  }>;
}

export interface PIPItem {
  id: string;
  title: string;
  concerns: string;
  objectives: string;
  status: "ACTIVE" | "EXTENDED" | "SUCCESSFUL" | "CLOSED";
  startDate: string;
  endDate: string;
  employee?: {
    id: string;
    firstName: string;
    lastName: string;
    employeeCode: string;
  };
}



export interface InterviewItem {
  id: string;
  roundName: string;
  type: string;
  status: string;
  scheduledAt: string;
  durationMins: number;
  meetingLink?: string | null;
  application: {
    candidate: { id: string; firstName: string; lastName: string };
    jobOpening: { id: string; code: string; title: string };
  };
}

export interface JobOfferItem {
  id: string;
  version: number;
  designation: string;
  offeredSalary: string | number;
  joiningDate: string;
  status: string;
  candidate: {
    id: string;
    firstName: string;
    lastName: string;
    hiredEmployeeId?: string | null;
  };
  jobOpening: { id: string; code: string; title: string };
}

// =============================================================================
// PHASE 10: RECRUITMENT MANAGEMENT TYPES
// =============================================================================

export type JobOpeningStatus =
  | "DRAFT"
  | "PENDING_APPROVAL"
  | "OPEN"
  | "ON_HOLD"
  | "CLOSED"
  | "ARCHIVED";

export type ApplicationStage =
  | "APPLIED"
  | "SCREENING"
  | "SHORTLISTED"
  | "INTERVIEW"
  | "ASSESSMENT"
  | "SELECTED"
  | "OFFER_RELEASED"
  | "OFFER_ACCEPTED"
  | "HIRED"
  | "REJECTED"
  | "WITHDRAWN";

export interface RecruitmentDashboardData {
  totalOpenings: number;
  activeOpenings: number;
  draftOpenings: number;
  totalCandidates: number;
  totalApplications: number;
  shortlisted: number;
  interviewsScheduled: number;
  offersReleased: number;
  offersAccepted: number;
  hired: number;
}

export interface JobOpeningItem {
  id: string;
  code: string;
  title: string;
  description?: string | null;
  employmentType: string;
  vacancies: number;
  minExperience: number;
  location?: string | null;
  status: JobOpeningStatus;
  deadline?: string | null;
  _count?: { applications: number };
}

export interface CandidateItem {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string | null;
  location?: string | null;
  totalExperience: string | number;
  source: string;
  hiredEmployeeId?: string | null;
  _count?: { applications: number };
}

export interface CandidateApplicationItem {
  id: string;
  jobOpeningId: string;
  candidateId: string;
  stage: ApplicationStage;
  appliedAt: string;
  candidate: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
    totalExperience: string | number;
  };
  jobOpening: { id: string; code: string; title: string };
}

export interface InterviewItem {
  id: string;
  roundName: string;
  type: string;
  status: string;
  scheduledAt: string;
  durationMins: number;
  meetingLink?: string | null;
  application: {
    candidate: { id: string; firstName: string; lastName: string };
    jobOpening: { id: string; code: string; title: string };
  };
}

export interface JobOfferItem {
  id: string;
  version: number;
  designation: string;
  offeredSalary: string | number;
  joiningDate: string;
  status: string;
  candidate: {
    id: string;
    firstName: string;
    lastName: string;
    hiredEmployeeId?: string | null;
  };
  jobOpening: { id: string; code: string; title: string };
}

// =============================================================================
// PHASE 11: EMPLOYEE ONBOARDING MANAGEMENT TYPES
// =============================================================================

export type OnboardingStatus =
  | "NOT_STARTED"
  | "IN_PROGRESS"
  | "PENDING_APPROVAL"
  | "COMPLETED"
  | "DELAYED";

export type OnboardingDocStatus =
  | "PENDING"
  | "SUBMITTED"
  | "UNDER_REVIEW"
  | "VERIFIED"
  | "REJECTED"
  | "RESUBMISSION_REQUIRED";

export interface OnboardingDashboardData {
  totalOnboarding: number;
  inProgress: number;
  completed: number;
  awaitingActivation: number;
  pendingTasks: number;
  pendingDocs: number;
}

export interface OnboardingTaskItem {
  id: string;
  title: string;
  ownerRole: string;
  isMandatory: boolean;
  isCompleted: boolean;
}

export interface OnboardingDocumentItem {
  id: string;
  category: string;
  fileName?: string | null;
  status: OnboardingDocStatus;
  isMandatory: boolean;
  rejectionReason?: string | null;
}

export interface PolicyAcknowledgmentItem {
  id: string;
  policyName: string;
  version: string;
  acknowledged: boolean;
}

export interface EmployeeOnboardingItem {
  id: string;
  employeeId: string;
  status: OnboardingStatus;
  startDate: string;
  progressPercent: number;
  activatedAt?: string | null;
  employee: {
    id: string;
    employeeCode: string;
    firstName: string;
    lastName: string;
    workEmail: string;
    department?: { name: string } | null;
    designation?: { title: string } | null;
  };
  tasks?: OnboardingTaskItem[];
  documents?: OnboardingDocumentItem[];
  policies?: PolicyAcknowledgmentItem[];
}

// =============================================================================
// PHASE 12: ASSET MANAGEMENT TYPES
// =============================================================================

export interface AssetDashboardData {
  totalAssets: number;
  available: number;
  allocated: number;
  underMaintenance: number;
  damaged: number;
  retired: number;
  pendingRequests: number;
  totalLicenses: number;
}

export interface AssetCategoryItem {
  id: string;
  name: string;
  description?: string | null;
  _count?: { assets: number };
}

export interface AssetItem {
  id: string;
  assetCode: string;
  name: string;
  serialNumber?: string | null;
  manufacturer?: string | null;
  model?: string | null;
  status: string;
  condition: string;
  category?: { id: string; name: string };
  allocations?: Array<{
    id: string;
    employee: {
      id: string;
      firstName: string;
      lastName: string;
      employeeCode: string;
    };
  }>;
}

export interface AssetRequestItem {
  id: string;
  assetType: string;
  justification: string;
  status: string;
  createdAt: string;
  employee?: {
    id: string;
    firstName: string;
    lastName: string;
    employeeCode: string;
  };
}

// =============================================================================
// PHASE 13: EXPENSE MANAGEMENT TYPES
// =============================================================================

export interface ExpenseDashboardData {
  totalExpenses: number;
  pendingAmount: number;
  approvedAmount: number;
  rejectedAmount: number;
  reimbursedAmount: number;
  outstandingAmount: number;
  totalClaims: number;
}

export interface ExpenseCategoryItem {
  id: string;
  name: string;
  description?: string | null;
  maxLimit?: string | number | null;
  receiptRequired: boolean;
  isReimbursable: boolean;
}

export interface ExpenseClaimItem {
  id: string;
  claimNumber: string;
  title: string;
  totalAmount: string | number;
  reimbursedAmount: string | number;
  status: string;
  hasPolicyWarning: boolean;
  policyWarningMsg?: string | null;
  createdAt: string;
  employee?: {
    id: string;
    firstName: string;
    lastName: string;
    employeeCode: string;
  };
}

// =============================================================================
// PHASE 14: DOCUMENTS & CERTIFICATES TYPES
// =============================================================================

export interface DocumentsDashboardData {
  totalEmployeeDocs: number;
  pendingVerification: number;
  verified: number;
  rejected: number;
  expiringSoon: number;
  companyDocs: number;
  certificates: number;
}

export interface DocumentCategoryItem {
  id: string;
  name: string;
  hasExpiry: boolean;
}

export interface EmployeeDocumentItem {
  id: string;
  title: string;
  fileName: string;
  status: string;
  expiryDate?: string | null;
  category?: { id: string; name: string };
  employee?: {
    id: string;
    firstName: string;
    lastName: string;
    employeeCode: string;
  };
}

export interface CompanyDocumentItem {
  id: string;
  title: string;
  category: string;
  version: number;
  requiresAck: boolean;
  _count?: { acknowledgements: number };
}

export interface IssuedCertificateItem {
  id: string;
  certificateType: string;
  referenceNumber: string;
  issueDate: string;
  employee?: {
    id: string;
    firstName: string;
    lastName: string;
    employeeCode: string;
  };
}

// =============================================================================
// PHASE 15: ANNOUNCEMENTS & NOTIFICATIONS TYPES
// =============================================================================

export interface AnnouncementDashboardData {
  total: number;
  published: number;
  draft: number;
  scheduled: number;
  expired: number;
  totalReads: number;
  totalAcks: number;
}

export interface AnnouncementItem {
  id: string;
  title: string;
  content: string;
  priority: "LOW" | "NORMAL" | "HIGH" | "URGENT";
  status: string;
  requiresAck: boolean;
  createdAt: string;
  category?: { id: string; name: string } | null;
  _count?: { reads: number; acknowledgements: number };
  reads?: Array<{ id: string }>;
  acknowledgements?: Array<{ id: string }>;
}

// =============================================================================
// PHASE 16: HOLIDAY & COMPANY CALENDAR TYPES
// =============================================================================

export interface CalendarHolidayItem {
  id: string;
  name: string;
  date: string;
  isOptional: boolean;
}

export interface CompanyEventItem {
  id: string;
  title: string;
  category: string;
  startAt: string;
  endAt: string;
  location?: string | null;
  requiresRegistration: boolean;
  maxParticipants?: number | null;
  _count?: { registrations: number };
}

export interface CalendarDashboardData {
  totalHolidays: number;
  optionalHolidays: number;
  upcomingHolidaysCount: number;
  nextHoliday: CalendarHolidayItem | null;
  totalEvents: number;
  holidays: CalendarHolidayItem[];
  events: CompanyEventItem[];
}

// =============================================================================
// PHASE 17: REPORTS & AUDIT LOGS TYPES
// =============================================================================

export interface ReportsOverviewData {
  totalEmployees: number;
  activeEmployees: number;
  projects: number;
  tasks: number;
  timesheets: number;
  expenseClaimsCount: number;
  expenseTotalAmount: number;
  assets: number;
  activeJobOpenings: number;
  onboardings: number;
  auditLogsCount: number;
}

export interface SavedReportItem {
  id: string;
  name: string;
  category: string;
  createdAt: string;
}

// =============================================================================
// PHASE 18: RESIGNATION & EXIT MANAGEMENT TYPES
// =============================================================================

export interface ExitDashboardData {
  totalResignations: number;
  pendingApproval: number;
  servingNotice: number;
  completedExits: number;
  withdrawn: number;
}

export interface ExitClearanceTaskItem {
  id: string;
  department: string;
  title: string;
  status: "PENDING" | "IN_PROGRESS" | "COMPLETED" | "WAIVED";
}

export interface ResignationRequestItem {
  id: string;
  resignationDate: string;
  proposedLastDay: string;
  noticePeriodDays: number;
  reason: string;
  status: string;
  employee?: {
    id: string;
    firstName: string;
    lastName: string;
    employeeCode: string;
  };
  clearanceTasks?: ExitClearanceTaskItem[];
}
