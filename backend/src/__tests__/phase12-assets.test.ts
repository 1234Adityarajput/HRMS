import { describe, expect, it } from "vitest";
import { hasPermission, PERMISSIONS } from "@/lib/permissions/rbac";
import {
  allocateAssetSchema,
  createAssetCategorySchema,
  createAssetSchema,
  createLicenseSchema,
} from "@/modules/assets/schemas/asset.schema";

describe("Phase 12: Asset Management", () => {
  it("grants ADMIN, MANAGER, and EMPLOYEE appropriate asset permissions", () => {
    expect(hasPermission("ADMIN", PERMISSIONS.ASSET_MANAGE)).toBe(true);
    expect(hasPermission("MANAGER", PERMISSIONS.ASSET_APPROVE)).toBe(true);
    expect(hasPermission("MANAGER", PERMISSIONS.ASSET_MANAGE)).toBe(false);
    expect(hasPermission("EMPLOYEE", PERMISSIONS.ASSET_SELF)).toBe(true);
    expect(hasPermission("EMPLOYEE", PERMISSIONS.ASSET_APPROVE)).toBe(false);
  });

  it("validates asset schemas", () => {
    expect(
      createAssetCategorySchema.safeParse({ name: "Laptop" }).success
    ).toBe(true);
    expect(
      createAssetSchema.safeParse({
        categoryId: "11111111-1111-4111-8111-111111111111",
        name: "MacBook Pro 14",
        serialNumber: "SN-MBP-001",
      }).success
    ).toBe(true);
    expect(
      allocateAssetSchema.safeParse({
        assetId: "11111111-1111-4111-8111-111111111111",
        employeeId: "22222222-2222-4222-8222-222222222222",
      }).success
    ).toBe(true);
    expect(
      createLicenseSchema.safeParse({
        softwareName: "Figma Organization",
        totalSeats: 25,
      }).success
    ).toBe(true);
  });
});
