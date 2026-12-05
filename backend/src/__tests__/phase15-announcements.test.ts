import { describe, expect, it } from "vitest";
import { hasPermission, PERMISSIONS } from "@/lib/permissions/rbac";
import {
  createAnnouncementCategorySchema,
  createAnnouncementSchema,
  notificationPreferenceSchema,
} from "@/modules/announcements/schemas/announcement.schema";

describe("Phase 15: Announcements & Notifications Management", () => {
  it("grants ADMIN, MANAGER, and EMPLOYEE appropriate announcement permissions", () => {
    expect(hasPermission("ADMIN", PERMISSIONS.ANNOUNCEMENT_MANAGE)).toBe(true);
    expect(hasPermission("MANAGER", PERMISSIONS.ANNOUNCEMENT_READ)).toBe(true);
    expect(hasPermission("MANAGER", PERMISSIONS.ANNOUNCEMENT_MANAGE)).toBe(false);
    expect(hasPermission("EMPLOYEE", PERMISSIONS.ANNOUNCEMENT_READ)).toBe(true);
  });

  it("validates announcement and preference schemas", () => {
    expect(
      createAnnouncementCategorySchema.safeParse({ name: "HR Updates" }).success
    ).toBe(true);
    expect(
      createAnnouncementSchema.safeParse({
        title: "Holiday Notice",
        content: "Office will be closed on Monday.",
        priority: "HIGH",
        status: "PUBLISHED",
      }).success
    ).toBe(true);
    expect(
      notificationPreferenceSchema.safeParse({
        announcementsEnabled: true,
        leaveEnabled: true,
        attendanceEnabled: true,
        payrollEnabled: true,
        expenseEnabled: true,
        documentEnabled: true,
        projectTaskEnabled: true,
        performanceEnabled: true,
      }).success
    ).toBe(true);
  });
});
