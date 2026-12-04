import { describe, expect, it } from "vitest";
import { hasPermission, PERMISSIONS } from "@/lib/permissions/rbac";
import {
  applyLeaveSchema,
  assignLeavePolicySchema,
  manualBalanceAdjustmentSchema,
  upsertLeavePolicySchema,
  upsertLeaveTypeSchema,
} from "@/modules/leaves/schemas/leave.schema";
import {
  calculateLeaveDuration,
  computeAvailableBalance,
} from "@/modules/leaves/utils/leave-calculator";

describe("Phase 4 Leave Calculation Engine & Balance Ledger", () => {
  it("excludes employee weekly offs and company holidays without hardcoding weekends", () => {
    // Friday 2026-12-04 to Monday 2026-12-07 with standard Sat/Sun (6,0) offs -> Fri + Mon = 2 days
    const standardWeekend = calculateLeaveDuration({
      startDateStr: "2026-12-04",
      endDateStr: "2026-12-07",
      weeklyOffDays: [0, 6],
      holidayDateStrings: new Set<string>(),
      excludeWeeklyOffs: true,
      excludeHolidays: true,
    });
    expect(standardWeekend.totalDays).toBe(2);
    expect(standardWeekend.excludedWeeklyOffDays).toBe(2);
    expect(standardWeekend.leaveDates).toEqual(["2026-12-04", "2026-12-07"]);

    // Custom workweek with Fri/Sat [5,6] weekly offs (e.g. Middle East team) -> Sun + Mon = 2 days
    const customOffs = calculateLeaveDuration({
      startDateStr: "2026-12-04",
      endDateStr: "2026-12-07",
      weeklyOffDays: [5, 6],
      holidayDateStrings: new Set(["2026-12-07"]),
      excludeWeeklyOffs: true,
      excludeHolidays: true,
    });
    expect(customOffs.excludedWeeklyOffDays).toBe(2); // Fri 4 + Sat 5
    expect(customOffs.excludedHolidayDays).toBe(1); // Mon 7 holiday
    expect(customOffs.totalDays).toBe(1); // Sun 6 only
    expect(customOffs.leaveDates).toEqual(["2026-12-06"]);
  });

  it("includes holidays when policy does not exclude holidays and supports half-day calculation", () => {
    const withHolidaysCounted = calculateLeaveDuration({
      startDateStr: "2026-12-07",
      endDateStr: "2026-12-08",
      weeklyOffDays: [0, 6],
      holidayDateStrings: new Set(["2026-12-07"]),
      excludeWeeklyOffs: true,
      excludeHolidays: false,
    });
    expect(withHolidaysCounted.totalDays).toBe(2);
    expect(withHolidaysCounted.excludedHolidayDays).toBe(0);

    const halfDay = calculateLeaveDuration({
      startDateStr: "2026-12-08",
      endDateStr: "2026-12-08",
      isHalfDay: true,
      weeklyOffDays: [0, 6],
      holidayDateStrings: new Set(),
      excludeWeeklyOffs: true,
      excludeHolidays: true,
    });
    expect(halfDay.totalDays).toBe(0.5);

    const halfDayOnHoliday = calculateLeaveDuration({
      startDateStr: "2026-12-25",
      endDateStr: "2026-12-25",
      isHalfDay: true,
      weeklyOffDays: [0, 6],
      holidayDateStrings: new Set(["2026-12-25"]),
      excludeWeeklyOffs: true,
      excludeHolidays: true,
    });
    expect(halfDayOnHoliday.totalDays).toBe(0);
  });

  it("computes accurate closing/available balance from ledger components", () => {
    const avail = computeAvailableBalance({
      openingBalance: 2,
      annualAllocation: 12,
      accruedBalance: 1.5,
      carryForwardDays: 3,
      manualAdjustmentDays: -1,
      usedDays: 4.5,
      pendingDays: 1,
      expiredDays: 0.5,
      encashedDays: 1,
    });
    expect(avail).toBe(10.5);
  });
});

describe("Phase 4 RBAC Permissions & Leave Schemas", () => {
  it("enforces leave RBAC across ADMIN, MANAGER, and EMPLOYEE", () => {
    expect(hasPermission("EMPLOYEE", PERMISSIONS.LEAVE_SELF)).toBe(true);
    expect(hasPermission("EMPLOYEE", PERMISSIONS.LEAVE_APPROVE)).toBe(false);
    expect(hasPermission("EMPLOYEE", PERMISSIONS.LEAVE_POLICY_MANAGE)).toBe(false);

    expect(hasPermission("MANAGER", PERMISSIONS.LEAVE_READ_TEAM)).toBe(true);
    expect(hasPermission("MANAGER", PERMISSIONS.LEAVE_APPROVE)).toBe(true);
    expect(hasPermission("MANAGER", PERMISSIONS.REPORTS_LEAVE)).toBe(true);
    expect(hasPermission("MANAGER", PERMISSIONS.LEAVE_BALANCE_ADJUST)).toBe(false);

    expect(hasPermission("ADMIN", PERMISSIONS.LEAVE_POLICY_MANAGE)).toBe(true);
    expect(hasPermission("ADMIN", PERMISSIONS.LEAVE_BALANCE_ADJUST)).toBe(true);
    expect(hasPermission("ADMIN", PERMISSIONS.LEAVE_MANAGE)).toBe(true);
  });

  it("validates leave types, policies, applications, and balance adjustment schemas", () => {
    expect(
      upsertLeaveTypeSchema.safeParse({
        name: "Casual Leave",
        code: "cl",
        isPaid: true,
        maxAnnualAllocation: 12,
      }).success
    ).toBe(true);

    expect(
      upsertLeavePolicySchema.safeParse({
        name: "Standard Full-Time Policy",
        code: "STD-2026",
        effectiveFrom: "2026-01-01",
        rules: [
          {
            leaveTypeId: "11111111-1111-4111-8111-111111111111",
            annualAllocation: 12,
          },
        ],
      }).success
    ).toBe(true);

    expect(
      assignLeavePolicySchema.safeParse({
        policyId: "11111111-1111-4111-8111-111111111111",
        effectiveFrom: "2026-12-01",
      }).success
    ).toBe(false);

    expect(
      applyLeaveSchema.safeParse({
        leaveTypeId: "11111111-1111-4111-8111-111111111111",
        startDate: "2026-12-10",
        endDate: "2026-12-10",
        isHalfDay: true,
        reason: "Medical appointment in morning",
      }).success
    ).toBe(false); // Missing halfDaySession

    expect(
      applyLeaveSchema.safeParse({
        leaveTypeId: "11111111-1111-4111-8111-111111111111",
        startDate: "2026-12-10",
        endDate: "2026-12-10",
        isHalfDay: true,
        halfDaySession: "FIRST_HALF",
        reason: "Medical appointment in morning",
      }).success
    ).toBe(true);

    expect(
      manualBalanceAdjustmentSchema.safeParse({
        employeeId: "11111111-1111-4111-8111-111111111111",
        leaveTypeId: "22222222-2222-4222-8222-222222222222",
        year: 2026,
        daysDelta: 2,
        reason: "Comp-off credit for weekend migration",
      }).success
    ).toBe(true);
  });
});
