import { describe, expect, it } from "vitest";
import { hasPermission, PERMISSIONS } from "@/lib/permissions/rbac";
import {
  createSettlementSchema,
  reviewResignationSchema,
  submitResignationSchema,
  updateClearanceTaskSchema,
} from "@/modules/exit/schemas/exit.schema";

describe("Phase 18: Resignation & Exit Management", () => {
  it("grants ADMIN, MANAGER, and EMPLOYEE appropriate exit permissions", () => {
    expect(hasPermission("ADMIN", PERMISSIONS.EXIT_MANAGE)).toBe(true);
    expect(hasPermission("ADMIN", PERMISSIONS.SETTLEMENT_MANAGE)).toBe(true);
    expect(hasPermission("MANAGER", PERMISSIONS.EXIT_APPROVE)).toBe(true);
    expect(hasPermission("MANAGER", PERMISSIONS.SETTLEMENT_MANAGE)).toBe(false);
    expect(hasPermission("EMPLOYEE", PERMISSIONS.EXIT_SELF)).toBe(true);
    expect(hasPermission("EMPLOYEE", PERMISSIONS.EXIT_APPROVE)).toBe(false);
  });

  it("validates exit schemas", () => {
    expect(
      submitResignationSchema.safeParse({
        resignationDate: "2026-12-05",
        proposedLastDay: "2027-01-04",
        noticePeriodDays: 30,
        reason: "Career Growth",
      }).success
    ).toBe(true);

    expect(
      reviewResignationSchema.safeParse({ action: "HR_APPROVED" }).success
    ).toBe(true);

    expect(
      updateClearanceTaskSchema.safeParse({ status: "COMPLETED" }).success
    ).toBe(true);

    expect(
      createSettlementSchema.safeParse({
        totalEarnings: 50000,
        totalDeduct: 5000,
        markPaid: true,
      }).success
    ).toBe(true);
  });
});
