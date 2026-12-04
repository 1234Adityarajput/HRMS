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
  BranchItem,
  DepartmentDetail,
  DepartmentSummary,
  DesignationDetail,
  DesignationSummary,
  EmployeeDetail,
  EmployeeSummary,
  HolidayItem,
  LeaveApplicationItem,
  LeaveBalanceItem,
  LeaveBalanceTransactionItem,
  LeaveCalendarData,
  LeaveCancellationItem,
  LeaveDashboardData,
  LeavePolicyItem,
  LeavePreviewData,
  LeaveTypeItem,
  ManagerAssignmentItem,
  NotificationsPayload,
  OvertimeRequestItem,
  OvertimeSummary,
  PermissionItem,
  RegularizationItem,
  RoleDashboardData,
  RoleWithPermissions,
  ShiftAssignmentItem,
  ShiftItem,
  ShiftType,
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
export async function fetchManagerTeam(managerId?: string) {
  return apiRequest<ManagerAssignmentItem[]>(
    `/api/managers/team${toQueryString({ managerId })}`,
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
