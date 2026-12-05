import { describe, expect, it } from "vitest";
import { hasPermission, PERMISSIONS } from "@/lib/permissions/rbac";

describe("Phase 17: Reports & Audit Logs Management", () => {
  it("enforces audit log and report permissions per role", () => {
    expect(hasPermission("ADMIN", PERMISSIONS.AUDIT_READ)).toBe(true);
    expect(hasPermission("ADMIN", PERMISSIONS.REPORTS_PAYROLL)).toBe(true);
    expect(hasPermission("MANAGER", PERMISSIONS.AUDIT_READ)).toBe(false);
    expect(hasPermission("MANAGER", PERMISSIONS.REPORTS_PAYROLL)).toBe(false);
    expect(hasPermission("EMPLOYEE", PERMISSIONS.AUDIT_READ)).toBe(false);
  });
});
