import { describe, expect, it } from "vitest";
import { hasPermission, PERMISSIONS } from "@/lib/permissions/rbac";
import { wouldCreateReportingCycle } from "@/modules/managers/services/manager.service";
import {
  createTransferSchema,
  updateCompanyProfileSchema,
  upsertBranchSchema,
  upsertCostCenterSchema,
  upsertTeamSchema,
} from "@/modules/org/schemas/org.schema";

describe("Phase 6 Organization Hierarchy, Validation & RBAC", () => {
  it("enforces Phase 6 organization RBAC matrix cleanly across Admin, Manager, Employee", () => {
    expect(hasPermission("ADMIN", PERMISSIONS.BRANCH_MANAGE)).toBe(true);
    expect(hasPermission("ADMIN", PERMISSIONS.TEAM_MANAGE)).toBe(true);
    expect(hasPermission("ADMIN", PERMISSIONS.ORG_TRANSFER_MANAGE)).toBe(true);
    expect(hasPermission("ADMIN", PERMISSIONS.ORG_CHART_READ)).toBe(true);

    // Managers can read org info, manage authorized teams & org reports, but cannot transfer org-wide or manage branches
    expect(hasPermission("MANAGER", PERMISSIONS.TEAM_READ)).toBe(true);
    expect(hasPermission("MANAGER", PERMISSIONS.TEAM_MANAGE)).toBe(true);
    expect(hasPermission("MANAGER", PERMISSIONS.ORG_CHART_READ)).toBe(true);
    expect(hasPermission("MANAGER", PERMISSIONS.REPORTS_ORG)).toBe(true);
    expect(hasPermission("MANAGER", PERMISSIONS.BRANCH_MANAGE)).toBe(false);
    expect(hasPermission("MANAGER", PERMISSIONS.ORG_TRANSFER_MANAGE)).toBe(false);

    // Employees get read-only access to permitted org views only
    expect(hasPermission("EMPLOYEE", PERMISSIONS.BRANCH_READ)).toBe(true);
    expect(hasPermission("EMPLOYEE", PERMISSIONS.DEPARTMENT_READ)).toBe(true);
    expect(hasPermission("EMPLOYEE", PERMISSIONS.TEAM_READ)).toBe(true);
    expect(hasPermission("EMPLOYEE", PERMISSIONS.ORG_CHART_READ)).toBe(true);
    expect(hasPermission("EMPLOYEE", PERMISSIONS.TEAM_MANAGE)).toBe(false);
    expect(hasPermission("EMPLOYEE", PERMISSIONS.ORG_TRANSFER_MANAGE)).toBe(false);
    expect(hasPermission("EMPLOYEE", PERMISSIONS.REPORTS_ORG)).toBe(false);
  });

  it("validates Phase 6 Zod schemas for Company, Branch, CostCenter, Team, and Transfers", () => {
    expect(
      updateCompanyProfileSchema.safeParse({
        name: "Black Grapes Softtech",
        timezone: "Asia/Kolkata",
        currency: "INR",
        requireTransferApproval: true,
        allowMultiTeamMembership: false,
      }).success
    ).toBe(true);

    expect(
      upsertBranchSchema.safeParse({
        name: "Bengaluru HQ",
        code: "BLR-HQ",
        city: "Bengaluru",
        state: "KA",
        country: "India",
        isHeadquarters: true,
      }).success
    ).toBe(true);

    expect(
      upsertCostCenterSchema.safeParse({
        name: "Engineering Delivery",
        code: "CC-ENG",
        annualBudget: 15000000,
      }).success
    ).toBe(true);

    expect(
      upsertTeamSchema.safeParse({
        name: "Platform Core",
        code: "CORE",
        departmentId: "11111111-1111-4111-8111-111111111111",
      }).success
    ).toBe(true);

    expect(
      createTransferSchema.safeParse({
        employeeId: "11111111-1111-4111-8111-111111111111",
        toDepartmentId: "22222222-2222-4222-8222-222222222222",
        effectiveDate: "2026-12-15",
        reason: "Internal team mobility",
      }).success
    ).toBe(true);
  });

  it("prevents self-reporting and multi-hop circular reporting hierarchies", () => {
    const edges = [
      { employeeId: "emp-b", managerId: "emp-a" },
      { employeeId: "emp-c", managerId: "emp-b" },
    ];
    expect(wouldCreateReportingCycle(edges, "emp-a", "emp-a")).toBe(true);
    expect(wouldCreateReportingCycle(edges, "emp-a", "emp-c")).toBe(true);
    expect(wouldCreateReportingCycle(edges, "emp-d", "emp-c")).toBe(false);
  });
});
