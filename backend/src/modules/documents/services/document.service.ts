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

export async function getDocumentsDashboard(actor: AuthenticatedUser) {
  const company = await getPrimaryCompany();
  if (!company) throw new NotFoundError("Company not found.");

  const empWhere: Record<string, unknown> = { companyId: company.id };
  if (actor.role === "EMPLOYEE") {
    empWhere.employeeId = actor.employeeId ?? "";
  }

  const today = new Date();
  const soon = new Date(today.getTime() + 30 * 86400000);

  const [empDocs, companyDocs, certificates] = await Promise.all([
    prisma.employeeDocument.findMany({
      where: empWhere,
      select: { status: true, expiryDate: true },
    }),
    prisma.companyDocument.count({
      where: { companyId: company.id, isPublished: true },
    }),
    prisma.issuedCertificate.count({
      where: empWhere,
    }),
  ]);

  return {
    totalEmployeeDocs: empDocs.length,
    pendingVerification: empDocs.filter(
      (d) => d.status === "PENDING_VERIFICATION"
    ).length,
    verified: empDocs.filter((d) => d.status === "VERIFIED").length,
    rejected: empDocs.filter((d) => d.status === "REJECTED").length,
    expiringSoon: empDocs.filter(
      (d) => d.expiryDate && d.expiryDate >= today && d.expiryDate <= soon
    ).length,
    companyDocs,
    certificates,
  };
}

export async function listDocumentCategories() {
  const company = await getPrimaryCompany();
  if (!company) throw new NotFoundError("Company not found.");
  return prisma.documentCategory.findMany({
    where: { companyId: company.id, isActive: true },
    orderBy: { name: "asc" },
  });
}

export async function createDocumentCategory(input: {
  name: string;
  description?: string | null;
  hasExpiry: boolean;
}) {
  const company = await getPrimaryCompany();
  if (!company) throw new NotFoundError("Company not found.");

  const existing = await prisma.documentCategory.findUnique({
    where: {
      companyId_name: { companyId: company.id, name: input.name.trim() },
    },
  });
  if (existing) {
    throw new ConflictError(`Category '${input.name}' already exists.`);
  }

  return prisma.documentCategory.create({
    data: {
      companyId: company.id,
      name: input.name.trim(),
      description: input.description ?? null,
      hasExpiry: input.hasExpiry,
    },
  });
}

export async function listEmployeeDocuments(actor: AuthenticatedUser) {
  const company = await getPrimaryCompany();
  if (!company) throw new NotFoundError("Company not found.");

  return prisma.employeeDocument.findMany({
    where: {
      companyId: company.id,
      ...(actor.role === "EMPLOYEE"
        ? { employeeId: actor.employeeId ?? "" }
        : {}),
    },
    include: {
      category: { select: { id: true, name: true } },
      employee: {
        select: { id: true, firstName: true, lastName: true, employeeCode: true },
      },
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function uploadEmployeeDocument(
  actor: AuthenticatedUser,
  input: {
    categoryId: string;
    title: string;
    referenceNumber?: string | null;
    fileName: string;
    fileUrl: string;
    issueDate?: string | null;
    expiryDate?: string | null;
  }
) {
  if (!actor.employeeId) {
    throw new ForbiddenError("Only employees can upload personal documents.");
  }
  const company = await getPrimaryCompany();
  if (!company) throw new NotFoundError("Company not found.");

  const doc = await prisma.employeeDocument.create({
    data: {
      companyId: company.id,
      employeeId: actor.employeeId,
      categoryId: input.categoryId,
      title: input.title.trim(),
      referenceNumber: input.referenceNumber ?? null,
      fileName: input.fileName.trim(),
      fileUrl: input.fileUrl.trim(),
      issueDate: input.issueDate ? new Date(input.issueDate) : null,
      expiryDate: input.expiryDate ? new Date(input.expiryDate) : null,
      status: "PENDING_VERIFICATION",
    },
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "DOCUMENT_UPLOAD",
    entityType: "EmployeeDocument",
    entityId: doc.id,
    summary: `Uploaded document ${doc.title}`,
  });

  return doc;
}

export async function verifyEmployeeDocument(
  actor: AuthenticatedUser,
  docId: string,
  status: "VERIFIED" | "REJECTED",
  rejectionReason?: string | null
) {
  if (status === "REJECTED" && !rejectionReason?.trim()) {
    throw new BadRequestError("Rejection reason is mandatory.");
  }

  const doc = await prisma.employeeDocument.findUnique({
    where: { id: docId },
    include: { employee: { select: { userId: true } } },
  });
  if (!doc) throw new NotFoundError("Document not found.");

  const updated = await prisma.employeeDocument.update({
    where: { id: docId },
    data: {
      status,
      rejectionReason: status === "REJECTED" ? rejectionReason ?? null : null,
      verifiedById: actor.id,
      verifiedAt: new Date(),
    },
  });

  if (doc.employee.userId) {
    await sendNotification({
      userId: doc.employee.userId,
      type: status === "VERIFIED" ? "DOCUMENT_VERIFIED" : "DOCUMENT_REJECTED",
      title: `Document ${status}`,
      message: `Your document '${doc.title}' was ${status.toLowerCase()}.`,
      linkUrl: `/documents`,
    });
  }

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "DOCUMENT_VERIFY",
    entityType: "EmployeeDocument",
    entityId: docId,
    summary: `Marked document ${doc.title} as ${status}`,
  });

  return updated;
}

export async function listCompanyDocuments() {
  const company = await getPrimaryCompany();
  if (!company) throw new NotFoundError("Company not found.");
  return prisma.companyDocument.findMany({
    where: { companyId: company.id, isPublished: true },
    include: { _count: { select: { acknowledgements: true } } },
    orderBy: { createdAt: "desc" },
  });
}

export async function createCompanyDocument(
  actor: AuthenticatedUser,
  input: {
    title: string;
    category: string;
    description?: string | null;
    fileName: string;
    fileUrl: string;
    requiresAck: boolean;
  }
) {
  const company = await getPrimaryCompany();
  if (!company) throw new NotFoundError("Company not found.");

  const doc = await prisma.companyDocument.create({
    data: {
      companyId: company.id,
      title: input.title.trim(),
      category: input.category.trim(),
      description: input.description ?? null,
      fileName: input.fileName.trim(),
      fileUrl: input.fileUrl.trim(),
      requiresAck: input.requiresAck,
    },
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "COMPANY_DOCUMENT_PUBLISH",
    entityType: "CompanyDocument",
    entityId: doc.id,
    summary: `Published company document ${doc.title}`,
  });

  return doc;
}

export async function acknowledgeCompanyDocument(
  actor: AuthenticatedUser,
  documentId: string
) {
  if (!actor.employeeId) {
    throw new ForbiddenError("Only employees can acknowledge documents.");
  }
  const doc = await prisma.companyDocument.findUnique({
    where: { id: documentId },
  });
  if (!doc) throw new NotFoundError("Company document not found.");

  return prisma.documentAcknowledgement.upsert({
    where: {
      documentId_employeeId_version: {
        documentId,
        employeeId: actor.employeeId,
        version: doc.version,
      },
    },
    create: {
      documentId,
      employeeId: actor.employeeId,
      version: doc.version,
    },
    update: {},
  });
}

export async function listIssuedCertificates(actor: AuthenticatedUser) {
  const company = await getPrimaryCompany();
  if (!company) throw new NotFoundError("Company not found.");
  return prisma.issuedCertificate.findMany({
    where: {
      companyId: company.id,
      ...(actor.role === "EMPLOYEE"
        ? { employeeId: actor.employeeId ?? "" }
        : {}),
    },
    include: {
      employee: {
        select: { id: true, firstName: true, lastName: true, employeeCode: true },
      },
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function issueCertificate(
  actor: AuthenticatedUser,
  input: {
    employeeId: string;
    certificateType: string;
    issueDate: string;
    remarks?: string | null;
  }
) {
  const company = await getPrimaryCompany();
  if (!company) throw new NotFoundError("Company not found.");

  const count = await prisma.issuedCertificate.count({
    where: { companyId: company.id },
  });
  const referenceNumber = `CERT-${new Date().getFullYear()}-${String(count + 1).padStart(4, "0")}-${Math.floor(10 + Math.random() * 90)}`;

  const cert = await prisma.issuedCertificate.create({
    data: {
      companyId: company.id,
      employeeId: input.employeeId,
      certificateType: input.certificateType.trim(),
      referenceNumber,
      issueDate: new Date(input.issueDate),
      remarks: input.remarks ?? null,
      issuedById: actor.id,
    },
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "CERTIFICATE_ISSUE",
    entityType: "IssuedCertificate",
    entityId: cert.id,
    summary: `Issued ${cert.certificateType} (${cert.referenceNumber})`,
  });

  return cert;
}
