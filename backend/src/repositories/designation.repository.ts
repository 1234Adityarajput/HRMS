import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db/prisma";

export async function queryDesignations(params: {
  where: Prisma.DesignationWhereInput;
  orderBy: Prisma.DesignationOrderByWithRelationInput;
  skip: number;
  take: number;
}) {
  return Promise.all([
    prisma.designation.findMany({
      where: params.where,
      orderBy: params.orderBy,
      skip: params.skip,
      take: params.take,
      select: {
        id: true,
        title: true,
        code: true,
        level: true,
        employmentCategory: true,
        description: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
        department: { select: { id: true, name: true, code: true } },
        reportingDesignation: { select: { id: true, title: true, code: true, level: true } },
        _count: {
          select: {
            employees: { where: { isActive: true } },
          },
        },
      },
    }),
    prisma.designation.count({ where: params.where }),
  ]);
}

export async function findDesignationById(id: string) {
  return prisma.designation.findUnique({
    where: { id },
    select: {
      id: true,
      companyId: true,
      title: true,
      code: true,
      level: true,
      employmentCategory: true,
      description: true,
      isActive: true,
      createdAt: true,
      updatedAt: true,
      department: { select: { id: true, name: true, code: true } },
      reportingDesignation: { select: { id: true, title: true, code: true, level: true } },
      employees: {
        orderBy: [{ firstName: "asc" }, { lastName: "asc" }],
        select: {
          id: true,
          employeeCode: true,
          firstName: true,
          lastName: true,
          workEmail: true,
          employmentStatus: true,
          isActive: true,
          department: { select: { id: true, name: true } },
        },
      },
    },
  });
}

export async function countActiveEmployeesInDesignation(
  designationId: string
): Promise<number> {
  return prisma.employee.count({
    where: { designationId, isActive: true },
  });
}
