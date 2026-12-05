import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db/prisma";

export async function queryDepartments(params: {
  where: Prisma.DepartmentWhereInput;
  orderBy: Prisma.DepartmentOrderByWithRelationInput;
  skip: number;
  take: number;
}) {
  return Promise.all([
    prisma.department.findMany({
      where: params.where,
      orderBy: params.orderBy,
      skip: params.skip,
      take: params.take,
      select: {
        id: true,
        name: true,
        code: true,
        description: true,
        isActive: true,
        annualBudget: true,
        createdAt: true,
        updatedAt: true,
        branch: { select: { id: true, name: true, code: true } },
        parentDepartment: { select: { id: true, name: true, code: true } },
        costCenter: { select: { id: true, name: true, code: true } },
        headEmployee: {
          select: {
            id: true,
            employeeCode: true,
            firstName: true,
            lastName: true,
            workEmail: true,
          },
        },
        _count: {
          select: {
            employees: { where: { isActive: true } },
            designations: { where: { isActive: true } },
            subDepartments: { where: { isActive: true } },
            teams: { where: { isActive: true } },
          },
        },
      },
    }),
    prisma.department.count({ where: params.where }),
  ]);
}

export async function findDepartmentById(id: string) {
  return prisma.department.findUnique({
    where: { id },
    select: {
      id: true,
      companyId: true,
      name: true,
      code: true,
      description: true,
      isActive: true,
      annualBudget: true,
      createdAt: true,
      updatedAt: true,
      branch: { select: { id: true, name: true, code: true } },
      parentDepartment: { select: { id: true, name: true, code: true } },
      costCenter: { select: { id: true, name: true, code: true, annualBudget: true } },
      subDepartments: {
        orderBy: { name: "asc" },
        select: { id: true, name: true, code: true, isActive: true },
      },
      teams: {
        orderBy: { name: "asc" },
        select: {
          id: true,
          name: true,
          code: true,
          isActive: true,
          _count: { select: { members: { where: { isActive: true } } } },
        },
      },
      headEmployee: {
        select: {
          id: true,
          employeeCode: true,
          firstName: true,
          lastName: true,
          workEmail: true,
        },
      },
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
          designation: { select: { id: true, title: true } },
        },
      },
      designations: {
        orderBy: { level: "asc" },
        select: { id: true, title: true, code: true, level: true, isActive: true },
      },
      fromTransfers: {
        take: 15,
        orderBy: { effectiveDate: "desc" },
        select: {
          id: true,
          effectiveDate: true,
          reason: true,
          status: true,
          employee: { select: { id: true, employeeCode: true, firstName: true, lastName: true } },
          toDepartment: { select: { id: true, name: true, code: true } },
        },
      },
      toTransfers: {
        take: 15,
        orderBy: { effectiveDate: "desc" },
        select: {
          id: true,
          effectiveDate: true,
          reason: true,
          status: true,
          employee: { select: { id: true, employeeCode: true, firstName: true, lastName: true } },
          fromDepartment: { select: { id: true, name: true, code: true } },
        },
      },
    },
  });
}

export async function countActiveEmployeesInDepartment(
  departmentId: string
): Promise<number> {
  return prisma.employee.count({
    where: { departmentId, isActive: true },
  });
}
