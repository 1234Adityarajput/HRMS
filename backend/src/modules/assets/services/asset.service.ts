import { prisma } from "@/lib/db/prisma";
import { recordAuditLog } from "@/modules/audit/services/audit.service";
import { sendNotification } from "@/modules/notifications/services/notification.service";
import { getPrimaryCompany } from "@/repositories/company.repository";
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from "@/utils/errors";
import type { AuthenticatedUser } from "@/types/auth";
import type { AssetRequestStatus } from "@/generated/prisma/client";

export async function getAssetDashboard() {
  const company = await getPrimaryCompany();
  if (!company) throw new NotFoundError("Company not found.");

  const [assets, pendingRequests, licenses] = await Promise.all([
    prisma.asset.findMany({
      where: { companyId: company.id, isActive: true },
      select: { status: true },
    }),
    prisma.assetRequest.count({
      where: { companyId: company.id, status: "PENDING" },
    }),
    prisma.softwareLicense.count({ where: { companyId: company.id } }),
  ]);

  return {
    totalAssets: assets.length,
    available: assets.filter((a) => a.status === "AVAILABLE").length,
    allocated: assets.filter((a) => a.status === "ALLOCATED").length,
    underMaintenance: assets.filter((a) => a.status === "UNDER_MAINTENANCE")
      .length,
    damaged: assets.filter((a) => a.status === "DAMAGED").length,
    retired: assets.filter(
      (a) => a.status === "RETIRED" || a.status === "DISPOSED"
    ).length,
    pendingRequests,
    totalLicenses: licenses,
  };
}

export async function listAssetCategories() {
  const company = await getPrimaryCompany();
  if (!company) throw new NotFoundError("Company not found.");
  return prisma.assetCategory.findMany({
    where: { companyId: company.id, isActive: true },
    include: { _count: { select: { assets: true } } },
    orderBy: { name: "asc" },
  });
}

export async function createAssetCategory(input: {
  name: string;
  description?: string | null;
}) {
  const company = await getPrimaryCompany();
  if (!company) throw new NotFoundError("Company not found.");

  const existing = await prisma.assetCategory.findUnique({
    where: {
      companyId_name: { companyId: company.id, name: input.name.trim() },
    },
  });
  if (existing) {
    throw new ConflictError(`Category '${input.name}' already exists.`);
  }

  return prisma.assetCategory.create({
    data: {
      companyId: company.id,
      name: input.name.trim(),
      description: input.description ?? null,
    },
  });
}

export async function listAssets(search?: string) {
  const company = await getPrimaryCompany();
  if (!company) throw new NotFoundError("Company not found.");

  return prisma.asset.findMany({
    where: {
      companyId: company.id,
      isActive: true,
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: "insensitive" } },
              { assetCode: { contains: search, mode: "insensitive" } },
              { serialNumber: { contains: search, mode: "insensitive" } },
            ],
          }
        : {}),
    },
    include: {
      category: { select: { id: true, name: true } },
      allocations: {
        where: { isActive: true },
        include: {
          employee: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              employeeCode: true,
            },
          },
        },
        take: 1,
      },
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function createAsset(
  actor: AuthenticatedUser,
  input: {
    categoryId: string;
    name: string;
    serialNumber?: string | null;
    manufacturer?: string | null;
    model?: string | null;
    purchaseDate?: string | null;
    purchasePrice?: number | null;
    warrantyEnd?: string | null;
  }
) {
  const company = await getPrimaryCompany();
  if (!company) throw new NotFoundError("Company not found.");

  if (input.serialNumber) {
    const dup = await prisma.asset.findUnique({
      where: { serialNumber: input.serialNumber.trim() },
    });
    if (dup) {
      throw new ConflictError(
        `Serial number '${input.serialNumber}' already exists.`
      );
    }
  }

  const count = await prisma.asset.count({ where: { companyId: company.id } });
  const assetCode = `AST-${String(count + 1).padStart(4, "0")}-${Math.floor(10 + Math.random() * 90)}`;

  const asset = await prisma.asset.create({
    data: {
      companyId: company.id,
      categoryId: input.categoryId,
      assetCode,
      name: input.name.trim(),
      serialNumber: input.serialNumber?.trim() || null,
      manufacturer: input.manufacturer ?? null,
      model: input.model ?? null,
      purchaseDate: input.purchaseDate ? new Date(input.purchaseDate) : null,
      purchasePrice: input.purchasePrice ?? null,
      warrantyEnd: input.warrantyEnd ? new Date(input.warrantyEnd) : null,
      status: "AVAILABLE",
    },
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "ASSET_CREATE",
    entityType: "Asset",
    entityId: asset.id,
    summary: `Created asset ${asset.assetCode} (${asset.name})`,
  });

  return asset;
}

export async function allocateAsset(
  actor: AuthenticatedUser,
  input: {
    assetId: string;
    employeeId: string;
    conditionOut: string;
    notes?: string | null;
  }
) {
  const asset = await prisma.asset.findUnique({
    where: { id: input.assetId },
    include: { allocations: { where: { isActive: true } } },
  });
  if (!asset) throw new NotFoundError("Asset not found.");
  if (asset.status === "RETIRED" || asset.status === "DISPOSED") {
    throw new BadRequestError("Retired or disposed assets cannot be allocated.");
  }
  if (asset.allocations.length > 0 || asset.status === "ALLOCATED") {
    throw new ConflictError("Asset is already actively allocated.");
  }

  const emp = await prisma.employee.findUnique({
    where: { id: input.employeeId },
    select: { id: true, userId: true, firstName: true, lastName: true },
  });
  if (!emp) throw new NotFoundError("Employee not found.");

  const allocation = await prisma.$transaction(async (tx) => {
    const alloc = await tx.assetAllocation.create({
      data: {
        assetId: asset.id,
        employeeId: emp.id,
        conditionOut: input.conditionOut,
        notes: input.notes ?? null,
        isActive: true,
      },
    });
    await tx.asset.update({
      where: { id: asset.id },
      data: { status: "ALLOCATED" },
    });
    return alloc;
  });

  if (emp.userId) {
    await sendNotification({
      userId: emp.userId,
      type: "ASSET_ALLOCATED",
      title: "Asset Allocated",
      message: `${asset.assetCode} (${asset.name}) has been allocated to you.`,
      linkUrl: `/assets`,
    });
  }

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "ASSET_ALLOCATE",
    entityType: "AssetAllocation",
    entityId: allocation.id,
    summary: `Allocated ${asset.assetCode} to ${emp.firstName} ${emp.lastName}`,
  });

  return allocation;
}

export async function returnAsset(
  actor: AuthenticatedUser,
  allocationId: string,
  conditionIn = "GOOD"
) {
  const alloc = await prisma.assetAllocation.findUnique({
    where: { id: allocationId },
    include: { asset: { select: { id: true, assetCode: true } } },
  });
  if (!alloc || !alloc.isActive) {
    throw new NotFoundError("Active allocation not found.");
  }

  const updated = await prisma.$transaction(async (tx) => {
    const next = await tx.assetAllocation.update({
      where: { id: allocationId },
      data: { isActive: false, returnedAt: new Date(), conditionIn },
    });
    await tx.asset.update({
      where: { id: alloc.assetId },
      data: {
        status: conditionIn === "DAMAGED" ? "DAMAGED" : "AVAILABLE",
        condition: conditionIn,
      },
    });
    return next;
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "ASSET_RETURN",
    entityType: "AssetAllocation",
    entityId: allocationId,
    summary: `Returned asset ${alloc.asset.assetCode} (${conditionIn})`,
  });

  return updated;
}

export async function listAssetRequests(actor: AuthenticatedUser) {
  const company = await getPrimaryCompany();
  if (!company) throw new NotFoundError("Company not found.");

  return prisma.assetRequest.findMany({
    where: {
      companyId: company.id,
      ...(actor.role === "EMPLOYEE"
        ? { employeeId: actor.employeeId ?? "" }
        : {}),
    },
    include: {
      employee: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          employeeCode: true,
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function createAssetRequest(
  actor: AuthenticatedUser,
  input: { assetType: string; justification: string }
) {
  if (!actor.employeeId) {
    throw new ForbiddenError("Only employees can submit asset requests.");
  }
  const company = await getPrimaryCompany();
  if (!company) throw new NotFoundError("Company not found.");

  return prisma.assetRequest.create({
    data: {
      companyId: company.id,
      employeeId: actor.employeeId,
      assetType: input.assetType.trim(),
      justification: input.justification,
      status: "PENDING",
    },
  });
}

export async function reviewAssetRequest(
  actor: AuthenticatedUser,
  id: string,
  status: AssetRequestStatus,
  reviewComment?: string | null
) {
  const updated = await prisma.assetRequest.update({
    where: { id },
    data: { status, reviewComment: reviewComment ?? null },
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "ASSET_REQUEST_MANAGE",
    entityType: "AssetRequest",
    entityId: id,
    summary: `Marked asset request as ${status}`,
  });

  return updated;
}

export async function listLicenses() {
  const company = await getPrimaryCompany();
  if (!company) throw new NotFoundError("Company not found.");
  return prisma.softwareLicense.findMany({
    where: { companyId: company.id },
    include: { _count: { select: { assignments: true } } },
    orderBy: { createdAt: "desc" },
  });
}

export async function createLicense(input: {
  softwareName: string;
  vendor?: string | null;
  totalSeats: number;
  expiryDate?: string | null;
}) {
  const company = await getPrimaryCompany();
  if (!company) throw new NotFoundError("Company not found.");

  return prisma.softwareLicense.create({
    data: {
      companyId: company.id,
      softwareName: input.softwareName.trim(),
      vendor: input.vendor ?? null,
      totalSeats: input.totalSeats,
      expiryDate: input.expiryDate ? new Date(input.expiryDate) : null,
    },
  });
}
