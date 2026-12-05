import { describe, expect, it } from "vitest";
import { hasPermission, PERMISSIONS } from "@/lib/permissions/rbac";
import {
  createCandidateSchema,
  createJobOpeningSchema,
  createOfferSchema,
  createRequisitionSchema,
  scheduleInterviewSchema,
} from "@/modules/recruitment/schemas/recruitment.schema";

describe("Phase 10: Recruitment Management", () => {
  it("grants ADMIN, MANAGER, and EMPLOYEE appropriate recruitment permissions", () => {
    expect(hasPermission("ADMIN", PERMISSIONS.RECRUITMENT_MANAGE)).toBe(true);
    expect(hasPermission("ADMIN", PERMISSIONS.RECRUITMENT_OFFER_MANAGE)).toBe(true);
    expect(hasPermission("MANAGER", PERMISSIONS.RECRUITMENT_INTERVIEW)).toBe(true);
    expect(hasPermission("MANAGER", PERMISSIONS.RECRUITMENT_OFFER_MANAGE)).toBe(false);
    expect(hasPermission("EMPLOYEE", PERMISSIONS.RECRUITMENT_MANAGE)).toBe(false);
  });

  it("validates createRequisitionSchema, createJobOpeningSchema, and createCandidateSchema", () => {
    expect(
      createRequisitionSchema.safeParse({
        title: "Senior Backend Engineer",
        vacancies: 2,
        justification: "Scaling Phase 10+ microservices.",
      }).success
    ).toBe(true);

    expect(
      createJobOpeningSchema.safeParse({
        title: "Full-Stack Engineer",
        employmentType: "FULL_TIME",
        vacancies: 1,
        status: "OPEN",
      }).success
    ).toBe(true);

    expect(
      createCandidateSchema.safeParse({
        firstName: "Aarav",
        lastName: "Sharma",
        email: "aarav@example.com",
        source: "LINKEDIN",
      }).success
    ).toBe(true);
  });

  it("validates scheduleInterviewSchema and createOfferSchema", () => {
    expect(
      scheduleInterviewSchema.safeParse({
        applicationId: "11111111-1111-4111-8111-111111111111",
        roundName: "Technical Round 1",
        type: "TECHNICAL",
        scheduledAt: "2026-12-10T10:00:00Z",
      }).success
    ).toBe(true);

    expect(
      createOfferSchema.safeParse({
        applicationId: "11111111-1111-4111-8111-111111111111",
        designation: "Software Engineer",
        offeredSalary: 1200000,
        joiningDate: "2027-01-05",
      }).success
    ).toBe(true);
  });
});
