import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db/prisma";

export const ATTENDANCE_INCLUDE = {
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
  breaks: {
    orderBy: { breakStartTime: "asc" as const },
  },
} satisfies Prisma.AttendanceInclude;

export async function findAttendanceByEmployeeAndDate(
  employeeId: string,
  attendanceDate: Date
) {
  return prisma.attendance.findUnique({
    where: {
      employeeId_attendanceDate: { employeeId, attendanceDate },
    },
    include: ATTENDANCE_INCLUDE,
  });
}

export async function findAttendanceById(id: string) {
  return prisma.attendance.findUnique({
    where: { id },
    include: {
      ...ATTENDANCE_INCLUDE,
      regularizations: { orderBy: { createdAt: "desc" } },
      overtimeRequests: { orderBy: { createdAt: "desc" } },
    },
  });
}

export async function queryAttendanceRecords(params: {
  where: Prisma.AttendanceWhereInput;
  orderBy: Prisma.AttendanceOrderByWithRelationInput;
  skip: number;
  take: number;
}) {
  return Promise.all([
    prisma.attendance.findMany({
      where: params.where,
      orderBy: params.orderBy,
      skip: params.skip,
      take: params.take,
      include: ATTENDANCE_INCLUDE,
    }),
    prisma.attendance.count({ where: params.where }),
  ]);
}
