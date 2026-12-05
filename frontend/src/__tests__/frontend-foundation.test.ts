import { describe, expect, it } from "vitest";
import { getNavigationForRole } from "@/lib/navigation";
import {
  attendancePolicyFormSchema,
  departmentFormSchema,
  employeeFormSchema,
  holidayFormSchema,
  leaveTypeFormSchema,
  manualAttendanceFormSchema,
  manualBalanceAdjustFormSchema,
  applyLeaveFormSchema,
  overtimeFormSchema,
  passwordPolicySchema,
  regularizationFormSchema,
  salaryAdvanceFormSchema,
  salaryComponentFormSchema,
  shiftFormSchema,
  taxDeclarationFormSchema,
} from "@/lib/validators";
import { resolveBackendUrl } from "@/services/http-client";

describe("Frontend role-based navigation configuration", () => {
  it("activates Phase 2-5 modules per role with strict payroll isolation", () => {
    const adminItems = getNavigationForRole("ADMIN").flatMap((g) => g.items);
    const managerItems = getNavigationForRole("MANAGER").flatMap((g) => g.items);
    const employeeItems = getNavigationForRole("EMPLOYEE").flatMap(
      (g) => g.items
    );

    const adminActive = adminItems
      .filter((i) => i.status === "active")
      .map((i) => i.id);
    expect(adminActive).toEqual([
      "dashboard",
      "my-profile",
      "organization",
      "branches",
      "employees",
      "departments",
      "teams",
      "designations",
      "managers",
      "org-chart",
      "transfers",
      "org-reports",
      "onboarding",
      "my-attendance",
      "attendance-overview",
      "attendance-history",
      "shifts",
      "shift-assignments",
      "regularizations",
      "overtime",
      "leaves",
      "my-leaves",
      "apply-leave",
      "leave-approvals",
      "leave-calendar",
      "leave-types",
      "leave-policies",
      "leave-balances",
      "leave-reports",
      "timesheets",
      "payroll-admin",
      "salary-structures",
      "employee-salaries",
      "statutory-compliance",
      "payroll-process",
      "payroll-history",
      "bonuses-incentives",
      "advances-loans",
      "payroll-payments",
      "payslips",
      "payroll-reports",
      "projects",
      "performance",
      "recruitment",
      "onboarding",
      "assets",
      "expenses",
      "documents",
      "announcements",
      "calendar",
      "exit",
      "reports",
      "roles",
      "audit-logs",
      "settings",
    ]);

    expect(
      managerItems.filter((i) => i.status === "active").map((i) => i.id)
    ).toEqual([
      "dashboard",
      "my-profile",
      "my-team",
      "teams",
      "org-chart",
      "org-reports",
      "team-leaves",
      "my-leaves",
      "apply-leave",
      "leave-history",
      "leave-balances",
      "leave-calendar",
      "leave-reports",
      "my-attendance",
      "attendance-overview",
      "attendance-history",
      "shift-assignments",
      "regularizations",
      "overtime",
      "reports",
      "my-payroll",
      "my-payslips",
      "advances-loans",
      "team-incentives",
      "projects",
      "timesheets",
      "performance",
      "announcements",
      "calendar",
    ]);

    expect(
      employeeItems.filter((i) => i.status === "active").map((i) => i.id)
    ).toEqual([
      "dashboard",
      "my-profile",
      "teams",
      "org-chart",
      "my-attendance",
      "attendance-history",
      "regularizations",
      "overtime",
      "my-leaves",
      "apply-leave",
      "leave-history",
      "leave-balances",
      "leave-calendar",
      "my-timesheets",
      "my-payroll",
      "my-payslips",
      "advances-loans",
      "my-expenses",
      "my-assets",
      "my-documents",
      "announcements",
      "calendar",
    ]);

    // Ensure Managers/Employees never expose admin salary structures or processing nav
    expect(managerItems.some((i) => i.id === "payroll-process")).toBe(false);
    expect(employeeItems.some((i) => i.id === "employee-salaries")).toBe(false);
    expect(adminItems.find((i) => i.id === "expenses")?.status).toBe("active");
  });
});

describe("Frontend validators & backend URL resolution", () => {
  it("validates Phase 2 and Phase 3 schemas", () => {
    expect(passwordPolicySchema.safeParse("weak").success).toBe(false);
    expect(
      passwordPolicySchema.safeParse("Str0ng!Pass#2026").success
    ).toBe(true);

    expect(
      departmentFormSchema.safeParse({ name: "Engineering", code: "ENG" })
        .success
    ).toBe(true);

    expect(
      employeeFormSchema.safeParse({
        employeeCode: "EMP-1001",
        firstName: "Jane",
        lastName: "Doe",
        workEmail: "jane.doe@company.com",
        joiningDate: "2026-01-10",
        employmentType: "FULL_TIME",
        employmentStatus: "ACTIVE",
        workMode: "HYBRID",
      }).success
    ).toBe(true);

    expect(
      shiftFormSchema.safeParse({
        name: "Morning Shift",
        code: "MORN-01",
        shiftType: "MORNING",
        startTime: "07:00",
        endTime: "16:00",
        breakDurationMinutes: 60,
        expectedWorkingMinutes: 480,
        gracePeriodMinutes: 15,
        lateArrivalThresholdMinutes: 15,
        earlyDepartureThresholdMinutes: 15,
        weeklyOffDays: [0, 6],
      }).success
    ).toBe(true);

    expect(
      regularizationFormSchema.safeParse({
        attendanceDate: "2026-12-04",
        requestedCheckIn: "09:05",
        reason: "Gate RFID scanner was offline during morning entry",
      }).success
    ).toBe(true);

    expect(
      overtimeFormSchema.safeParse({
        attendanceId: "11111111-1111-4111-8111-111111111111",
        requestedMinutes: 120,
        reason: "Critical production database maintenance",
      }).success
    ).toBe(true);

    expect(
      manualAttendanceFormSchema.safeParse({
        employeeId: "11111111-1111-4111-8111-111111111111",
        attendanceDate: "2026-12-04",
        status: "PRESENT",
        totalBreakMinutes: 45,
        reason: "Manual onboarding day adjustment",
      }).success
    ).toBe(true);

    expect(
      attendancePolicyFormSchema.safeParse({
        timezone: "UTC",
        defaultGracePeriodMinutes: 15,
        halfDayThresholdMinutes: 240,
        fullDayThresholdMinutes: 480,
        overtimeMinMinutes: 30,
        maxDailyBreakMinutes: 60,
        weeklyOffDays: [0, 6],
      }).success
    ).toBe(true);

    expect(
      holidayFormSchema.safeParse({
        name: "Company Foundation Day",
        date: "2026-12-25",
        isOptional: false,
      }).success
    ).toBe(true);

    expect(
      leaveTypeFormSchema.safeParse({
        name: "Casual Leave",
        code: "CL",
        isPaid: true,
        maxAnnualAllocation: 12,
        monthlyAccrualDays: 0,
        carryForwardAllowed: false,
        maxCarryForwardDays: 0,
        encashmentAllowed: false,
        minNoticeDays: 1,
        halfDayAllowed: true,
        negativeBalanceAllowed: false,
        requiresDocument: false,
      }).success
    ).toBe(true);

    expect(
      applyLeaveFormSchema.safeParse({
        leaveTypeId: "11111111-1111-4111-8111-111111111111",
        startDate: "2026-12-10",
        endDate: "2026-12-10",
        isHalfDay: true,
        halfDaySession: "SECOND_HALF",
        reason: "Personal family work in afternoon",
      }).success
    ).toBe(true);

    expect(
      manualBalanceAdjustFormSchema.safeParse({
        employeeId: "11111111-1111-4111-8111-111111111111",
        leaveTypeId: "22222222-2222-4222-8222-222222222222",
        year: 2026,
        transactionType: "MANUAL_ADJUSTMENT",
        daysDelta: 1.5,
        reason: "Comp-off grant for weekend release",
      }).success
    ).toBe(true);

    expect(
      salaryComponentFormSchema.safeParse({
        name: "Basic Salary",
        code: "BASIC",
        category: "EARNING",
        calculationType: "PERCENTAGE_OF_CTC",
        defaultValue: 50,
        isTaxable: true,
        isStatutoryApplicable: true,
      }).success
    ).toBe(true);

    expect(
      salaryAdvanceFormSchema.safeParse({
        amount: 25000,
        installments: 5,
        startMonth: "2026-12",
        reason: "Medical emergency family support",
      }).success
    ).toBe(true);

    expect(
      taxDeclarationFormSchema.safeParse({
        financialYear: "2026-2027",
        regime: "OLD_REGIME",
        section80C: 150000,
        section80D: 25000,
        hraExemption: 120000,
        otherExemptions: 0,
      }).success
    ).toBe(true);
  });

  it("resolves backend API URLs cleanly", () => {
    expect(resolveBackendUrl("/api/health")).toBe(
      "http://localhost:3001/api/health"
    );
    expect(resolveBackendUrl("api/setup/admin")).toBe(
      "http://localhost:3001/api/setup/admin"
    );
  });
});
