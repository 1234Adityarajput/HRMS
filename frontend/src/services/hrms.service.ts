import {
  apiDownload,
  apiFormDataRequest,
  apiRequest,
  resolveBackendUrl,
} from "@/services/http-client";
import type {
  AttendanceBreakItem,
  AttendanceOverviewData,
  AttendancePolicyItem,
  AttendanceRecord,
  AttendanceReportData,
  AttendanceSummary,
  AttendanceTodayData,
  AuditLogItem,
  BonusItem,
  BranchDetail,
  BranchItem,
  CompanyProfileItem,
  CostCenterItem,
  DepartmentDetail,
  DepartmentSummary,
  DesignationDetail,
  DesignationSummary,
  EmployeeDetail,
  EmployeeLoanItem,
  EmployeePayrollItem,
  EmployeeSalaryAssignmentItem,
  EmployeeSalaryHistoryPayload,
  EmployeeSummary,
  EmployeeTransferItem,
  HolidayItem,
  IncentiveItem,
  LeaveApplicationItem,
  LeaveBalanceItem,
  LeaveBalanceTransactionItem,
  LeaveCalendarData,
  LeaveCancellationItem,
  LeaveDashboardData,
  LeavePolicyItem,
  LeavePreviewData,
  LeaveTypeItem,
  LoanRepaymentItem,
  ManagerAssignmentItem,
  NotificationsPayload,
  OrgChartData,
  OrgDashboardData,
  OvertimeRequestItem,
  OvertimeSummary,
  PayrollDashboardData,
  PayrollPaymentItem,
  PayrollPeriodItem,
  PayrollReportData,
  PayrollRunItem,
  PayslipItem,
  PermissionItem,
  RegularizationItem,
  RoleDashboardData,
  RoleWithPermissions,
  SalaryAdvanceItem,
  SalaryComponentItem,
  SalaryStructureItem,
  ShiftAssignmentItem,
  ShiftItem,
  ShiftType,
  StatutoryConfigurationItem,
  TaxDeclarationItem,
  TeamDetail,
  TeamItem,
} from "@/types/hrms";

function toQueryString(params: Record<string, string | number | boolean | undefined>) {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== "") {
      qs.set(k, String(v));
    }
  }
  const str = qs.toString();
  return str ? `?${str}` : "";
}

// Dashboard
export async function fetchRoleDashboard(cookieHeader?: string) {
  return apiRequest<RoleDashboardData>("/api/dashboard", {
    method: "GET",
    cookieHeader,
  });
}

// Branches
export async function fetchBranches() {
  return apiRequest<BranchItem[]>("/api/branches", { method: "GET" });
}

// Employees
export async function fetchEmployees(params: {
  page?: number;
  pageSize?: number;
  search?: string;
  departmentId?: string;
  designationId?: string;
  managerId?: string;
  status?: string;
  isActive?: boolean;
  sortBy?: string;
  sortOrder?: "asc" | "desc";
}) {
  return apiRequest<EmployeeSummary[]>(
    `/api/employees${toQueryString(params)}`,
    { method: "GET" }
  );
}

export async function fetchEmployeeDetail(id: string) {
  return apiRequest<EmployeeDetail>(`/api/employees/${id}`, {
    method: "GET",
  });
}

export async function fetchOwnProfile() {
  return apiRequest<EmployeeDetail>("/api/employees/me", { method: "GET" });
}

export async function updateOwnProfile(payload: Record<string, unknown>) {
  return apiRequest<EmployeeDetail>("/api/employees/me", {
    method: "PATCH",
    body: payload,
  });
}

export async function createEmployee(payload: Record<string, unknown>) {
  return apiRequest<EmployeeDetail>("/api/employees", {
    method: "POST",
    body: payload,
  });
}

export async function updateEmployee(
  id: string,
  payload: Record<string, unknown>
) {
  return apiRequest<EmployeeDetail>(`/api/employees/${id}`, {
    method: "PUT",
    body: payload,
  });
}

export async function updateEmployeeStatus(
  id: string,
  payload: {
    employmentStatus: string;
    isActive: boolean;
    reason?: string;
  }
) {
  return apiRequest<EmployeeDetail>(`/api/employees/${id}/status`, {
    method: "PATCH",
    body: payload,
  });
}

export async function uploadEmployeePhoto(employeeId: string, file: File) {
  const formData = new FormData();
  formData.append("file", file);

  const response = await fetch(
    resolveBackendUrl(`/api/employees/${employeeId}/photo`),
    {
      method: "POST",
      credentials: "include",
      body: formData,
    }
  );
  return (await response.json()) as {
    success: boolean;
    data?: { avatarUrl: string };
    error?: { code: string; message: string };
  };
}

// Departments
export async function fetchDepartments(params: {
  page?: number;
  pageSize?: number;
  search?: string;
  isActive?: boolean;
}) {
  return apiRequest<DepartmentSummary[]>(
    `/api/departments${toQueryString(params)}`,
    { method: "GET" }
  );
}

export async function fetchDepartmentDetail(id: string) {
  return apiRequest<DepartmentDetail>(`/api/departments/${id}`, {
    method: "GET",
  });
}

export async function createDepartment(payload: Record<string, unknown>) {
  return apiRequest<DepartmentDetail>("/api/departments", {
    method: "POST",
    body: payload,
  });
}

export async function updateDepartment(
  id: string,
  payload: Record<string, unknown>
) {
  return apiRequest<DepartmentDetail>(`/api/departments/${id}`, {
    method: "PUT",
    body: payload,
  });
}

export async function updateDepartmentStatus(id: string, isActive: boolean) {
  return apiRequest<DepartmentDetail>(`/api/departments/${id}/status`, {
    method: "PATCH",
    body: { isActive },
  });
}

// Designations
export async function fetchDesignations(params: {
  page?: number;
  pageSize?: number;
  search?: string;
  departmentId?: string;
  isActive?: boolean;
}) {
  return apiRequest<DesignationSummary[]>(
    `/api/designations${toQueryString(params)}`,
    { method: "GET" }
  );
}

export async function fetchDesignationDetail(id: string) {
  return apiRequest<DesignationDetail>(`/api/designations/${id}`, {
    method: "GET",
  });
}

export async function createDesignation(payload: Record<string, unknown>) {
  return apiRequest<DesignationDetail>("/api/designations", {
    method: "POST",
    body: payload,
  });
}

export async function updateDesignation(
  id: string,
  payload: Record<string, unknown>
) {
  return apiRequest<DesignationDetail>(`/api/designations/${id}`, {
    method: "PUT",
    body: payload,
  });
}

export async function updateDesignationStatus(id: string, isActive: boolean) {
  return apiRequest<DesignationDetail>(`/api/designations/${id}/status`, {
    method: "PATCH",
    body: { isActive },
  });
}

// Manager Assignments
export async function fetchManagerTeam(
  managerId?: string,
  includeHistory?: boolean
) {
  return apiRequest<ManagerAssignmentItem[]>(
    `/api/managers/team${toQueryString({ managerId, includeHistory })}`,
    { method: "GET" }
  );
}

export async function assignManager(payload: {
  employeeId: string;
  managerId: string;
  reportingType: string;
}) {
  return apiRequest<ManagerAssignmentItem>("/api/managers/assignments", {
    method: "POST",
    body: payload,
  });
}

export async function updateManagerAssignment(
  id: string,
  payload: {
    managerId: string;
    reportingType: string;
    isActive: boolean;
  }
) {
  return apiRequest<ManagerAssignmentItem>(`/api/managers/assignments/${id}`, {
    method: "PUT",
    body: payload,
  });
}

// Roles & Permissions
export async function fetchRolesAndPermissions() {
  return apiRequest<{
    roles: RoleWithPermissions[];
    allPermissions: PermissionItem[];
  }>("/api/roles", { method: "GET" });
}

export async function updateRolePermissions(
  roleId: string,
  permissionCodes: string[]
) {
  return apiRequest<{
    roles: RoleWithPermissions[];
    allPermissions: PermissionItem[];
  }>(`/api/roles/${roleId}/permissions`, {
    method: "PUT",
    body: { permissionCodes },
  });
}

// Audit Logs
export async function fetchAuditLogs(params: {
  page?: number;
  pageSize?: number;
  search?: string;
  action?: string;
  entityType?: string;
}) {
  return apiRequest<AuditLogItem[]>(
    `/api/audit-logs${toQueryString(params)}`,
    { method: "GET" }
  );
}

// =============================================================================
// PHASE 3: ATTENDANCE, SHIFTS, REGULARIZATIONS, OVERTIME, REPORTS, NOTIFICATIONS
// =============================================================================

export async function fetchTodayAttendance(cookieHeader?: string) {
  return apiRequest<AttendanceTodayData>("/api/attendance/today", {
    method: "GET",
    cookieHeader,
  });
}

export async function checkInAttendance(notes?: string) {
  return apiRequest<AttendanceRecord>("/api/attendance/check-in", {
    method: "POST",
    body: { notes },
  });
}

export async function checkOutAttendance(notes?: string) {
  return apiRequest<AttendanceRecord>("/api/attendance/check-out", {
    method: "POST",
    body: { notes },
  });
}

export async function startAttendanceBreak(notes?: string) {
  return apiRequest<AttendanceBreakItem>("/api/attendance/breaks/start", {
    method: "POST",
    body: { notes },
  });
}

export async function endAttendanceBreak(notes?: string) {
  return apiRequest<AttendanceBreakItem>("/api/attendance/breaks/end", {
    method: "POST",
    body: { notes },
  });
}

export async function fetchBreakHistory(employeeId?: string) {
  return apiRequest<AttendanceBreakItem[]>(
    `/api/attendance/breaks/history${toQueryString({ employeeId })}`,
    { method: "GET" }
  );
}

export async function fetchAttendanceHistory(params: {
  page?: number;
  pageSize?: number;
  employeeId?: string;
  departmentId?: string;
  status?: string;
  startDate?: string;
  endDate?: string;
  month?: string;
  search?: string;
  sortBy?: string;
  sortOrder?: "asc" | "desc";
}) {
  return apiRequest<AttendanceRecord[]>(
    `/api/attendance/history${toQueryString(params)}`,
    { method: "GET" }
  );
}

export async function fetchAttendanceDetail(id: string) {
  return apiRequest<AttendanceRecord>(`/api/attendance/${id}`, {
    method: "GET",
  });
}

export async function fetchAttendanceSummary(params?: {
  employeeId?: string;
  month?: string;
}) {
  return apiRequest<AttendanceSummary>(
    `/api/attendance/summary${toQueryString(params ?? {})}`,
    { method: "GET" }
  );
}

export async function fetchAttendanceOverview(date?: string) {
  return apiRequest<AttendanceOverviewData>(
    `/api/attendance/overview${toQueryString({ date })}`,
    { method: "GET" }
  );
}

export async function createManualAttendance(body: {
  employeeId: string;
  attendanceDate: string;
  shiftId?: string | null;
  checkInTime?: string | null;
  checkOutTime?: string | null;
  status: string;
  totalBreakMinutes: number;
  reason: string;
}) {
  return apiRequest<AttendanceRecord>("/api/attendance/manual", {
    method: "POST",
    body,
  });
}

export async function fetchAttendancePolicyAndHolidays() {
  return apiRequest<{
    policy: AttendancePolicyItem;
    holidays: HolidayItem[];
  }>("/api/attendance/policy", { method: "GET" });
}

export async function updateAttendancePolicy(body: {
  timezone: string;
  defaultGracePeriodMinutes: number;
  halfDayThresholdMinutes: number;
  fullDayThresholdMinutes: number;
  overtimeMinMinutes: number;
  maxDailyBreakMinutes: number;
  weeklyOffDays: number[];
}) {
  return apiRequest<AttendancePolicyItem>("/api/attendance/policy", {
    method: "PUT",
    body,
  });
}

export async function createHoliday(body: {
  name: string;
  date: string;
  isOptional: boolean;
  description?: string;
}) {
  return apiRequest<HolidayItem>("/api/attendance/holidays", {
    method: "POST",
    body,
  });
}

export async function deleteHoliday(id: string) {
  return apiRequest<{ deleted: boolean; id: string }>(
    `/api/attendance/holidays/${id}`,
    { method: "DELETE" }
  );
}

// Shifts & Assignments
export async function fetchShifts(params: {
  page?: number;
  pageSize?: number;
  search?: string;
  shiftType?: ShiftType;
  isActive?: string;
  sortBy?: string;
  sortOrder?: "asc" | "desc";
}) {
  return apiRequest<ShiftItem[]>(`/api/shifts${toQueryString(params)}`, {
    method: "GET",
  });
}

export async function fetchShiftDetail(id: string) {
  return apiRequest<ShiftItem>(`/api/shifts/${id}`, { method: "GET" });
}

export async function createShift(body: Record<string, unknown>) {
  return apiRequest<ShiftItem>("/api/shifts", {
    method: "POST",
    body,
  });
}

export async function updateShift(id: string, body: Record<string, unknown>) {
  return apiRequest<ShiftItem>(`/api/shifts/${id}`, {
    method: "PUT",
    body,
  });
}

export async function toggleShiftStatus(id: string, isActive: boolean) {
  return apiRequest<ShiftItem>(`/api/shifts/${id}/status`, {
    method: "PATCH",
    body: { isActive },
  });
}

export async function deleteShift(id: string) {
  return apiRequest<{ deleted: boolean; id: string }>(`/api/shifts/${id}`, {
    method: "DELETE",
  });
}

export async function assignShift(body: {
  shiftId: string;
  employeeIds?: string[];
  departmentId?: string;
  effectiveFrom: string;
  notes?: string;
}) {
  return apiRequest<{
    assignedCount: number;
    assignments: ShiftAssignmentItem[];
  }>("/api/shifts/assignments", {
    method: "POST",
    body,
  });
}

export async function updateShiftAssignment(
  id: string,
  body: {
    shiftId: string;
    effectiveFrom: string;
    notes?: string;
  }
) {
  return apiRequest<ShiftAssignmentItem>(`/api/shifts/assignments/${id}`, {
    method: "PUT",
    body,
  });
}

export async function fetchEmployeeShift(employeeId?: string) {
  return apiRequest<{
    activeAssignment: ShiftAssignmentItem | null;
    history: ShiftAssignmentItem[];
  }>(`/api/shifts/employee${toQueryString({ employeeId })}`, {
    method: "GET",
  });
}

export async function fetchTeamShifts() {
  return apiRequest<ShiftAssignmentItem[]>("/api/shifts/team", {
    method: "GET",
  });
}

// Regularizations
export async function fetchRegularizations(params: {
  scope?: "self" | "team" | "all";
  status?: string;
  page?: number;
  pageSize?: number;
}) {
  return apiRequest<RegularizationItem[]>(
    `/api/regularizations${toQueryString(params)}`,
    { method: "GET" }
  );
}

export async function submitRegularization(params: {
  attendanceDate: string;
  requestedCheckIn?: string;
  requestedCheckOut?: string;
  reason: string;
  file?: File | null;
}) {
  if (params.file) {
    const fd = new FormData();
    fd.set("attendanceDate", params.attendanceDate);
    if (params.requestedCheckIn) fd.set("requestedCheckIn", params.requestedCheckIn);
    if (params.requestedCheckOut)
      fd.set("requestedCheckOut", params.requestedCheckOut);
    fd.set("reason", params.reason);
    fd.set("file", params.file);
    return apiFormDataRequest<RegularizationItem>("/api/regularizations", fd);
  }

  return apiRequest<RegularizationItem>("/api/regularizations", {
    method: "POST",
    body: {
      attendanceDate: params.attendanceDate,
      requestedCheckIn: params.requestedCheckIn,
      requestedCheckOut: params.requestedCheckOut,
      reason: params.reason,
    },
  });
}

export async function approveRegularization(id: string, comment?: string) {
  return apiRequest<RegularizationItem>(`/api/regularizations/${id}/approve`, {
    method: "POST",
    body: { comment },
  });
}

export async function rejectRegularization(id: string, comment?: string) {
  return apiRequest<RegularizationItem>(`/api/regularizations/${id}/reject`, {
    method: "POST",
    body: { comment },
  });
}

// Overtime
export async function fetchOvertimeRequests(params: {
  scope?: "self" | "team" | "all";
  status?: string;
  page?: number;
  pageSize?: number;
}) {
  return apiRequest<OvertimeRequestItem[]>(
    `/api/overtime${toQueryString(params)}`,
    { method: "GET" }
  );
}

export async function submitOvertimeRequest(body: {
  attendanceId: string;
  requestedMinutes: number;
  reason: string;
}) {
  return apiRequest<OvertimeRequestItem>("/api/overtime", {
    method: "POST",
    body,
  });
}

export async function approveOvertimeRequest(
  id: string,
  body: { approvedMinutes?: number; comment?: string }
) {
  return apiRequest<OvertimeRequestItem>(`/api/overtime/${id}/approve`, {
    method: "POST",
    body,
  });
}

export async function rejectOvertimeRequest(id: string, comment?: string) {
  return apiRequest<OvertimeRequestItem>(`/api/overtime/${id}/reject`, {
    method: "POST",
    body: { comment },
  });
}

export async function fetchOvertimeSummary(month?: string) {
  return apiRequest<OvertimeSummary>(
    `/api/overtime/summary${toQueryString({ month })}`,
    { method: "GET" }
  );
}

// Attendance Reports & Exports
export async function fetchAttendanceReport(params: {
  reportType: string;
  startDate?: string;
  endDate?: string;
  month?: string;
  departmentId?: string;
  employeeId?: string;
}) {
  return apiRequest<AttendanceReportData>(
    `/api/attendance/reports${toQueryString({ ...params, format: "json" })}`,
    { method: "GET" }
  );
}

export async function downloadAttendanceReport(params: {
  reportType: string;
  startDate?: string;
  endDate?: string;
  month?: string;
  departmentId?: string;
  employeeId?: string;
  format: "xlsx" | "pdf";
}) {
  const qs = toQueryString(params);
  return apiDownload(
    `/api/attendance/reports${qs}`,
    `hrms-${params.reportType}-report.${params.format}`
  );
}

// Notifications
export async function fetchNotifications() {
  return apiRequest<NotificationsPayload>("/api/notifications", {
    method: "GET",
  });
}

export async function markNotificationRead(id: string) {
  return apiRequest<NotificationsPayload>(`/api/notifications/${id}/read`, {
    method: "PATCH",
  });
}

export async function markAllNotificationsRead() {
  return apiRequest<NotificationsPayload>("/api/notifications", {
    method: "POST",
  });
}

// =============================================================================
// PHASE 4: LEAVE MANAGEMENT API CLIENT
// =============================================================================

export async function fetchLeaveTypes(params: {
  page?: number;
  pageSize?: number;
  search?: string;
  isActive?: string;
  isPaid?: string;
}) {
  return apiRequest<LeaveTypeItem[]>(
    `/api/leaves/types${toQueryString(params)}`,
    { method: "GET" }
  );
}

export async function seedStandardLeaveTypes() {
  return apiRequest<{ createdCount: number }>("/api/leaves/types/seed", {
    method: "POST",
  });
}

export async function createLeaveType(body: Record<string, unknown>) {
  return apiRequest<LeaveTypeItem>("/api/leaves/types", {
    method: "POST",
    body,
  });
}

export async function updateLeaveType(
  id: string,
  body: Record<string, unknown>
) {
  return apiRequest<LeaveTypeItem>(`/api/leaves/types/${id}`, {
    method: "PUT",
    body,
  });
}

export async function toggleLeaveTypeStatus(id: string, isActive: boolean) {
  return apiRequest<LeaveTypeItem>(`/api/leaves/types/${id}/status`, {
    method: "PATCH",
    body: { isActive },
  });
}

export async function fetchLeavePolicies() {
  return apiRequest<LeavePolicyItem[]>("/api/leaves/policies", {
    method: "GET",
  });
}

export async function createLeavePolicy(body: Record<string, unknown>) {
  return apiRequest<LeavePolicyItem>("/api/leaves/policies", {
    method: "POST",
    body,
  });
}

export async function updateLeavePolicy(
  id: string,
  body: Record<string, unknown>
) {
  return apiRequest<LeavePolicyItem>(`/api/leaves/policies/${id}`, {
    method: "PUT",
    body,
  });
}

export async function assignLeavePolicy(body: {
  policyId: string;
  employeeIds?: string[];
  departmentId?: string;
  effectiveFrom: string;
  effectiveTo?: string;
  notes?: string;
}) {
  return apiRequest<{ assignedCount: number }>(
    "/api/leaves/policies/assign",
    { method: "POST", body }
  );
}

export async function previewLeaveApplication(body: {
  leaveTypeId: string;
  startDate: string;
  endDate: string;
  isHalfDay: boolean;
}) {
  return apiRequest<LeavePreviewData>("/api/leaves/preview", {
    method: "POST",
    body,
  });
}

export async function submitLeaveApplication(params: {
  leaveTypeId: string;
  startDate: string;
  endDate: string;
  isHalfDay: boolean;
  halfDaySession?: string;
  reason: string;
  emergencyContact?: string;
  saveAsDraft?: boolean;
  file?: File | null;
}) {
  if (params.file) {
    const fd = new FormData();
    fd.set("leaveTypeId", params.leaveTypeId);
    fd.set("startDate", params.startDate);
    fd.set("endDate", params.endDate);
    fd.set("isHalfDay", String(params.isHalfDay));
    if (params.halfDaySession) fd.set("halfDaySession", params.halfDaySession);
    fd.set("reason", params.reason);
    if (params.emergencyContact)
      fd.set("emergencyContact", params.emergencyContact);
    if (params.saveAsDraft) fd.set("saveAsDraft", "true");
    fd.set("file", params.file);
    return apiFormDataRequest<LeaveApplicationItem>("/api/leaves", fd);
  }

  return apiRequest<LeaveApplicationItem>("/api/leaves", {
    method: "POST",
    body: {
      leaveTypeId: params.leaveTypeId,
      startDate: params.startDate,
      endDate: params.endDate,
      isHalfDay: params.isHalfDay,
      halfDaySession: params.halfDaySession,
      reason: params.reason,
      emergencyContact: params.emergencyContact,
      saveAsDraft: params.saveAsDraft,
    },
  });
}

export async function fetchLeaveApplications(params: {
  scope?: "self" | "team" | "all";
  page?: number;
  pageSize?: number;
  employeeId?: string;
  departmentId?: string;
  managerId?: string;
  leaveTypeId?: string;
  status?: string;
  startDate?: string;
  endDate?: string;
  search?: string;
  sortBy?: string;
  sortOrder?: "asc" | "desc";
}) {
  return apiRequest<LeaveApplicationItem[]>(
    `/api/leaves${toQueryString(params)}`,
    { method: "GET" }
  );
}

export async function fetchLeaveApplicationDetail(id: string) {
  return apiRequest<{
    application: LeaveApplicationItem;
    overlappingTeamLeaves: Array<{
      id: string;
      startDate: string;
      endDate: string;
      status: string;
      employee: {
        id: string;
        employeeCode: string;
        firstName: string;
        lastName: string;
      };
      leaveType: { name: string; code: string };
    }>;
  }>(`/api/leaves/${id}`, { method: "GET" });
}

export async function approveLeaveApplication(
  id: string,
  body?: { comment?: string; isOverride?: boolean }
) {
  return apiRequest<LeaveApplicationItem>(`/api/leaves/${id}/approve`, {
    method: "POST",
    body: body ?? {},
  });
}

export async function rejectLeaveApplication(
  id: string,
  body?: { comment?: string; isOverride?: boolean }
) {
  return apiRequest<LeaveApplicationItem>(`/api/leaves/${id}/reject`, {
    method: "POST",
    body: body ?? {},
  });
}

export async function reassignLeaveApprover(
  id: string,
  body: { approverEmployeeId: string; comment?: string }
) {
  return apiRequest<LeaveApplicationItem>(`/api/leaves/${id}/approver`, {
    method: "PATCH",
    body,
  });
}

export async function withdrawLeaveApplication(id: string) {
  return apiRequest<LeaveApplicationItem>(`/api/leaves/${id}/withdraw`, {
    method: "POST",
  });
}

export async function requestLeaveCancellation(id: string, reason: string) {
  return apiRequest<{ application: LeaveApplicationItem }>(
    `/api/leaves/${id}/cancel`,
    { method: "POST", body: { reason } }
  );
}

export async function fetchPendingLeaveCancellations() {
  return apiRequest<LeaveCancellationItem[]>("/api/leaves/cancellations", {
    method: "GET",
  });
}

export async function reviewLeaveCancellation(
  cancellationId: string,
  decision: "approve" | "reject",
  comment?: string
) {
  return apiRequest<LeaveApplicationItem>(
    `/api/leaves/cancellations/${cancellationId}/review`,
    { method: "POST", body: { decision, comment } }
  );
}

export async function fetchLeaveBalances(params?: {
  employeeId?: string;
  year?: number;
}) {
  return apiRequest<{
    year: number;
    employee: { id: string; employeeCode: string; name: string };
    policy: { id: string; name: string; code: string } | null;
    balances: LeaveBalanceItem[];
  }>(`/api/leaves/balances${toQueryString(params ?? {})}`, {
    method: "GET",
  });
}

export async function fetchLeaveBalanceLedger(params?: {
  employeeId?: string;
  leaveTypeId?: string;
  year?: number;
}) {
  return apiRequest<LeaveBalanceTransactionItem[]>(
    `/api/leaves/balances/ledger${toQueryString(params ?? {})}`,
    { method: "GET" }
  );
}

export async function adjustLeaveBalanceManually(body: {
  employeeId: string;
  leaveTypeId: string;
  year: number;
  transactionType: string;
  daysDelta: number;
  reason: string;
}) {
  return apiRequest<unknown>("/api/leaves/balances/adjust", {
    method: "POST",
    body,
  });
}

export async function fetchLeaveDashboard() {
  return apiRequest<LeaveDashboardData>("/api/leaves/dashboard", {
    method: "GET",
  });
}

export async function fetchLeaveCalendar(params?: {
  scope?: "self" | "team" | "company";
  startDate?: string;
  endDate?: string;
  departmentId?: string;
}) {
  return apiRequest<LeaveCalendarData>(
    `/api/leaves/calendar${toQueryString(params ?? {})}`,
    { method: "GET" }
  );
}

export async function fetchLeaveReport(params: {
  reportType: string;
  year?: number;
  month?: string;
  departmentId?: string;
  leaveTypeId?: string;
  employeeId?: string;
}) {
  return apiRequest<AttendanceReportData>(
    `/api/leaves/reports${toQueryString({ ...params, format: "json" })}`,
    { method: "GET" }
  );
}

export async function downloadLeaveReport(params: {
  reportType: string;
  year?: number;
  month?: string;
  departmentId?: string;
  leaveTypeId?: string;
  employeeId?: string;
  format: "xlsx" | "pdf";
}) {
  const qs = toQueryString(params);
  return apiDownload(
    `/api/leaves/reports${qs}`,
    `hrms-leave-${params.reportType}-report.${params.format}`
  );
}

// =============================================================================
// PHASE 5: PAYROLL & SALARY SERVICES
// =============================================================================

export async function fetchPayrollDashboard(params?: {
  monthKey?: string;
  financialYear?: string;
  departmentId?: string;
  status?: string;
}) {
  return apiRequest<PayrollDashboardData>(
    `/api/payroll/dashboard${toQueryString(params ?? {})}`,
    { method: "GET" }
  );
}

export async function fetchSalaryComponents() {
  return apiRequest<SalaryComponentItem[]>("/api/payroll/components", {
    method: "GET",
  });
}

export async function seedStandardSalaryComponents() {
  return apiRequest<{ createdCount: number }>("/api/payroll/components/seed", {
    method: "POST",
    body: {},
  });
}

export async function createSalaryComponent(body: Record<string, unknown>) {
  return apiRequest<SalaryComponentItem>("/api/payroll/components", {
    method: "POST",
    body,
  });
}

export async function updateSalaryComponent(
  id: string,
  body: Record<string, unknown>
) {
  return apiRequest<SalaryComponentItem>(`/api/payroll/components/${id}`, {
    method: "PUT",
    body,
  });
}

export async function fetchSalaryStructures() {
  return apiRequest<SalaryStructureItem[]>("/api/payroll/structures", {
    method: "GET",
  });
}

export async function createSalaryStructure(body: Record<string, unknown>) {
  return apiRequest<SalaryStructureItem>("/api/payroll/structures", {
    method: "POST",
    body,
  });
}

export async function updateSalaryStructure(
  id: string,
  body: Record<string, unknown>
) {
  return apiRequest<SalaryStructureItem>(`/api/payroll/structures/${id}`, {
    method: "PUT",
    body,
  });
}

export async function fetchAdminEmployeeSalaries() {
  return apiRequest<EmployeeSalaryAssignmentItem[]>("/api/payroll/salaries", {
    method: "GET",
  });
}

export async function assignEmployeeSalary(body: Record<string, unknown>) {
  return apiRequest<EmployeeSalaryAssignmentItem>(
    "/api/payroll/salaries/assign",
    { method: "POST", body }
  );
}

export async function reviseEmployeeSalary(body: Record<string, unknown>) {
  return apiRequest<unknown>("/api/payroll/salaries/revise", {
    method: "POST",
    body,
  });
}

export async function fetchEmployeeSalaryHistory(employeeId?: string) {
  return apiRequest<EmployeeSalaryHistoryPayload>(
    `/api/payroll/salaries/employee${toQueryString({ employeeId })}`,
    { method: "GET" }
  );
}

export async function updateEmployeePayrollProfile(
  employeeId: string,
  body: Record<string, unknown>
) {
  return apiRequest<unknown>(`/api/payroll/salaries/profile/${employeeId}`, {
    method: "PUT",
    body,
  });
}

export async function fetchStatutoryConfigurations() {
  return apiRequest<StatutoryConfigurationItem[]>("/api/payroll/statutory", {
    method: "GET",
  });
}

export async function saveStatutoryConfiguration(body: Record<string, unknown>) {
  return apiRequest<StatutoryConfigurationItem>("/api/payroll/statutory", {
    method: "POST",
    body,
  });
}

export async function fetchTaxDeclarations(params?: {
  employeeId?: string;
  financialYear?: string;
}) {
  return apiRequest<TaxDeclarationItem[]>(
    `/api/payroll/tax-declarations${toQueryString(params ?? {})}`,
    { method: "GET" }
  );
}

export async function upsertTaxDeclaration(body: Record<string, unknown>) {
  return apiRequest<TaxDeclarationItem>("/api/payroll/tax-declarations", {
    method: "PUT",
    body,
  });
}

export async function fetchBonuses(payMonth?: string) {
  return apiRequest<BonusItem[]>(
    `/api/payroll/bonuses${toQueryString({ payMonth })}`,
    { method: "GET" }
  );
}

export async function createBonus(body: Record<string, unknown>) {
  return apiRequest<BonusItem>("/api/payroll/bonuses", {
    method: "POST",
    body,
  });
}

export async function decideBonus(
  id: string,
  body: { decision: "approve" | "reject"; remarks?: string }
) {
  return apiRequest<BonusItem>(`/api/payroll/bonuses/${id}/decision`, {
    method: "POST",
    body,
  });
}

export async function fetchIncentives() {
  return apiRequest<IncentiveItem[]>("/api/payroll/incentives", {
    method: "GET",
  });
}

export async function createIncentive(body: Record<string, unknown>) {
  return apiRequest<IncentiveItem>("/api/payroll/incentives", {
    method: "POST",
    body,
  });
}

export async function decideIncentive(
  id: string,
  body: { decision: "approve" | "reject"; remarks?: string }
) {
  return apiRequest<IncentiveItem>(`/api/payroll/incentives/${id}/decision`, {
    method: "POST",
    body,
  });
}

export async function fetchAdvancesAndLoans(employeeId?: string) {
  return apiRequest<{
    advances: SalaryAdvanceItem[];
    loans: EmployeeLoanItem[];
    repayments: LoanRepaymentItem[];
  }>(`/api/payroll/advances${toQueryString({ employeeId })}`, {
    method: "GET",
  });
}

export async function requestSalaryAdvance(body: Record<string, unknown>) {
  return apiRequest<SalaryAdvanceItem>("/api/payroll/advances", {
    method: "POST",
    body,
  });
}

export async function decideSalaryAdvance(
  id: string,
  body: { decision: "approve" | "reject" | "disburse" | "close"; comment?: string }
) {
  return apiRequest<SalaryAdvanceItem>(`/api/payroll/advances/${id}/decision`, {
    method: "POST",
    body,
  });
}

export async function requestEmployeeLoan(body: Record<string, unknown>) {
  return apiRequest<EmployeeLoanItem>("/api/payroll/loans", {
    method: "POST",
    body,
  });
}

export async function decideEmployeeLoan(
  id: string,
  body: { decision: "approve" | "reject" | "disburse" | "close"; comment?: string }
) {
  return apiRequest<EmployeeLoanItem>(`/api/payroll/loans/${id}/decision`, {
    method: "POST",
    body,
  });
}

export async function fetchPayrollPeriods() {
  return apiRequest<PayrollPeriodItem[]>("/api/payroll/periods", {
    method: "GET",
  });
}

export async function createPayrollPeriod(body: Record<string, unknown>) {
  return apiRequest<PayrollPeriodItem>("/api/payroll/periods", {
    method: "POST",
    body,
  });
}

export async function fetchPayrollRuns() {
  return apiRequest<PayrollRunItem[]>("/api/payroll/runs", { method: "GET" });
}

export async function calculatePayrollRun(body: Record<string, unknown>) {
  return apiRequest<PayrollRunItem>("/api/payroll/runs/calculate", {
    method: "POST",
    body,
  });
}

export async function fetchPayrollRunDetail(runId: string) {
  return apiRequest<PayrollRunItem>(`/api/payroll/runs/${runId}`, {
    method: "GET",
  });
}

export async function fetchEmployeePayrollDetail(id: string) {
  return apiRequest<EmployeePayrollItem>(`/api/payroll/employee-payroll/${id}`, {
    method: "GET",
  });
}

export async function submitPayrollRun(runId: string, remarks?: string) {
  return apiRequest<PayrollRunItem>(`/api/payroll/runs/${runId}/submit`, {
    method: "POST",
    body: { remarks },
  });
}

export async function approvePayrollRun(runId: string, remarks?: string) {
  return apiRequest<PayrollRunItem>(`/api/payroll/runs/${runId}/approve`, {
    method: "POST",
    body: { remarks },
  });
}

export async function rejectPayrollRun(runId: string, remarks?: string) {
  return apiRequest<PayrollRunItem>(`/api/payroll/runs/${runId}/reject`, {
    method: "POST",
    body: { remarks },
  });
}

export async function finalizePayrollRun(runId: string, remarks?: string) {
  return apiRequest<PayrollRunItem>(`/api/payroll/runs/${runId}/finalize`, {
    method: "POST",
    body: { remarks },
  });
}

export async function fetchPayslips(employeeId?: string) {
  return apiRequest<PayslipItem[]>(
    `/api/payroll/payslips${toQueryString({ employeeId })}`,
    { method: "GET" }
  );
}

export async function fetchPayslipDetail(id: string) {
  return apiRequest<PayslipItem>(`/api/payroll/payslips/${id}`, {
    method: "GET",
  });
}

export async function downloadPayslipPdf(id: string, payslipNumber?: string) {
  return apiDownload(
    `/api/payroll/payslips/${id}/pdf`,
    `${payslipNumber ?? id}.pdf`
  );
}

export async function fetchPayrollPayments(payrollRunId?: string) {
  return apiRequest<PayrollPaymentItem[]>(
    `/api/payroll/payments${toQueryString({ payrollRunId })}`,
    { method: "GET" }
  );
}

export async function updatePayrollPaymentStatus(
  id: string,
  body: Record<string, unknown>
) {
  return apiRequest<PayrollPaymentItem>(`/api/payroll/payments/${id}`, {
    method: "PATCH",
    body,
  });
}

export async function downloadBankTransferSheet(
  payrollRunId: string,
  format: "csv" | "xlsx"
) {
  return apiDownload(
    `/api/payroll/payments/export${toQueryString({ payrollRunId, format })}`,
    `bank-transfer-${payrollRunId}.${format}`
  );
}

export async function fetchPayrollReport(params: {
  reportType: string;
  monthKey?: string;
  financialYear?: string;
  departmentId?: string;
  employeeId?: string;
}) {
  return apiRequest<PayrollReportData>(
    `/api/payroll/reports${toQueryString({ ...params, format: "json" })}`,
    { method: "GET" }
  );
}

export async function downloadPayrollReport(params: {
  reportType: string;
  monthKey?: string;
  financialYear?: string;
  departmentId?: string;
  employeeId?: string;
  format: "xlsx" | "pdf" | "csv";
}) {
  const qs = toQueryString(params);
  return apiDownload(
    `/api/payroll/reports${qs}`,
    `hrms-payroll-${params.reportType}-report.${params.format}`
  );
}

// =============================================================================
// PHASE 6: DEPARTMENT, BRANCH, TEAM, ORG CHART & TRANSFER SERVICES
// =============================================================================

export async function fetchCompanyProfile() {
  return apiRequest<CompanyProfileItem>("/api/company", { method: "GET" });
}

export async function updateCompanyProfile(body: Record<string, unknown>) {
  return apiRequest<CompanyProfileItem>("/api/company", {
    method: "PUT",
    body,
  });
}

export async function fetchBranchesFull(params?: {
  page?: number;
  pageSize?: number;
  search?: string;
  isActive?: boolean;
}) {
  return apiRequest<BranchItem[]>(
    `/api/branches${toQueryString({ ...(params ?? {}), full: true })}`,
    { method: "GET" }
  );
}

export async function fetchBranchDetail(id: string) {
  return apiRequest<BranchDetail>(`/api/branches/${id}`, { method: "GET" });
}

export async function createBranch(body: Record<string, unknown>) {
  return apiRequest<BranchItem>("/api/branches", {
    method: "POST",
    body,
  });
}

export async function updateBranch(id: string, body: Record<string, unknown>) {
  return apiRequest<BranchItem>(`/api/branches/${id}`, {
    method: "PUT",
    body,
  });
}

export async function updateBranchStatus(id: string, isActive: boolean) {
  return apiRequest<BranchItem>(`/api/branches/${id}/status`, {
    method: "PATCH",
    body: { isActive },
  });
}

export async function fetchCostCenters() {
  return apiRequest<CostCenterItem[]>("/api/org/cost-centers", {
    method: "GET",
  });
}

export async function createCostCenter(body: Record<string, unknown>) {
  return apiRequest<CostCenterItem>("/api/org/cost-centers", {
    method: "POST",
    body,
  });
}

export async function updateCostCenter(
  id: string,
  body: Record<string, unknown>
) {
  return apiRequest<CostCenterItem>(`/api/org/cost-centers/${id}`, {
    method: "PUT",
    body,
  });
}

export async function fetchTeams(params?: {
  page?: number;
  pageSize?: number;
  search?: string;
  departmentId?: string;
  branchId?: string;
  isActive?: boolean;
}) {
  return apiRequest<TeamItem[]>(
    `/api/org/teams${toQueryString(params ?? {})}`,
    { method: "GET" }
  );
}

export async function fetchTeamDetail(id: string) {
  return apiRequest<TeamDetail>(`/api/org/teams/${id}`, { method: "GET" });
}

export async function createTeam(body: Record<string, unknown>) {
  return apiRequest<TeamItem>("/api/org/teams", {
    method: "POST",
    body,
  });
}

export async function updateTeam(id: string, body: Record<string, unknown>) {
  return apiRequest<TeamItem>(`/api/org/teams/${id}`, {
    method: "PUT",
    body,
  });
}

export async function updateTeamStatus(id: string, isActive: boolean) {
  return apiRequest<TeamItem>(`/api/org/teams/${id}/status`, {
    method: "PATCH",
    body: { isActive },
  });
}

export async function addTeamMember(
  teamId: string,
  body: { employeeId: string; roleInTeam?: string }
) {
  return apiRequest<unknown>(`/api/org/teams/${teamId}/members`, {
    method: "POST",
    body,
  });
}

export async function removeTeamMember(teamId: string, employeeId: string) {
  return apiRequest<unknown>(
    `/api/org/teams/${teamId}/members${toQueryString({ employeeId })}`,
    { method: "DELETE" }
  );
}

export async function fetchEmployeeTransfers(params?: {
  page?: number;
  pageSize?: number;
  employeeId?: string;
  departmentId?: string;
  branchId?: string;
  status?: string;
}) {
  return apiRequest<EmployeeTransferItem[]>(
    `/api/org/transfers${toQueryString(params ?? {})}`,
    { method: "GET" }
  );
}

export async function createEmployeeTransfer(body: Record<string, unknown>) {
  return apiRequest<EmployeeTransferItem>("/api/org/transfers", {
    method: "POST",
    body,
  });
}

export async function reviewEmployeeTransfer(
  id: string,
  body: { decision: "approve" | "reject"; comment?: string }
) {
  return apiRequest<EmployeeTransferItem>(`/api/org/transfers/${id}/review`, {
    method: "POST",
    body,
  });
}

export async function fetchOrgChart(params?: {
  branchId?: string;
  departmentId?: string;
  search?: string;
}) {
  return apiRequest<OrgChartData>(
    `/api/org/chart${toQueryString(params ?? {})}`,
    { method: "GET" }
  );
}

export async function fetchOrgDashboard() {
  return apiRequest<OrgDashboardData>("/api/org/dashboard", { method: "GET" });
}

export async function fetchOrgReport(params: {
  reportType: string;
  branchId?: string;
  departmentId?: string;
}) {
  return apiRequest<PayrollReportData>(
    `/api/org/reports${toQueryString({ ...params, format: "json" })}`,
    { method: "GET" }
  );
}

export async function downloadOrgReport(params: {
  reportType: string;
  branchId?: string;
  departmentId?: string;
  format: "xlsx" | "pdf" | "csv";
}) {
  const qs = toQueryString(params);
  return apiDownload(
    `/api/org/reports${qs}`,
    `hrms-org-${params.reportType}-report.${params.format}`
  );
}

// =============================================================================
// PHASE 7: PROJECT & TASK MANAGEMENT
// =============================================================================

import type {
  EmployeeWorkloadItem,
  ProjectAnalyticsData,
  ProjectDashboardData,
  ProjectItem,
  ProjectMemberItem,
  TaskCommentItem,
  TaskItem,
} from "@/types/hrms";

export async function fetchProjectDashboard() {
  return apiRequest<ProjectDashboardData>("/api/projects/dashboard", {
    method: "GET",
  });
}

export async function fetchProjects(params?: {
  status?: string;
  priority?: string;
  departmentId?: string;
  search?: string;
  includeArchived?: boolean;
}) {
  return apiRequest<ProjectItem[]>(
    `/api/projects${toQueryString(params ?? {})}`,
    { method: "GET" }
  );
}

export async function fetchProjectById(id: string) {
  return apiRequest<ProjectItem>(`/api/projects/${id}`, { method: "GET" });
}

export async function createProject(body: Record<string, unknown>) {
  return apiRequest<ProjectItem>("/api/projects", {
    method: "POST",
    body,
  });
}

export async function updateProject(id: string, body: Record<string, unknown>) {
  return apiRequest<ProjectItem>(`/api/projects/${id}`, {
    method: "PATCH",
    body,
  });
}

export async function assignProjectMember(
  projectId: string,
  body: Record<string, unknown>
) {
  return apiRequest<ProjectMemberItem>(`/api/projects/${projectId}/members`, {
    method: "POST",
    body,
  });
}

export async function removeProjectMember(projectId: string, memberId: string) {
  return apiRequest<{ id: string }>(
    `/api/projects/${projectId}/members/${memberId}`,
    { method: "DELETE" }
  );
}

export async function fetchProjectAnalytics(projectId: string) {
  return apiRequest<ProjectAnalyticsData>(`/api/projects/${projectId}/analytics`, {
    method: "GET",
  });
}

export async function fetchTasks(params?: {
  projectId?: string;
  status?: string;
  priority?: string;
  assigneeId?: string;
  myTasks?: boolean;
  overdue?: boolean;
  search?: string;
  includeSubtasks?: boolean;
}) {
  return apiRequest<TaskItem[]>(`/api/tasks${toQueryString(params ?? {})}`, {
    method: "GET",
  });
}

export async function fetchTaskById(id: string) {
  return apiRequest<TaskItem>(`/api/tasks/${id}`, { method: "GET" });
}

export async function createTask(body: Record<string, unknown>) {
  return apiRequest<TaskItem>("/api/tasks", {
    method: "POST",
    body,
  });
}

export async function updateTask(id: string, body: Record<string, unknown>) {
  return apiRequest<TaskItem>(`/api/tasks/${id}`, {
    method: "PATCH",
    body,
  });
}

export async function deleteTask(id: string) {
  return apiRequest<{ id: string }>(`/api/tasks/${id}`, { method: "DELETE" });
}

export async function addTaskDependency(
  taskId: string,
  body: { dependsOnTaskId: string; type?: "BLOCKS" | "BLOCKED_BY" }
) {
  return apiRequest<unknown>(`/api/tasks/${taskId}/dependencies`, {
    method: "POST",
    body,
  });
}

export async function removeTaskDependency(taskId: string, dependencyId: string) {
  return apiRequest<{ id: string }>(
    `/api/tasks/${taskId}/dependencies/${dependencyId}`,
    { method: "DELETE" }
  );
}

export async function addTaskComment(
  taskId: string,
  body: { content: string; parentCommentId?: string | null }
) {
  return apiRequest<TaskCommentItem>(`/api/tasks/${taskId}/comments`, {
    method: "POST",
    body,
  });
}

export async function updateTaskComment(
  taskId: string,
  commentId: string,
  content: string
) {
  return apiRequest<TaskCommentItem>(
    `/api/tasks/${taskId}/comments/${commentId}`,
    { method: "PATCH", body: { content } }
  );
}

export async function deleteTaskComment(taskId: string, commentId: string) {
  return apiRequest<{ id: string }>(
    `/api/tasks/${taskId}/comments/${commentId}`,
    { method: "DELETE" }
  );
}

export async function fetchEmployeeWorkload(departmentId?: string) {
  return apiRequest<EmployeeWorkloadItem[]>(
    `/api/workload${toQueryString({ departmentId })}`,
    { method: "GET" }
  );
}

// =============================================================================
// PHASE 8: TIMESHEET MANAGEMENT
// =============================================================================

import type {
  AttendanceReconciliationItem,
  TimesheetDashboardData,
  TimesheetEntryItem,
  TimesheetItem,
  TimesheetPolicyItem,
  TimeSessionItem,
} from "@/types/hrms";

export async function fetchTimesheetDashboard() {
  return apiRequest<TimesheetDashboardData>("/api/timesheets/dashboard", {
    method: "GET",
  });
}

export async function fetchTimesheetPolicy() {
  return apiRequest<TimesheetPolicyItem>("/api/timesheets/policy", {
    method: "GET",
  });
}

export async function updateTimesheetPolicy(body: Record<string, unknown>) {
  return apiRequest<TimesheetPolicyItem>("/api/timesheets/policy", {
    method: "PUT",
    body,
  });
}

export async function fetchTimesheetEntries(params?: {
  employeeId?: string;
  projectId?: string;
  startDate?: string;
  endDate?: string;
  status?: string;
}) {
  return apiRequest<TimesheetEntryItem[]>(
    `/api/timesheets/entries${toQueryString(params ?? {})}`,
    { method: "GET" }
  );
}

export async function createTimesheetEntry(body: Record<string, unknown>) {
  return apiRequest<TimesheetEntryItem>("/api/timesheets/entries", {
    method: "POST",
    body,
  });
}

export async function updateTimesheetEntry(
  id: string,
  body: Record<string, unknown>
) {
  return apiRequest<TimesheetEntryItem>(`/api/timesheets/entries/${id}`, {
    method: "PATCH",
    body,
  });
}

export async function deleteTimesheetEntry(id: string) {
  return apiRequest<{ id: string }>(`/api/timesheets/entries/${id}`, {
    method: "DELETE",
  });
}

export async function fetchTimesheets(params?: {
  status?: string;
  employeeId?: string;
}) {
  return apiRequest<TimesheetItem[]>(
    `/api/timesheets${toQueryString(params ?? {})}`,
    { method: "GET" }
  );
}

export async function fetchTimesheetById(id: string) {
  return apiRequest<TimesheetItem>(`/api/timesheets/${id}`, { method: "GET" });
}

export async function submitTimesheet(body: {
  periodType: "DAILY" | "WEEKLY";
  periodStart: string;
  periodEnd: string;
}) {
  return apiRequest<TimesheetItem>("/api/timesheets/submit", {
    method: "POST",
    body,
  });
}

export async function reviewTimesheet(
  id: string,
  body: {
    action: "APPROVED" | "REJECTED" | "CORRECTION_REQUESTED";
    comment?: string | null;
  }
) {
  return apiRequest<TimesheetItem>(`/api/timesheets/${id}/review`, {
    method: "POST",
    body,
  });
}

export async function fetchActiveTimer() {
  return apiRequest<TimeSessionItem | null>("/api/timesheets/timer", {
    method: "GET",
  });
}

export async function startTimer(body: {
  projectId: string;
  taskId?: string | null;
  description?: string | null;
}) {
  return apiRequest<TimeSessionItem>("/api/timesheets/timer", {
    method: "POST",
    body,
  });
}

export async function pauseTimer(id: string) {
  return apiRequest<TimeSessionItem>(`/api/timesheets/timer/${id}/pause`, {
    method: "POST",
  });
}

export async function resumeTimer(id: string) {
  return apiRequest<TimeSessionItem>(`/api/timesheets/timer/${id}/resume`, {
    method: "POST",
  });
}

export async function stopTimer(id: string) {
  return apiRequest<{ session: TimeSessionItem; entry: TimesheetEntryItem }>(
    `/api/timesheets/timer/${id}/stop`,
    { method: "POST" }
  );
}

export async function fetchAttendanceReconciliation(params?: {
  startDate?: string;
  endDate?: string;
  employeeId?: string;
}) {
  return apiRequest<AttendanceReconciliationItem[]>(
    `/api/timesheets/reconciliation${toQueryString(params ?? {})}`,
    { method: "GET" }
  );
}

// =============================================================================
// PHASE 9: PERFORMANCE MANAGEMENT
// =============================================================================

import type {
  FeedbackRequestItem,
  KPIItem,
  PerformanceCycleItem,
  PerformanceDashboardData,
  PerformanceGoalItem,
  PerformanceReviewItem,
  PIPItem,
} from "@/types/hrms";

export async function fetchPerformanceDashboard() {
  return apiRequest<PerformanceDashboardData>("/api/performance/dashboard", {
    method: "GET",
  });
}

export async function fetchPerformanceCycles() {
  return apiRequest<PerformanceCycleItem[]>("/api/performance/cycles", {
    method: "GET",
  });
}

export async function createPerformanceCycle(body: Record<string, unknown>) {
  return apiRequest<PerformanceCycleItem>("/api/performance/cycles", {
    method: "POST",
    body,
  });
}

export async function updatePerformanceCycleStatus(
  id: string,
  status: string
) {
  return apiRequest<PerformanceCycleItem>(
    `/api/performance/cycles/${id}/status`,
    { method: "PATCH", body: { status } }
  );
}

export async function fetchPerformanceGoals(params?: {
  employeeId?: string;
  cycleId?: string;
}) {
  return apiRequest<PerformanceGoalItem[]>(
    `/api/performance/goals${toQueryString(params ?? {})}`,
    { method: "GET" }
  );
}

export async function createPerformanceGoal(body: Record<string, unknown>) {
  return apiRequest<PerformanceGoalItem>("/api/performance/goals", {
    method: "POST",
    body,
  });
}

export async function updatePerformanceGoal(
  id: string,
  body: Record<string, unknown>
) {
  return apiRequest<PerformanceGoalItem>(`/api/performance/goals/${id}`, {
    method: "PATCH",
    body,
  });
}

export async function fetchKPIs() {
  return apiRequest<KPIItem[]>("/api/performance/kpis", { method: "GET" });
}

export async function createKPI(body: Record<string, unknown>) {
  return apiRequest<KPIItem>("/api/performance/kpis", {
    method: "POST",
    body,
  });
}

export async function fetchPerformanceReviews(cycleId?: string) {
  return apiRequest<PerformanceReviewItem[]>(
    `/api/performance/reviews${toQueryString({ cycleId })}`,
    { method: "GET" }
  );
}

export async function submitSelfAssessment(
  reviewId: string,
  body: Record<string, unknown>
) {
  return apiRequest<PerformanceReviewItem>(
    `/api/performance/reviews/${reviewId}/self`,
    { method: "POST", body }
  );
}

export async function submitManagerReview(
  reviewId: string,
  body: Record<string, unknown>
) {
  return apiRequest<PerformanceReviewItem>(
    `/api/performance/reviews/${reviewId}/manager`,
    { method: "POST", body }
  );
}

export async function fetchFeedbackRequests() {
  return apiRequest<FeedbackRequestItem[]>("/api/performance/feedback", {
    method: "GET",
  });
}

export async function createFeedbackRequest(body: Record<string, unknown>) {
  return apiRequest<FeedbackRequestItem>("/api/performance/feedback", {
    method: "POST",
    body,
  });
}

export async function submitFeedbackResponse(
  requestId: string,
  body: Record<string, unknown>
) {
  return apiRequest<unknown>(`/api/performance/feedback/${requestId}/respond`, {
    method: "POST",
    body,
  });
}

export async function fetchPIPs() {
  return apiRequest<PIPItem[]>("/api/performance/pips", { method: "GET" });
}

export async function createPIP(body: Record<string, unknown>) {
  return apiRequest<PIPItem>("/api/performance/pips", {
    method: "POST",
    body,
  });
}

// =============================================================================
// PHASE 10: RECRUITMENT MANAGEMENT
// =============================================================================

import type {
  CandidateApplicationItem,
  CandidateItem,
  InterviewItem,
  JobOfferItem,
  JobOpeningItem,
  RecruitmentDashboardData,
} from "@/types/hrms";

export async function fetchRecruitmentDashboard() {
  return apiRequest<RecruitmentDashboardData>("/api/recruitment/dashboard", {
    method: "GET",
  });
}

export async function fetchJobOpenings() {
  return apiRequest<JobOpeningItem[]>("/api/recruitment/openings", {
    method: "GET",
  });
}

export async function createJobOpening(body: Record<string, unknown>) {
  return apiRequest<JobOpeningItem>("/api/recruitment/openings", {
    method: "POST",
    body,
  });
}

export async function fetchCandidates(search?: string) {
  return apiRequest<CandidateItem[]>(
    `/api/recruitment/candidates${toQueryString({ search })}`,
    { method: "GET" }
  );
}

export async function createCandidate(body: Record<string, unknown>) {
  return apiRequest<CandidateItem>("/api/recruitment/candidates", {
    method: "POST",
    body,
  });
}

export async function fetchApplications(jobOpeningId?: string) {
  return apiRequest<CandidateApplicationItem[]>(
    `/api/recruitment/applications${toQueryString({ jobOpeningId })}`,
    { method: "GET" }
  );
}

export async function updateApplicationStage(
  id: string,
  stage: string,
  notes?: string
) {
  return apiRequest<CandidateApplicationItem>(
    `/api/recruitment/applications/${id}/stage`,
    { method: "PATCH", body: { stage, notes } }
  );
}

export async function fetchInterviews() {
  return apiRequest<InterviewItem[]>("/api/recruitment/interviews", {
    method: "GET",
  });
}

export async function fetchOffers() {
  return apiRequest<JobOfferItem[]>("/api/recruitment/offers", {
    method: "GET",
  });
}

export async function hireFromOffer(offerId: string) {
  return apiRequest<unknown>(`/api/recruitment/offers/${offerId}/hire`, {
    method: "POST",
  });
}

export async function fetchPublicJobs() {
  return apiRequest<JobOpeningItem[]>("/api/public/jobs", { method: "GET" });
}

export async function applyPublicJob(body: Record<string, unknown>) {
  return apiRequest<{ applicationId: string; status: string }>(
    "/api/public/jobs/apply",
    { method: "POST", body }
  );
}

// =============================================================================
// PHASE 11: EMPLOYEE ONBOARDING MANAGEMENT
// =============================================================================

import type {
  EmployeeOnboardingItem,
  OnboardingDashboardData,
} from "@/types/hrms";

export async function fetchOnboardingDashboard() {
  return apiRequest<OnboardingDashboardData>("/api/onboarding/dashboard", {
    method: "GET",
  });
}

export async function fetchOnboardings() {
  return apiRequest<EmployeeOnboardingItem[]>("/api/onboarding", {
    method: "GET",
  });
}

export async function fetchOnboardingById(id: string) {
  return apiRequest<EmployeeOnboardingItem>(`/api/onboarding/${id}`, {
    method: "GET",
  });
}

export async function initiateOnboarding(body: Record<string, unknown>) {
  return apiRequest<EmployeeOnboardingItem>("/api/onboarding", {
    method: "POST",
    body,
  });
}

export async function toggleOnboardingTask(
  taskId: string,
  isCompleted: boolean
) {
  return apiRequest<unknown>(`/api/onboarding/tasks/${taskId}`, {
    method: "PATCH",
    body: { isCompleted },
  });
}

export async function verifyOnboardingDocument(
  docId: string,
  status: string,
  rejectionReason?: string
) {
  return apiRequest<unknown>(`/api/onboarding/documents/${docId}/verify`, {
    method: "POST",
    body: { status, rejectionReason },
  });
}

export async function acknowledgeOnboardingPolicy(policyId: string) {
  return apiRequest<unknown>(`/api/onboarding/policies/${policyId}/ack`, {
    method: "POST",
  });
}

export async function activateOnboarding(id: string) {
  return apiRequest<unknown>(`/api/onboarding/${id}/activate`, {
    method: "POST",
  });
}

// =============================================================================
// PHASE 12: ASSET MANAGEMENT
// =============================================================================

import type {
  AssetCategoryItem,
  AssetDashboardData,
  AssetItem,
  AssetRequestItem,
} from "@/types/hrms";

export async function fetchAssetDashboard() {
  return apiRequest<AssetDashboardData>("/api/assets/dashboard", {
    method: "GET",
  });
}

export async function fetchAssetCategories() {
  return apiRequest<AssetCategoryItem[]>("/api/assets/categories", {
    method: "GET",
  });
}

export async function createAssetCategory(body: Record<string, unknown>) {
  return apiRequest<AssetCategoryItem>("/api/assets/categories", {
    method: "POST",
    body,
  });
}

export async function fetchAssets(search?: string) {
  return apiRequest<AssetItem[]>(
    `/api/assets${toQueryString({ search })}`,
    { method: "GET" }
  );
}

export async function createAsset(body: Record<string, unknown>) {
  return apiRequest<AssetItem>("/api/assets", { method: "POST", body });
}

export async function allocateAsset(body: Record<string, unknown>) {
  return apiRequest<unknown>("/api/assets/allocate", { method: "POST", body });
}

export async function returnAsset(allocationId: string) {
  return apiRequest<unknown>(`/api/assets/allocations/${allocationId}/return`, {
    method: "POST",
    body: { conditionIn: "GOOD" },
  });
}

export async function fetchAssetRequests() {
  return apiRequest<AssetRequestItem[]>("/api/assets/requests", {
    method: "GET",
  });
}

// =============================================================================
// PHASE 13: EXPENSE MANAGEMENT
// =============================================================================

import type {
  ExpenseCategoryItem,
  ExpenseClaimItem,
  ExpenseDashboardData,
} from "@/types/hrms";

export async function fetchExpenseDashboard() {
  return apiRequest<ExpenseDashboardData>("/api/expenses/dashboard", {
    method: "GET",
  });
}

export async function fetchExpenseCategories() {
  return apiRequest<ExpenseCategoryItem[]>("/api/expenses/categories", {
    method: "GET",
  });
}

export async function createExpenseCategory(body: Record<string, unknown>) {
  return apiRequest<ExpenseCategoryItem>("/api/expenses/categories", {
    method: "POST",
    body,
  });
}

export async function fetchExpenseClaims(status?: string) {
  return apiRequest<ExpenseClaimItem[]>(
    `/api/expenses/claims${toQueryString({ status })}`,
    { method: "GET" }
  );
}

export async function createExpenseClaim(body: Record<string, unknown>) {
  return apiRequest<ExpenseClaimItem>("/api/expenses/claims", {
    method: "POST",
    body,
  });
}

export async function reviewExpenseClaim(
  id: string,
  action: "APPROVED" | "REJECTED" | "RETURNED_FOR_CORRECTION",
  comment?: string
) {
  return apiRequest<ExpenseClaimItem>(`/api/expenses/claims/${id}/review`, {
    method: "POST",
    body: { action, comment },
  });
}

export async function reimburseExpenseClaim(
  id: string,
  body: Record<string, unknown>
) {
  return apiRequest<unknown>(`/api/expenses/claims/${id}/reimburse`, {
    method: "POST",
    body,
  });
}

// =============================================================================
// PHASE 14: DOCUMENTS & CERTIFICATES
// =============================================================================

import type {
  CompanyDocumentItem,
  DocumentCategoryItem,
  DocumentsDashboardData,
  EmployeeDocumentItem,
  IssuedCertificateItem,
} from "@/types/hrms";

export async function fetchDocumentsDashboard() {
  return apiRequest<DocumentsDashboardData>("/api/documents/dashboard", {
    method: "GET",
  });
}

export async function fetchDocumentCategories() {
  return apiRequest<DocumentCategoryItem[]>("/api/documents/categories", {
    method: "GET",
  });
}

export async function createDocumentCategory(body: Record<string, unknown>) {
  return apiRequest<DocumentCategoryItem>("/api/documents/categories", {
    method: "POST",
    body,
  });
}

export async function fetchEmployeeDocuments() {
  return apiRequest<EmployeeDocumentItem[]>("/api/documents/employee", {
    method: "GET",
  });
}

export async function verifyEmployeeDocument(
  id: string,
  status: "VERIFIED" | "REJECTED",
  rejectionReason?: string
) {
  return apiRequest<EmployeeDocumentItem>(
    `/api/documents/employee/${id}/verify`,
    { method: "POST", body: { status, rejectionReason } }
  );
}

export async function fetchCompanyDocuments() {
  return apiRequest<CompanyDocumentItem[]>("/api/documents/company", {
    method: "GET",
  });
}

export async function acknowledgeCompanyDocument(id: string) {
  return apiRequest<unknown>(`/api/documents/company/${id}/ack`, {
    method: "POST",
  });
}

export async function fetchIssuedCertificates() {
  return apiRequest<IssuedCertificateItem[]>("/api/certificates", {
    method: "GET",
  });
}

// =============================================================================
// PHASE 15: ANNOUNCEMENTS & NOTIFICATIONS
// =============================================================================

import type {
  AnnouncementDashboardData,
  AnnouncementItem,
} from "@/types/hrms";

export async function fetchAnnouncementDashboard() {
  return apiRequest<AnnouncementDashboardData>(
    "/api/announcements/dashboard",
    { method: "GET" }
  );
}

export async function fetchAnnouncements() {
  return apiRequest<AnnouncementItem[]>("/api/announcements", {
    method: "GET",
  });
}

export async function createAnnouncement(body: Record<string, unknown>) {
  return apiRequest<AnnouncementItem>("/api/announcements", {
    method: "POST",
    body,
  });
}

export async function markAnnouncementRead(id: string) {
  return apiRequest<unknown>(`/api/announcements/${id}/read`, {
    method: "POST",
  });
}

export async function acknowledgeAnnouncement(id: string) {
  return apiRequest<unknown>(`/api/announcements/${id}/ack`, {
    method: "POST",
  });
}

// =============================================================================
// PHASE 16: HOLIDAY & COMPANY CALENDAR
// =============================================================================

import type { CalendarDashboardData, CompanyEventItem } from "@/types/hrms";

export async function fetchCalendarDashboard() {
  return apiRequest<CalendarDashboardData>("/api/calendar/dashboard", {
    method: "GET",
  });
}

export async function selectOptionalHoliday(holidayId: string) {
  return apiRequest<unknown>("/api/calendar/optional-holidays/select", {
    method: "POST",
    body: { holidayId },
  });
}

export async function createCompanyEvent(body: Record<string, unknown>) {
  return apiRequest<CompanyEventItem>("/api/calendar/events", {
    method: "POST",
    body,
  });
}

export async function registerForEvent(eventId: string) {
  return apiRequest<unknown>(`/api/calendar/events/${eventId}/register`, {
    method: "POST",
  });
}

// =============================================================================
// PHASE 17: REPORTS & AUDIT LOGS
// =============================================================================

import type { ReportsOverviewData, SavedReportItem } from "@/types/hrms";

export async function fetchReportsOverview() {
  return apiRequest<ReportsOverviewData>("/api/reports/overview", {
    method: "GET",
  });
}

export async function fetchSavedReports() {
  return apiRequest<SavedReportItem[]>("/api/reports/saved", {
    method: "GET",
  });
}

export async function createSavedReport(body: {
  name: string;
  category: string;
}) {
  return apiRequest<SavedReportItem>("/api/reports/saved", {
    method: "POST",
    body,
  });
}

export async function downloadReportCsv(category = "all") {
  return apiDownload(
    `/api/reports/export?category=${encodeURIComponent(category)}`,
    `hrms-${category}-report.csv`
  );
}

// =============================================================================
// PHASE 18: RESIGNATION & EXIT MANAGEMENT
// =============================================================================

import type { ExitDashboardData, ResignationRequestItem } from "@/types/hrms";

export async function fetchExitDashboard() {
  return apiRequest<ExitDashboardData>("/api/exit/dashboard", {
    method: "GET",
  });
}

export async function fetchResignations() {
  return apiRequest<ResignationRequestItem[]>("/api/exit/resignations", {
    method: "GET",
  });
}

export async function submitResignation(body: Record<string, unknown>) {
  return apiRequest<ResignationRequestItem>("/api/exit/resignations", {
    method: "POST",
    body,
  });
}

export async function reviewResignation(
  id: string,
  action: "MANAGER_APPROVED" | "HR_APPROVED" | "REJECTED",
  rejectionReason?: string
) {
  return apiRequest<ResignationRequestItem>(
    `/api/exit/resignations/${id}/review`,
    { method: "POST", body: { action, rejectionReason } }
  );
}

export async function updateClearanceTask(taskId: string, status: string) {
  return apiRequest<unknown>(`/api/exit/clearance/${taskId}`, {
    method: "PATCH",
    body: { status },
  });
}

export async function completeEmployeeExit(id: string) {
  return apiRequest<unknown>(`/api/exit/resignations/${id}/complete`, {
    method: "POST",
  });
}
