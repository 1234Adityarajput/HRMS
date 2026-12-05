import { prisma } from "@/lib/db/prisma";
import { recordAuditLog } from "@/modules/audit/services/audit.service";
import { getPrimaryCompany } from "@/repositories/company.repository";
import { NotFoundError } from "@/utils/errors";
import type { AuthenticatedUser } from "@/types/auth";
import type { Prisma } from "@/generated/prisma/client";

export async function getReportsOverview() {
  const company = await getPrimaryCompany();
  if (!company) throw new NotFoundError("Company not found.");

  const [
    totalEmployees,
    activeEmployees,
    projects,
    tasks,
    timesheets,
    expenses,
    assets,
    openings,
    onboardings,
    auditLogsCount,
  ] = await Promise.all([
    prisma.employee.count({ where: { companyId: company.id } }),
    prisma.employee.count({ where: { companyId: company.id, isActive: true } }),
    prisma.project.count({ where: { companyId: company.id, isArchived: false } }),
    prisma.task.count({ where: { companyId: company.id } }),
    prisma.timesheet.count({ where: { companyId: company.id } }),
    prisma.expenseClaim.aggregate({
      where: { companyId: company.id },
      _sum: { totalAmount: true },
      _count: { id: true },
    }),
    prisma.asset.count({ where: { companyId: company.id, isActive: true } }),
    prisma.jobOpening.count({ where: { companyId: company.id, status: "OPEN" } }),
    prisma.employeeOnboarding.count({ where: { companyId: company.id } }),
    prisma.auditLog.count(),
  ]);

  return {
    totalEmployees,
    activeEmployees,
    projects,
    tasks,
    timesheets,
    expenseClaimsCount: expenses._count.id,
    expenseTotalAmount: Number(expenses._sum.totalAmount ?? 0),
    assets,
    activeJobOpenings: openings,
    onboardings,
    auditLogsCount,
  };
}

export async function listSavedReports() {
  const company = await getPrimaryCompany();
  if (!company) throw new NotFoundError("Company not found.");
  return prisma.savedReport.findMany({
    where: { companyId: company.id },
    orderBy: { createdAt: "desc" },
  });
}

export async function createSavedReport(
  actor: AuthenticatedUser,
  input: { name: string; category: string; filters?: Record<string, unknown> }
) {
  const company = await getPrimaryCompany();
  if (!company) throw new NotFoundError("Company not found.");

  const report = await prisma.savedReport.create({
    data: {
      companyId: company.id,
      name: input.name.trim(),
      category: input.category.trim(),
      filtersJson: (input.filters ?? {}) as Prisma.InputJsonValue,
      createdByUserId: actor.id,
    },
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "CREATE",
    entityType: "SavedReport",
    entityId: report.id,
    summary: `Saved report ${report.name} (${report.category})`,
  });

  return report;
}

export async function exportReportCsv(
  actor: AuthenticatedUser,
  category: string
) {
  const company = await getPrimaryCompany();
  if (!company) throw new NotFoundError("Company not found.");

  let csv = "Category,Metric,Value\n";
  const overview = await getReportsOverview();
  if (category === "employees" || category === "all") {
    csv += `Employees,Total,${overview.totalEmployees}\n`;
    csv += `Employees,Active,${overview.activeEmployees}\n`;
  }
  if (category === "projects" || category === "all") {
    csv += `Projects,Active Projects,${overview.projects}\n`;
    csv += `Projects,Total Tasks,${overview.tasks}\n`;
    csv += `Timesheets,Total Timesheets,${overview.timesheets}\n`;
  }
  if (category === "expenses" || category === "all") {
    csv += `Expenses,Total Claims,${overview.expenseClaimsCount}\n`;
    csv += `Expenses,Total Amount,${overview.expenseTotalAmount}\n`;
  }

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "EXPORT",
    entityType: "Report",
    summary: `Exported ${category} CSV report`,
  });

  return csv;
}
