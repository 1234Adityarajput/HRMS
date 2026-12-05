import { prisma } from "@/lib/db/prisma";

export async function listAllActiveReportingEdges() {
  return prisma.reportingManager.findMany({
    where: { isActive: true },
    select: {
      id: true,
      employeeId: true,
      managerId: true,
      reportingType: true,
    },
  });
}

export async function listManagerAssignments(
  managerEmployeeId?: string,
  includeHistory = false
) {
  return prisma.reportingManager.findMany({
    where: {
      ...(managerEmployeeId ? { managerId: managerEmployeeId } : {}),
      ...(includeHistory ? {} : { isActive: true }),
    },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      reportingType: true,
      effectiveFrom: true,
      effectiveTo: true,
      isActive: true,
      employee: {
        select: {
          id: true,
          employeeCode: true,
          firstName: true,
          lastName: true,
          workEmail: true,
          employmentStatus: true,
          isActive: true,
          department: { select: { id: true, name: true, code: true } },
          designation: { select: { id: true, title: true } },
        },
      },
      manager: {
        select: {
          id: true,
          employeeCode: true,
          firstName: true,
          lastName: true,
          workEmail: true,
          designation: { select: { id: true, title: true } },
        },
      },
    },
  });
}

export async function findAssignmentById(id: string) {
  return prisma.reportingManager.findUnique({
    where: { id },
    include: {
      employee: {
        select: { id: true, employeeCode: true, firstName: true, lastName: true },
      },
      manager: {
        select: { id: true, employeeCode: true, firstName: true, lastName: true },
      },
    },
  });
}
