import { describe, expect, it } from "vitest";
import { hasPermission, PERMISSIONS } from "@/lib/permissions/rbac";
import {
  createCycleSchema,
  createGoalSchema,
  createKpiSchema,
  managerReviewSchema,
  selfAssessmentSchema,
} from "@/modules/performance/schemas/performance.schema";

describe("Phase 9: Performance Management", () => {
  it("grants ADMIN, MANAGER, and EMPLOYEE appropriate performance permissions", () => {
    expect(hasPermission("ADMIN", PERMISSIONS.PERFORMANCE_MANAGE)).toBe(true);
    expect(hasPermission("ADMIN", PERMISSIONS.PERFORMANCE_PIP_MANAGE)).toBe(true);
    expect(hasPermission("MANAGER", PERMISSIONS.PERFORMANCE_REVIEW)).toBe(true);
    expect(hasPermission("MANAGER", PERMISSIONS.PERFORMANCE_MANAGE)).toBe(false);
    expect(hasPermission("EMPLOYEE", PERMISSIONS.PERFORMANCE_SELF)).toBe(true);
    expect(hasPermission("EMPLOYEE", PERMISSIONS.PERFORMANCE_REVIEW)).toBe(false);
  });

  it("validates createCycleSchema, createGoalSchema, and createKpiSchema", () => {
    expect(
      createCycleSchema.safeParse({
        name: "Q4 2026 Review",
        frequency: "QUARTERLY",
        startDate: "2026-10-01",
        endDate: "2026-12-31",
      }).success
    ).toBe(true);

    expect(
      createGoalSchema.safeParse({
        title: "Reduce API p95 latency by 25%",
        priority: "HIGH",
      }).success
    ).toBe(true);

    expect(
      createKpiSchema.safeParse({
        name: "On-time Delivery",
        category: "Timeliness",
        targetValue: 95,
        weightage: 30,
      }).success
    ).toBe(true);
  });

  it("validates selfAssessmentSchema and managerReviewSchema", () => {
    expect(
      selfAssessmentSchema.safeParse({
        selfRating: 4,
        selfAchievements: "Delivered Phase 7 and Phase 8 ahead of schedule.",
        submit: true,
      }).success
    ).toBe(true);

    expect(
      managerReviewSchema.safeParse({
        managerRating: 4.5,
        managerStrengths: "Strong ownership and architecture.",
        managerFeedback: "Keep up the great work.",
        action: "SUBMIT",
      }).success
    ).toBe(true);
  });
});
