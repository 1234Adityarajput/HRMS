"use client";

import { useEffect, useState } from "react";
import { Check, DollarSign, Plus, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ErrorState } from "@/components/shared/ErrorState";
import { PageHeader } from "@/components/shared/PageHeader";
import {
  createExpenseCategory,
  createExpenseClaim,
  fetchExpenseCategories,
  fetchExpenseClaims,
  fetchExpenseDashboard,
  reimburseExpenseClaim,
  reviewExpenseClaim,
} from "@/services/hrms.service";
import type {
  ExpenseCategoryItem,
  ExpenseClaimItem,
  ExpenseDashboardData,
} from "@/types/hrms";

export default function ExpensesPage() {
  const [dashboard, setDashboard] = useState<ExpenseDashboardData | null>(null);
  const [claims, setClaims] = useState<ExpenseClaimItem[]>([]);
  const [categories, setCategories] = useState<ExpenseCategoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [catName, setCatName] = useState("");
  const [title, setTitle] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [amount, setAmount] = useState(1000);
  const [expenseDate, setExpenseDate] = useState(
    new Date().toISOString().slice(0, 10)
  );

  const loadData = async () => {
    setLoading(true);
    setError(null);
    const [dashRes, claimsRes, catRes] = await Promise.all([
      fetchExpenseDashboard(),
      fetchExpenseClaims(),
      fetchExpenseCategories(),
    ]);
    if (!claimsRes.success) {
      setError(claimsRes.error.message);
      setLoading(false);
      return;
    }
    setClaims(claimsRes.data);
    if (dashRes.success) setDashboard(dashRes.data);
    if (catRes.success) {
      setCategories(catRes.data);
      if (!categoryId && catRes.data.length > 0 && catRes.data[0]) {
        setCategoryId(catRes.data[0].id);
      }
    }
    setLoading(false);
  };

  useEffect(() => {
    void loadData();
  }, []);

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!catName.trim()) return;
    const res = await createExpenseCategory({
      name: catName.trim(),
      receiptRequired: true,
      isReimbursable: true,
    });
    if (!res.success) setError(res.error.message);
    else {
      setCatName("");
      void loadData();
    }
  };

  const handleSubmitClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!categoryId || !title.trim()) return;
    const res = await createExpenseClaim({
      title: title.trim(),
      submit: true,
      items: [
        {
          categoryId,
          expenseDate,
          amount: Number(amount),
        },
      ],
    });
    if (!res.success) setError(res.error.message);
    else {
      setTitle("");
      void loadData();
    }
  };

  const handleReview = async (
    id: string,
    action: "APPROVED" | "REJECTED"
  ) => {
    let comment: string | undefined;
    if (action === "REJECTED") {
      const reason = window.prompt("Enter mandatory rejection reason:");
      if (!reason || !reason.trim()) return;
      comment = reason.trim();
    }
    const res = await reviewExpenseClaim(id, action, comment);
    if (!res.success) setError(res.error.message);
    else void loadData();
  };

  const handleReimburse = async (claim: ExpenseClaimItem) => {
    const remaining =
      Number(claim.totalAmount) - Number(claim.reimbursedAmount);
    const res = await reimburseExpenseClaim(claim.id, {
      amount: remaining,
      paymentDate: new Date().toISOString().slice(0, 10),
      method: "BANK_TRANSFER",
    });
    if (!res.success) setError(res.error.message);
    else void loadData();
  };

  if (error) {
    return <ErrorState description={error} onRetry={() => void loadData()} />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Expense Management"
        description="Submit expense claims, approve team expenses, and process reimbursements."
      />

      {dashboard && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Total Expenses
              </CardTitle>
            </CardHeader>
            <CardContent className="text-2xl font-bold">
              ₹{dashboard.totalExpenses}
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Pending Approval
              </CardTitle>
            </CardHeader>
            <CardContent className="text-2xl font-bold">
              ₹{dashboard.pendingAmount}
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Reimbursed
              </CardTitle>
            </CardHeader>
            <CardContent className="text-2xl font-bold">
              ₹{dashboard.reimbursedAmount}
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Outstanding
              </CardTitle>
            </CardHeader>
            <CardContent className="text-2xl font-bold">
              ₹{dashboard.outstandingAmount}
            </CardContent>
          </Card>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Add Expense Category</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleAddCategory} className="flex gap-2">
              <Input
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
                placeholder="Category (e.g. Travel)"
                required
              />
              <Button type="submit">
                <Plus className="mr-1 h-4 w-4" />
                Add
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Submit Expense Claim</CardTitle>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={handleSubmitClaim}
              className="grid gap-2 sm:grid-cols-2"
            >
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Claim title"
                required
              />
              <select
                className="h-9 rounded-md border bg-background px-2 text-sm"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                required
              >
                <option value="">Category...</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <Input
                type="number"
                min={1}
                value={amount}
                onChange={(e) => setAmount(Number(e.target.value))}
                placeholder="Amount"
                required
              />
              <Input
                type="date"
                value={expenseDate}
                onChange={(e) => setExpenseDate(e.target.value)}
                required
              />
              <Button type="submit" className="sm:col-span-2 w-fit">
                <Plus className="mr-1 h-4 w-4" />
                Submit Claim
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Expense Claims ({claims.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-muted-foreground">Loading...</p>
          ) : claims.length === 0 ? (
            <p className="text-sm text-muted-foreground">No expense claims yet.</p>
          ) : (
            <div className="divide-y">
              {claims.map((c) => (
                <div
                  key={c.id}
                  className="flex flex-wrap items-center justify-between gap-4 py-3 text-sm"
                >
                  <div>
                    <p className="font-medium">
                      <span className="mr-2 font-mono text-xs text-muted-foreground">
                        {c.claimNumber}
                      </span>
                      {c.title}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {c.employee?.firstName} {c.employee?.lastName} · ₹
                      {c.totalAmount} (Reimbursed: ₹{c.reimbursedAmount})
                      {c.hasPolicyWarning ? ` · ⚠ ${c.policyWarningMsg}` : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="rounded bg-muted px-2 py-0.5 text-xs">
                      {c.status}
                    </span>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-destructive hover:text-destructive"
                      title="Delete claim"
                      onClick={async () => {
                        const res = await fetch(`/api/expenses/${c.id}`, {
                          method: "DELETE",
                          credentials: "include",
                        });
                        if (res.ok) await loadData();
                      }}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                    {c.status === "SUBMITTED" && (
                      <>
                        <Button
                          size="sm"
                          onClick={() => void handleReview(c.id, "APPROVED")}
                        >
                          <Check className="mr-1 h-3 w-3" />
                          Approve
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => void handleReview(c.id, "REJECTED")}
                        >
                          <X className="mr-1 h-3 w-3" />
                          Reject
                        </Button>
                      </>
                    )}
                    {c.status === "APPROVED" && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => void handleReimburse(c)}
                      >
                        <DollarSign className="mr-1 h-3 w-3" />
                        Reimburse
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
