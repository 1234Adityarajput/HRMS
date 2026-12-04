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
  city?: string | null;
  country?: string | null;
  isHeadquarters: boolean;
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
  isActive: boolean;
  branch?: { id: string; name: string; code: string } | null;
  parentDepartment?: { id: string; name: string; code: string } | null;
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
  };
}

export interface DepartmentDetail extends Omit<DepartmentSummary, "_count"> {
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
}

export interface DesignationSummary {
  id: string;
  title: string;
  code: string;
  level: number;
  description?: string | null;
  isActive: boolean;
  department?: { id: string; name: string; code: string } | null;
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
