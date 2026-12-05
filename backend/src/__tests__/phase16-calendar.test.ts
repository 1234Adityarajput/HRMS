import { describe, expect, it } from "vitest";
import { hasPermission, PERMISSIONS } from "@/lib/permissions/rbac";
import {
  createCompanyEventSchema,
  selectOptionalHolidaySchema,
} from "@/modules/calendar/schemas/calendar.schema";

describe("Phase 16: Holiday & Company Calendar Management", () => {
  it("grants ADMIN, MANAGER, and EMPLOYEE appropriate calendar permissions", () => {
    expect(hasPermission("ADMIN", PERMISSIONS.CALENDAR_MANAGE)).toBe(true);
    expect(hasPermission("ADMIN", PERMISSIONS.EVENT_MANAGE)).toBe(true);
    expect(hasPermission("MANAGER", PERMISSIONS.CALENDAR_READ)).toBe(true);
    expect(hasPermission("MANAGER", PERMISSIONS.CALENDAR_MANAGE)).toBe(false);
    expect(hasPermission("EMPLOYEE", PERMISSIONS.CALENDAR_READ)).toBe(true);
  });

  it("validates calendar schemas", () => {
    expect(
      selectOptionalHolidaySchema.safeParse({
        holidayId: "11111111-1111-4111-8111-111111111111",
      }).success
    ).toBe(true);

    expect(
      createCompanyEventSchema.safeParse({
        title: "Annual Townhall",
        category: "Company Meetings",
        startAt: "2026-12-20T10:00:00Z",
        endAt: "2026-12-20T12:00:00Z",
        requiresRegistration: true,
        maxParticipants: 200,
      }).success
    ).toBe(true);
  });
});
