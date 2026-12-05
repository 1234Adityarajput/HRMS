import { describe, expect, it } from "vitest";
import { hasPermission, PERMISSIONS } from "@/lib/permissions/rbac";
import {
  createCompanyDocumentSchema,
  createDocumentCategorySchema,
  issueCertificateSchema,
  uploadEmployeeDocumentSchema,
  verifyDocumentSchema,
} from "@/modules/documents/schemas/document.schema";

describe("Phase 14: Documents & Certificates Management", () => {
  it("grants ADMIN, MANAGER, and EMPLOYEE appropriate document permissions", () => {
    expect(hasPermission("ADMIN", PERMISSIONS.DOCUMENT_VERIFY)).toBe(true);
    expect(hasPermission("ADMIN", PERMISSIONS.CERTIFICATE_MANAGE)).toBe(true);
    expect(hasPermission("MANAGER", PERMISSIONS.DOCUMENT_READ)).toBe(true);
    expect(hasPermission("MANAGER", PERMISSIONS.DOCUMENT_VERIFY)).toBe(false);
    expect(hasPermission("EMPLOYEE", PERMISSIONS.DOCUMENT_SELF)).toBe(true);
    expect(hasPermission("EMPLOYEE", PERMISSIONS.CERTIFICATE_MANAGE)).toBe(false);
  });

  it("validates document and certificate schemas", () => {
    expect(
      createDocumentCategorySchema.safeParse({
        name: "Passport",
        hasExpiry: true,
      }).success
    ).toBe(true);

    expect(
      uploadEmployeeDocumentSchema.safeParse({
        categoryId: "11111111-1111-4111-8111-111111111111",
        title: "Aadhaar Card",
        fileName: "aadhaar.pdf",
        fileUrl: "/api/files/aadhaar.pdf",
      }).success
    ).toBe(true);

    expect(
      verifyDocumentSchema.safeParse({ status: "VERIFIED" }).success
    ).toBe(true);

    expect(
      createCompanyDocumentSchema.safeParse({
        title: "Employee Handbook 2026",
        category: "HR Policies",
        fileName: "handbook.pdf",
        fileUrl: "/api/files/handbook.pdf",
        requiresAck: true,
      }).success
    ).toBe(true);

    expect(
      issueCertificateSchema.safeParse({
        employeeId: "11111111-1111-4111-8111-111111111111",
        certificateType: "Employment Certificate",
        issueDate: "2026-12-05",
      }).success
    ).toBe(true);
  });
});
