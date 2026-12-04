import { describe, expect, it } from "vitest";
import {
  hashPassword,
  hashToken,
  timingSafeTokenEqual,
  verifyPassword,
} from "@/lib/auth/password";
import {
  PERMISSIONS,
  assertPermission,
  assertRole,
  hasAnyRole,
  hasPermission,
} from "@/lib/permissions/rbac";
import { ForbiddenError } from "@/utils/errors";
import { buildCsvExport } from "@/utils/export";
import { buildPaginationMeta, normalizePagination } from "@/utils/pagination";
import { rateLimiter } from "@/utils/rate-limit";
import {
  buildCaseInsensitiveSearchFilter,
  normalizeSearchTerm,
  resolveAllowedSortField,
} from "@/utils/search-filter";
import { wouldCreateReportingCycle } from "@/modules/managers/services/manager.service";
import { createEmployeeSchema } from "@/modules/employees/schemas/employee.schema";

describe("Backend RBAC permissions and role enforcement", () => {
  it("grants full foundation permissions to ADMIN", () => {
    expect(hasPermission("ADMIN", PERMISSIONS.EMPLOYEE_MANAGE)).toBe(true);
    expect(hasPermission("ADMIN", PERMISSIONS.AUDIT_READ)).toBe(true);
    expect(hasPermission("ADMIN", PERMISSIONS.SETTINGS_MANAGE)).toBe(true);
  });

  it("restricts MANAGER and EMPLOYEE appropriately", () => {
    expect(hasPermission("MANAGER", PERMISSIONS.EMPLOYEE_READ_TEAM)).toBe(true);
    expect(hasPermission("MANAGER", PERMISSIONS.SETTINGS_MANAGE)).toBe(false);
    expect(hasPermission("EMPLOYEE", PERMISSIONS.EMPLOYEE_READ_SELF)).toBe(true);
    expect(hasPermission("EMPLOYEE", PERMISSIONS.EMPLOYEE_READ_ALL)).toBe(false);
  });

  it("throws ForbiddenError when role or permission assertion fails", () => {
    expect(hasAnyRole("EMPLOYEE", ["ADMIN", "MANAGER"])).toBe(false);
    expect(() => assertRole("EMPLOYEE", ["ADMIN"])).toThrow(ForbiddenError);
    expect(() =>
      assertPermission("MANAGER", PERMISSIONS.ROLE_MANAGE)
    ).toThrow(ForbiddenError);
  });
});

describe("Backend password & token cryptography", () => {
  it("hashes and verifies passwords with bcrypt", async () => {
    const hash = await hashPassword("Str0ng!Pass#2026");
    expect(hash).not.toContain("Str0ng!Pass#2026");
    expect(await verifyPassword("Str0ng!Pass#2026", hash)).toBe(true);
    expect(await verifyPassword("WrongPassword", hash)).toBe(false);
  });

  it("hashes tokens deterministically and compares safely", () => {
    const digestA = hashToken("sample-token-123");
    const digestB = hashToken("sample-token-123");
    expect(digestA).toBe(digestB);
    expect(timingSafeTokenEqual(digestA, digestB)).toBe(true);
    expect(timingSafeTokenEqual("abc", "abcd")).toBe(false);
  });
});

describe("Backend pagination, search, rate-limiting & export utilities", () => {
  it("clamps pagination bounds safely", () => {
    const params = normalizePagination("2", "500");
    expect(params).toEqual({ page: 2, pageSize: 100, skip: 100, take: 100 });
    expect(buildPaginationMeta(2, 20, 45)).toEqual({
      page: 2,
      pageSize: 20,
      totalItems: 45,
      totalPages: 3,
      hasNextPage: true,
      hasPreviousPage: true,
    });
  });

  it("builds safe search and sort clauses", () => {
    expect(normalizeSearchTerm("   ")).toBeUndefined();
    expect(
      resolveAllowedSortField("invalid", ["createdAt", "name"] as const, "createdAt")
    ).toBe("createdAt");
    expect(
      buildCaseInsensitiveSearchFilter("alice", ["firstName", "workEmail"])
    ).toEqual({
      OR: [
        { firstName: { contains: "alice", mode: "insensitive" } },
        { workEmail: { contains: "alice", mode: "insensitive" } },
      ],
    });
  });

  it("enforces rate limit windows", () => {
    const key = "test:bucket:1";
    rateLimiter.reset(key);
    expect(rateLimiter.check(key, { windowMs: 60_000, maxRequests: 2 }).allowed).toBe(true);
    expect(rateLimiter.check(key, { windowMs: 60_000, maxRequests: 2 }).allowed).toBe(true);
    expect(rateLimiter.check(key, { windowMs: 60_000, maxRequests: 2 }).allowed).toBe(false);
  });

  it("escapes RFC-4180 CSV cells properly", () => {
    const csv = buildCsvExport({
      filename: "employees",
      title: "Employees",
      generatedAt: "2026-12-04T00:00:00Z",
      generatedBy: "System",
      columns: [
        { key: "code", header: "Code" },
        { key: "name", header: "Name" },
      ],
      rows: [{ code: "EMP-01", name: 'Doe, "Jane"' }],
    });
    expect(csv.filename).toBe("employees.csv");
    expect(csv.content).toBe('Code,Name\r\nEMP-01,"Doe, ""Jane"""');
  });
});

describe("Manager reporting hierarchy cycle detection & employee validation", () => {
  it("detects self-assignment, direct loops, and transitive loops", () => {
    const edges = [
      { employeeId: "emp-b", managerId: "emp-a" },
      { employeeId: "emp-c", managerId: "emp-b" },
    ];

    expect(wouldCreateReportingCycle(edges, "emp-a", "emp-a")).toBe(true);
    expect(wouldCreateReportingCycle(edges, "emp-a", "emp-b")).toBe(true);
    expect(wouldCreateReportingCycle(edges, "emp-a", "emp-c")).toBe(true);
    expect(wouldCreateReportingCycle(edges, "emp-d", "emp-c")).toBe(false);
  });

  it("validates required employee fields and rejects malformed codes", () => {
    const invalid = createEmployeeSchema.safeParse({
      employeeCode: "bad code!",
      firstName: "",
      lastName: "Doe",
      workEmail: "not-an-email",
      joiningDate: "2026-01-15",
    });
    expect(invalid.success).toBe(false);

    const valid = createEmployeeSchema.safeParse({
      employeeCode: "EMP-1002",
      firstName: "Aarav",
      lastName: "Mehta",
      workEmail: "aarav.mehta@company.com",
      joiningDate: "2026-01-15",
      skills: ["TypeScript", "PostgreSQL"],
    });
    expect(valid.success).toBe(true);
  });
});
