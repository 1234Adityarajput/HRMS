import { describe, expect, it } from "vitest";
import { hasPermission, PERMISSIONS } from "@/lib/permissions/rbac";
import {
  createExpenseCategorySchema,
  createExpenseClaimSchema,
  reimburseClaimSchema,
  reviewExpenseClaimSchema,
} from "@/modules/expenses/schemas/expense.schema";

describe("Phase 13: Expense Management", () => {
  it("grants ADMIN, MANAGER, and EMPLOYEE appropriate expense permissions", () => {
    expect(hasPermission("ADMIN", PERMISSIONS.EXPENSE_REIMBURSE)).toBe(true);
    expect(hasPermission("MANAGER", PERMISSIONS.EXPENSE_APPROVE)).toBe(true);
    expect(hasPermission("MANAGER", PERMISSIONS.EXPENSE_REIMBURSE)).toBe(false);
    expect(hasPermission("EMPLOYEE", PERMISSIONS.EXPENSE_SELF)).toBe(true);
    expect(hasPermission("EMPLOYEE", PERMISSIONS.EXPENSE_APPROVE)).toBe(false);
  });

  it("validates expense schemas", () => {
    expect(
      createExpenseCategorySchema.safeParse({
        name: "Travel",
        maxLimit: 25000,
      }).success
    ).toBe(true);

    expect(
      createExpenseClaimSchema.safeParse({
        title: "Client Visit Travel",
        submit: true,
        items: [
          {
            categoryId: "11111111-1111-4111-8111-111111111111",
            expenseDate: "2026-12-01",
            amount: 4500,
          },
        ],
      }).success
    ).toBe(true);

    expect(
      reviewExpenseClaimSchema.safeParse({ action: "APPROVED" }).success
    ).toBe(true);

    expect(
      reimburseClaimSchema.safeParse({
        amount: 4500,
        paymentDate: "2026-12-05",
        method: "BANK_TRANSFER",
      }).success
    ).toBe(true);
  });
});
