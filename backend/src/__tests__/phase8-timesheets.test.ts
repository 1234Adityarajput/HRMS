import { describe, expect, it } from "vitest";
import { hasPermission, PERMISSIONS } from "@/lib/permissions/rbac";
import {
  reviewTimesheetSchema,
  startTimerSchema,
  submitTimesheetSchema,
  timesheetEntrySchema,
  timesheetPolicySchema,
} from "@/modules/timesheets/schemas/timesheet.schema";

describe("Phase 8: Timesheet Management", () => {
  it("grants ADMIN, MANAGER, and EMPLOYEE appropriate timesheet permissions", () => {
    expect(hasPermission("ADMIN", PERMISSIONS.TIMESHEET_POLICY_MANAGE)).toBe(true);
    expect(hasPermission("ADMIN", PERMISSIONS.TIMESHEET_MANAGE)).toBe(true);
    expect(hasPermission("MANAGER", PERMISSIONS.TIMESHEET_APPROVE)).toBe(true);
    expect(hasPermission("MANAGER", PERMISSIONS.TIMESHEET_READ_TEAM)).toBe(true);
    expect(hasPermission("EMPLOYEE", PERMISSIONS.TIMESHEET_SELF)).toBe(true);
    expect(hasPermission("EMPLOYEE", PERMISSIONS.TIMESHEET_APPROVE)).toBe(false);
    expect(hasPermission("EMPLOYEE", PERMISSIONS.TIMESHEET_POLICY_MANAGE)).toBe(false);
  });

  it("validates timesheetEntrySchema and submitTimesheetSchema", () => {
    const entry = timesheetEntrySchema.safeParse({
      projectId: "11111111-1111-4111-8111-111111111111",
      workDate: "2026-12-05",
      startTime: "2026-12-05T09:00:00Z",
      endTime: "2026-12-05T17:00:00Z",
      breakMinutes: 60,
    });
    expect(entry.success).toBe(true);

    const submit = submitTimesheetSchema.safeParse({
      periodType: "WEEKLY",
      periodStart: "2026-12-01",
      periodEnd: "2026-12-07",
    });
    expect(submit.success).toBe(true);
  });

  it("validates reviewTimesheetSchema, startTimerSchema, and timesheetPolicySchema", () => {
    expect(
      reviewTimesheetSchema.safeParse({ action: "APPROVED" }).success
    ).toBe(true);
    expect(
      startTimerSchema.safeParse({
        projectId: "11111111-1111-4111-8111-111111111111",
      }).success
    ).toBe(true);
    expect(
      timesheetPolicySchema.safeParse({
        dailyMaxHours: 12,
        weeklyTargetHours: 40,
        weeklyMaxHours: 60,
        overtimeThresholdDaily: 8,
        allowFutureEntries: false,
        requireTaskSelection: true,
        allowHolidayLogging: false,
      }).success
    ).toBe(true);
  });
});
