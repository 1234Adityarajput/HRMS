import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db/prisma";

export async function queryShifts(params: {
  where: Prisma.ShiftWhereInput;
  orderBy: Prisma.ShiftOrderByWithRelationInput;
  skip: number;
  take: number;
}) {
  return Promise.all([
    prisma.shift.findMany({
      where: params.where,
      orderBy: params.orderBy,
      skip: params.skip,
      take: params.take,
      include: {
        _count: {
          select: {
            assignments: { where: { isActive: true } },
          },
        },
      },
    }),
    prisma.shift.count({ where: params.where }),
  ]);
}

export async function findShiftById(id: string) {
  return prisma.shift.findUnique({
    where: { id },
    include: {
      assignments: {
        where: { isActive: true },
        orderBy: { effectiveFrom: "desc" },
        include: {
          employee: {
            select: {
              id: true,
              employeeCode: true,
              firstName: true,
              lastName: true,
              workEmail: true,
              employmentStatus: true,
              department: { select: { id: true, name: true, code: true } },
              designation: { select: { id: true, title: true } },
            },
          },
        },
      },
      _count: {
        select: {
          assignments: { where: { isActive: true } },
          attendances: true,
        },
      },
    },
  });
}

export async function findActiveShiftForEmployee(
  employeeId: string,
  onDate?: Date
) {
  const refDate = onDate ?? new Date();
  return prisma.shiftAssignment.findFirst({
    where: {
      employeeId,
      isActive: true,
      effectiveFrom: { lte: refDate },
      OR: [{ effectiveTo: null }, { effectiveTo: { gte: refDate } }],
    },
    orderBy: [{ effectiveFrom: "desc" }, { createdAt: "desc" }],
    include: {
      shift: true,
    },
  });
}

export async function listShiftHistoryForEmployee(employeeId: string) {
  return prisma.shiftAssignment.findMany({
    where: { employeeId },
    orderBy: [{ effectiveFrom: "desc" }, { createdAt: "desc" }],
    include: {
      shift: true,
    },
  });
}

export async function listTeamShiftAssignments(employeeIds: string[]) {
  if (employeeIds.length === 0) return [];
  return prisma.shiftAssignment.findMany({
    where: {
      employeeId: { in: employeeIds },
      isActive: true,
    },
    orderBy: [{ effectiveFrom: "desc" }],
    include: {
      shift: true,
      employee: {
        select: {
          id: true,
          employeeCode: true,
          firstName: true,
          lastName: true,
          workEmail: true,
          department: { select: { id: true, name: true, code: true } },
          designation: { select: { id: true, title: true } },
        },
      },
    },
  });
}
