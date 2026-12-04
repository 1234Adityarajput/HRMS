import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db/prisma";

export const EMPLOYEE_SUMMARY_SELECT = {
  id: true,
  employeeCode: true,
  firstName: true,
  middleName: true,
  lastName: true,
  workEmail: true,
  phone: true,
  workPhone: true,
  employmentType: true,
  employmentStatus: true,
  workMode: true,
  workLocation: true,
  joiningDate: true,
  avatarUrl: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
  branch: {
    select: { id: true, name: true, code: true },
  },
  department: {
    select: { id: true, name: true, code: true },
  },
  designation: {
    select: { id: true, title: true, code: true, level: true },
  },
  user: {
    select: {
      id: true,
      email: true,
      status: true,
      role: { select: { code: true, name: true } },
    },
  },
  managers: {
    where: { isActive: true },
    select: {
      id: true,
      reportingType: true,
      manager: {
        select: {
          id: true,
          employeeCode: true,
          firstName: true,
          lastName: true,
          workEmail: true,
        },
      },
    },
  },
} satisfies Prisma.EmployeeSelect;

export const EMPLOYEE_DETAIL_SELECT = {
  ...EMPLOYEE_SUMMARY_SELECT,
  personalEmail: true,
  dateOfBirth: true,
  gender: true,
  addressLine1: true,
  addressLine2: true,
  city: true,
  state: true,
  country: true,
  postalCode: true,
  emergencyContactName: true,
  emergencyContactRelation: true,
  emergencyContactPhone: true,
  confirmationDate: true,
  exitDate: true,
  highestQualification: true,
  experienceYears: true,
  skills: true,
  notes: true,
  avatarStorageKey: true,
  subordinates: {
    where: { isActive: true },
    select: {
      id: true,
      reportingType: true,
      employee: {
        select: {
          id: true,
          employeeCode: true,
          firstName: true,
          lastName: true,
          workEmail: true,
          employmentStatus: true,
          designation: { select: { title: true } },
          department: { select: { name: true } },
        },
      },
    },
  },
} satisfies Prisma.EmployeeSelect;

export async function listActiveSubordinateIds(
  managerEmployeeId: string
): Promise<string[]> {
  const rows = await prisma.reportingManager.findMany({
    where: {
      managerId: managerEmployeeId,
      isActive: true,
    },
    select: { employeeId: true },
  });
  return rows.map((r) => r.employeeId);
}

export async function isEmployeeAssignedToManager(
  employeeId: string,
  managerEmployeeId: string
): Promise<boolean> {
  const match = await prisma.reportingManager.findFirst({
    where: {
      employeeId,
      managerId: managerEmployeeId,
      isActive: true,
    },
    select: { id: true },
  });
  return Boolean(match);
}

export async function findEmployeeById(id: string) {
  return prisma.employee.findUnique({
    where: { id },
    select: EMPLOYEE_DETAIL_SELECT,
  });
}

export async function findEmployeeByUserId(userId: string) {
  return prisma.employee.findUnique({
    where: { userId },
    select: EMPLOYEE_DETAIL_SELECT,
  });
}

export async function findConflictingEmployee(params: {
  employeeCode: string;
  workEmail: string;
  excludeId?: string;
}) {
  return prisma.employee.findFirst({
    where: {
      ...(params.excludeId ? { id: { not: params.excludeId } } : {}),
      OR: [
        { employeeCode: params.employeeCode },
        { workEmail: params.workEmail },
      ],
    },
    select: { id: true, employeeCode: true, workEmail: true },
  });
}

export async function queryEmployees(params: {
  where: Prisma.EmployeeWhereInput;
  orderBy: Prisma.EmployeeOrderByWithRelationInput;
  skip: number;
  take: number;
}) {
  return Promise.all([
    prisma.employee.findMany({
      where: params.where,
      orderBy: params.orderBy,
      skip: params.skip,
      take: params.take,
      select: EMPLOYEE_SUMMARY_SELECT,
    }),
    prisma.employee.count({ where: params.where }),
  ]);
}
