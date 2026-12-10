import { describe, expect, it } from "vitest";
import {
  PERMISSIONS,
  ROLE_PERMISSIONS,
  hasPermission,
  assertPermission,
} from "@/lib/permissions/rbac";
import { isFullAccessRole } from "@/types/auth";
import { changePasswordSchema } from "@/modules/auth/schemas/auth.schema";

describe("Phase 19: Cross-Module RBAC & Security Boundaries", () => {
  it("grants full HRMS permissions to SUPER_ADMIN, ADMIN, and HR", () => {
    for (const fullRole of ["SUPER_ADMIN", "ADMIN", "HR"] as const) {
      expect(isFullAccessRole(fullRole)).toBe(true);
      expect(hasPermission(fullRole, PERMISSIONS.EMPLOYEE_MANAGE)).toBe(true);
      expect(hasPermission(fullRole, PERMISSIONS.DOCUMENT_VERIFY)).toBe(true);
      expect(hasPermission(fullRole, PERMISSIONS.EXIT_MANAGE)).toBe(true);
      expect(hasPermission(fullRole, PERMISSIONS.SETTINGS_MANAGE)).toBe(true);
    }
    expect(isFullAccessRole("MANAGER")).toBe(false);
    expect(isFullAccessRole("EMPLOYEE")).toBe(false);
  });

  it("enforces strict separation between ADMIN, MANAGER, and EMPLOYEE permissions", () => {
    // Settlement & Payroll sensitive operations must be ADMIN-only
    expect(hasPermission("ADMIN", PERMISSIONS.SETTLEMENT_MANAGE)).toBe(true);
    expect(hasPermission("MANAGER", PERMISSIONS.SETTLEMENT_MANAGE)).toBe(false);
    expect(hasPermission("EMPLOYEE", PERMISSIONS.SETTLEMENT_MANAGE)).toBe(false);

    // Resignation/Exit management vs self-service
    expect(hasPermission("ADMIN", PERMISSIONS.EXIT_MANAGE)).toBe(true);
    expect(hasPermission("MANAGER", PERMISSIONS.EXIT_MANAGE)).toBe(false);
    expect(hasPermission("EMPLOYEE", PERMISSIONS.EXIT_MANAGE)).toBe(false);
    expect(hasPermission("EMPLOYEE", PERMISSIONS.EXIT_SELF)).toBe(true);

    // Expense reimbursement vs submission
    expect(hasPermission("ADMIN", PERMISSIONS.EXPENSE_REIMBURSE)).toBe(true);
    expect(hasPermission("MANAGER", PERMISSIONS.EXPENSE_REIMBURSE)).toBe(false);
    expect(hasPermission("EMPLOYEE", PERMISSIONS.EXPENSE_REIMBURSE)).toBe(false);
    expect(hasPermission("EMPLOYEE", PERMISSIONS.EXPENSE_SELF)).toBe(true);

    // Document verification must be ADMIN-only
    expect(hasPermission("ADMIN", PERMISSIONS.DOCUMENT_VERIFY)).toBe(true);
    expect(hasPermission("MANAGER", PERMISSIONS.DOCUMENT_VERIFY)).toBe(false);
    expect(hasPermission("EMPLOYEE", PERMISSIONS.DOCUMENT_VERIFY)).toBe(false);
  });

  it("throws ForbiddenError when assertPermission is called for unauthorized roles", () => {
    expect(() => assertPermission("EMPLOYEE", PERMISSIONS.EMPLOYEE_MANAGE)).toThrow();
    expect(() => assertPermission("MANAGER", PERMISSIONS.SETTLEMENT_MANAGE)).toThrow();
    expect(() => assertPermission("EMPLOYEE", PERMISSIONS.DOCUMENT_VERIFY)).toThrow();
    expect(() => assertPermission("ADMIN", PERMISSIONS.EMPLOYEE_MANAGE)).not.toThrow();
  });

  it("ensures every role has a valid, non-empty permission set", () => {
    expect(ROLE_PERMISSIONS.ADMIN.length).toBeGreaterThan(ROLE_PERMISSIONS.MANAGER.length);
    expect(ROLE_PERMISSIONS.MANAGER.length).toBeGreaterThan(ROLE_PERMISSIONS.EMPLOYEE.length);
    expect(ROLE_PERMISSIONS.EMPLOYEE.length).toBeGreaterThan(0);
  });

  it("enforces changePasswordSchema old/new/confirm validation", () => {
    expect(
      changePasswordSchema.safeParse({
        email: "emp@company.com",
        oldPassword: "OldPassword@1",
        newPassword: "OldPassword@1",
        confirmPassword: "OldPassword@1",
      }).success
    ).toBe(false);

    expect(
      changePasswordSchema.safeParse({
        email: "emp@company.com",
        oldPassword: "OldPassword@1",
        newPassword: "NewPassword@2",
        confirmPassword: "MismatchPassword@2",
      }).success
    ).toBe(false);

    expect(
      changePasswordSchema.safeParse({
        email: "emp@company.com",
        oldPassword: "OldPassword@1",
        newPassword: "NewPassword@2",
        confirmPassword: "NewPassword@2",
      }).success
    ).toBe(true);
  });
});
