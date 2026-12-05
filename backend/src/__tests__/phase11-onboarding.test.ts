import { describe, expect, it } from "vitest";
import { hasPermission, PERMISSIONS } from "@/lib/permissions/rbac";
import {
  createWorkflowSchema,
  initiateOnboardingSchema,
  verifyDocSchema,
} from "@/modules/onboarding/schemas/onboarding.schema";

describe("Phase 11: Employee Onboarding Management", () => {
  it("grants ADMIN, MANAGER, and EMPLOYEE appropriate onboarding permissions", () => {
    expect(hasPermission("ADMIN", PERMISSIONS.ONBOARDING_ACTIVATE)).toBe(true);
    expect(hasPermission("ADMIN", PERMISSIONS.ONBOARDING_VERIFY)).toBe(true);
    expect(hasPermission("MANAGER", PERMISSIONS.ONBOARDING_READ)).toBe(true);
    expect(hasPermission("MANAGER", PERMISSIONS.ONBOARDING_ACTIVATE)).toBe(false);
    expect(hasPermission("EMPLOYEE", PERMISSIONS.ONBOARDING_SELF)).toBe(true);
    expect(hasPermission("EMPLOYEE", PERMISSIONS.ONBOARDING_VERIFY)).toBe(false);
  });

  it("validates createWorkflowSchema, initiateOnboardingSchema, and verifyDocSchema", () => {
    expect(
      createWorkflowSchema.safeParse({
        name: "Engineering Onboarding",
      }).success
    ).toBe(true);

    expect(
      initiateOnboardingSchema.safeParse({
        employeeId: "11111111-1111-4111-8111-111111111111",
        startDate: "2026-12-15",
      }).success
    ).toBe(true);

    expect(
      verifyDocSchema.safeParse({
        status: "VERIFIED",
      }).success
    ).toBe(true);
  });
});
