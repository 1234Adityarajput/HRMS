import { isFullAccessRole } from "@/types/auth";
import { prisma } from "@/lib/db/prisma";
import { recordAuditLog } from "@/modules/audit/services/audit.service";
import { sendNotification } from "@/modules/notifications/services/notification.service";
import { getPrimaryCompany } from "@/repositories/company.repository";
import { listActiveSubordinateIds } from "@/repositories/employee.repository";
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from "@/utils/errors";
import type { AuthenticatedUser } from "@/types/auth";
import type {
  ExpenseClaimStatus,
  ReimbursementMethod,
} from "@/generated/prisma/client";

export async function getExpenseDashboard(actor: AuthenticatedUser) {
  const company = await getPrimaryCompany();
  if (!company) throw new NotFoundError("Company not found.");

  const where: Record<string, unknown> = { companyId: company.id };
  if (actor.role === "EMPLOYEE") {
    where.employeeId = actor.employeeId ?? "";
  } else if (actor.role === "MANAGER" && actor.employeeId) {
    const subs = await listActiveSubordinateIds(actor.employeeId);
    where.employeeId = { in: [actor.employeeId, ...subs] };
  }

  const claims = await prisma.expenseClaim.findMany({
    where,
    select: { totalAmount: true, reimbursedAmount: true, status: true },
  });

  const sum = (list: typeof claims) =>
    Number(list.reduce((s, c) => s + Number(c.totalAmount), 0).toFixed(2));

  const approved = claims.filter(
    (c) =>
      c.status === "APPROVED" ||
      c.status === "PARTIALLY_REIMBURSED" ||
      c.status === "REIMBURSED"
  );
  const reimbursedTotal = Number(
    claims.reduce((s, c) => s + Number(c.reimbursedAmount), 0).toFixed(2)
  );
  const approvedTotal = sum(approved);

  return {
    totalExpenses: sum(claims),
    pendingAmount: sum(
      claims.filter(
        (c) => c.status === "SUBMITTED" || c.status === "PENDING_APPROVAL"
      )
    ),
    approvedAmount: approvedTotal,
    rejectedAmount: sum(claims.filter((c) => c.status === "REJECTED")),
    reimbursedAmount: reimbursedTotal,
    outstandingAmount: Number(
      Math.max(0, approvedTotal - reimbursedTotal).toFixed(2)
    ),
    totalClaims: claims.length,
  };
}

export async function listExpenseCategories() {
  const company = await getPrimaryCompany();
  if (!company) throw new NotFoundError("Company not found.");
  return prisma.expenseCategory.findMany({
    where: { companyId: company.id, isActive: true },
    orderBy: { name: "asc" },
  });
}

export async function createExpenseCategory(input: {
  name: string;
  description?: string | null;
  maxLimit?: number | null;
  receiptRequired: boolean;
  isReimbursable: boolean;
}) {
  const company = await getPrimaryCompany();
  if (!company) throw new NotFoundError("Company not found.");

  const existing = await prisma.expenseCategory.findUnique({
    where: {
      companyId_name: { companyId: company.id, name: input.name.trim() },
    },
  });
  if (existing) {
    throw new ConflictError(`Category '${input.name}' already exists.`);
  }

  return prisma.expenseCategory.create({
    data: {
      companyId: company.id,
      name: input.name.trim(),
      description: input.description ?? null,
      maxLimit: input.maxLimit ?? null,
      receiptRequired: input.receiptRequired,
      isReimbursable: input.isReimbursable,
    },
  });
}

export async function listExpenseClaims(
  actor: AuthenticatedUser,
  status?: string
) {
  const company = await getPrimaryCompany();
  if (!company) throw new NotFoundError("Company not found.");

  const where: Record<string, unknown> = { companyId: company.id };
  if (status) where.status = status as ExpenseClaimStatus;

  if (actor.role === "EMPLOYEE") {
    where.employeeId = actor.employeeId ?? "";
  } else if (actor.role === "MANAGER" && actor.employeeId) {
    const subs = await listActiveSubordinateIds(actor.employeeId);
    where.employeeId = { in: [actor.employeeId, ...subs] };
  }

  return prisma.expenseClaim.findMany({
    where,
    include: {
      employee: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          employeeCode: true,
        },
      },
      items: {
        include: { category: { select: { id: true, name: true } } },
      },
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function createExpenseClaim(
  actor: AuthenticatedUser,
  input: {
    title: string;
    submit: boolean;
    items: Array<{
      categoryId: string;
      expenseDate: string;
      amount: number;
      vendor?: string | null;
      receiptNo?: string | null;
      receiptUrl?: string | null;
      description?: string | null;
    }>;
  }
) {
  if (!actor.employeeId) {
    throw new ForbiddenError("Only employees can create expense claims.");
  }
  const company = await getPrimaryCompany();
  if (!company) throw new NotFoundError("Company not found.");

  const totalAmount = Number(
    input.items.reduce((s, item) => s + item.amount, 0).toFixed(2)
  );
  const count = await prisma.expenseClaim.count({
    where: { companyId: company.id },
  });
  const claimNumber = `EXP-${new Date().getFullYear()}-${String(count + 1).padStart(4, "0")}-${Math.floor(10 + Math.random() * 90)}`;

  // Check category limits for policy warning
  const categories = await prisma.expenseCategory.findMany({
    where: { id: { in: input.items.map((i) => i.categoryId) } },
  });
  const catMap = new Map(categories.map((c) => [c.id, c]));
  const warnings: string[] = [];
  for (const item of input.items) {
    const cat = catMap.get(item.categoryId);
    if (cat?.maxLimit && item.amount > Number(cat.maxLimit)) {
      warnings.push(
        `${cat.name} item (${item.amount}) exceeds category limit (${cat.maxLimit}).`
      );
    }
  }

  const claim = await prisma.expenseClaim.create({
    data: {
      companyId: company.id,
      employeeId: actor.employeeId,
      claimNumber,
      title: input.title.trim(),
      totalAmount,
      status: input.submit ? "SUBMITTED" : "DRAFT",
      hasPolicyWarning: warnings.length > 0,
      policyWarningMsg: warnings.length > 0 ? warnings.join(" ") : null,
      submittedAt: input.submit ? new Date() : null,
      items: {
        create: input.items.map((i) => ({
          categoryId: i.categoryId,
          expenseDate: new Date(i.expenseDate),
          amount: i.amount,
          vendor: i.vendor ?? null,
          receiptNo: i.receiptNo ?? null,
          receiptUrl: i.receiptUrl ?? null,
          description: i.description ?? null,
        })),
      },
    },
    include: { items: true },
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: input.submit ? "EXPENSE_CLAIM_SUBMIT" : "EXPENSE_CLAIM_CREATE",
    entityType: "ExpenseClaim",
    entityId: claim.id,
    summary: `${input.submit ? "Submitted" : "Created"} expense claim ${claim.claimNumber} (${totalAmount})`,
  });

  return claim;
}

export async function reviewExpenseClaim(
  actor: AuthenticatedUser,
  claimId: string,
  action: "APPROVED" | "REJECTED" | "RETURNED_FOR_CORRECTION",
  comment?: string | null
) {
  if (action !== "APPROVED" && !comment?.trim()) {
    throw new BadRequestError(
      "A comment/reason is mandatory when rejecting or returning a claim."
    );
  }

  const claim = await prisma.expenseClaim.findUnique({
    where: { id: claimId },
    include: { employee: { select: { id: true, userId: true } } },
  });
  if (!claim) throw new NotFoundError("Expense claim not found.");
  if (claim.employeeId === actor.employeeId && !isFullAccessRole(actor.role)) {
    throw new ForbiddenError("You cannot approve or reject your own claim.");
  }

  const updated = await prisma.$transaction(async (tx) => {
    const next = await tx.expenseClaim.update({
      where: { id: claimId },
      data: {
        status: action,
        approvedAt: action === "APPROVED" ? new Date() : null,
        rejectionReason: action !== "APPROVED" ? comment ?? null : null,
      },
    });
    await tx.expenseApproval.create({
      data: {
        claimId,
        reviewerId: actor.employeeId ?? null,
        action,
        comment: comment ?? null,
      },
    });
    return next;
  });

  if (claim.employee.userId) {
    await sendNotification({
      userId: claim.employee.userId,
      type: action === "APPROVED" ? "EXPENSE_APPROVED" : "EXPENSE_REJECTED",
      title: `Expense Claim ${action.replace("_", " ")}`,
      message: `Claim ${claim.claimNumber} was ${action.toLowerCase()}.`,
      linkUrl: `/expenses`,
    });
  }

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "EXPENSE_CLAIM_REVIEW",
    entityType: "ExpenseClaim",
    entityId: claimId,
    summary: `${action} expense claim ${claim.claimNumber}`,
  });

  return updated;
}

export async function reimburseExpenseClaim(
  actor: AuthenticatedUser,
  claimId: string,
  input: {
    amount: number;
    paymentDate: string;
    method: ReimbursementMethod;
    referenceNo?: string | null;
    remarks?: string | null;
  }
) {
  const claim = await prisma.expenseClaim.findUnique({
    where: { id: claimId },
    include: { employee: { select: { userId: true } } },
  });
  if (!claim) throw new NotFoundError("Expense claim not found.");
  if (
    claim.status !== "APPROVED" &&
    claim.status !== "PARTIALLY_REIMBURSED"
  ) {
    throw new BadRequestError("Only approved claims can be reimbursed.");
  }

  const nextReimbursed = Number(
    (Number(claim.reimbursedAmount) + input.amount).toFixed(2)
  );
  if (nextReimbursed > Number(claim.totalAmount)) {
    throw new BadRequestError(
      "Reimbursement amount exceeds total claim amount."
    );
  }

  const nextStatus: ExpenseClaimStatus =
    nextReimbursed >= Number(claim.totalAmount)
      ? "REIMBURSED"
      : "PARTIALLY_REIMBURSED";

  const payment = await prisma.$transaction(async (tx) => {
    const p = await tx.reimbursementPayment.create({
      data: {
        claimId,
        amount: input.amount,
        paymentDate: new Date(input.paymentDate),
        method: input.method,
        referenceNo: input.referenceNo ?? null,
        remarks: input.remarks ?? null,
        paidById: actor.employeeId ?? null,
      },
    });
    await tx.expenseClaim.update({
      where: { id: claimId },
      data: { reimbursedAmount: nextReimbursed, status: nextStatus },
    });
    return p;
  });

  if (claim.employee.userId) {
    await sendNotification({
      userId: claim.employee.userId,
      type: "EXPENSE_REIMBURSED",
      title: "Expense Reimbursed",
      message: `Payment of ${input.amount} recorded for claim ${claim.claimNumber}.`,
      linkUrl: `/expenses`,
    });
  }

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "EXPENSE_REIMBURSE",
    entityType: "ReimbursementPayment",
    entityId: payment.id,
    summary: `Reimbursed ${input.amount} for claim ${claim.claimNumber}`,
  });

  return payment;
}

export async function listAdvances(actor: AuthenticatedUser) {
  const company = await getPrimaryCompany();
  if (!company) throw new NotFoundError("Company not found.");
  return prisma.expenseAdvance.findMany({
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

export async function createAdvance(
  actor: AuthenticatedUser,
  input: { amount: number; purpose: string }
) {
  if (!actor.employeeId) {
    throw new ForbiddenError("Only employees can request advances.");
  }
  const company = await getPrimaryCompany();
  if (!company) throw new NotFoundError("Company not found.");
  return prisma.expenseAdvance.create({
    data: {
      companyId: company.id,
      employeeId: actor.employeeId,
      amount: input.amount,
      purpose: input.purpose,
    },
  });
}
