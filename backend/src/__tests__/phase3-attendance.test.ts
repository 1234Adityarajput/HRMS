import { describe, expect, it } from "vitest";
import { hasPermission, PERMISSIONS } from "@/lib/permissions/rbac";
import {
  createOvertimeRequestSchema,
  createRegularizationSchema,
  manualAttendanceSchema,
} from "@/modules/attendance/schemas/attendance.schema";
import {
  calculateEarlyDeparture,
  calculateLateArrival,
  calculateWorkingAndOvertime,
  getCompanyDateParts,
  parseTimeToMinutes,
} from "@/modules/attendance/utils/attendance-calculator";
import {
  assignShiftSchema,
  createShiftSchema,
} from "@/modules/shifts/schemas/shift.schema";
import { getExportAdapter } from "@/utils/export";

describe("Phase 3 Attendance & Shift Calculators", () => {
  it("resolves company timezone date parts accurately", () => {
    // 2026-12-04T20:00:00Z is 2026-12-05 01:30 in Asia/Kolkata (+05:30)
    const instant = new Date("2026-12-04T20:00:00.000Z");
    const utcParts = getCompanyDateParts(instant, "UTC");
    expect(utcParts.dateString).toBe("2026-12-04");
    expect(utcParts.minutesSinceMidnight).toBe(20 * 60);

    const istParts = getCompanyDateParts(instant, "Asia/Kolkata");
    expect(istParts.dateString).toBe("2026-12-05");
    expect(istParts.minutesSinceMidnight).toBe(90);
  });

  it("detects late arrival after grace period and threshold", () => {
    expect(parseTimeToMinutes("09:30")).toBe(570);

    const onTime = calculateLateArrival({
      checkInMinutes: 9 * 60 + 10,
      shiftStartTime: "09:00",
      gracePeriodMinutes: 15,
      lateArrivalThresholdMinutes: 15,
    });
    expect(onTime).toEqual({ isLate: false, lateByMinutes: 0 });

    const late = calculateLateArrival({
      checkInMinutes: 9 * 60 + 25,
      shiftStartTime: "09:00",
      gracePeriodMinutes: 15,
      lateArrivalThresholdMinutes: 10,
    });
    expect(late).toEqual({ isLate: true, lateByMinutes: 25 });
  });

  it("detects early departure for normal and midnight-crossing night shifts", () => {
    const dayEarly = calculateEarlyDeparture({
      checkOutMinutes: 17 * 60 + 15,
      shiftStartTime: "09:00",
      shiftEndTime: "18:00",
      crossesMidnight: false,
      earlyDepartureThresholdMinutes: 15,
      sameDayCheckInAndOut: true,
    });
    expect(dayEarly).toEqual({
      isEarlyDeparture: true,
      earlyDepartureMinutes: 45,
    });

    const nightComplete = calculateEarlyDeparture({
      checkOutMinutes: 6 * 60,
      shiftStartTime: "22:00",
      shiftEndTime: "06:00",
      crossesMidnight: true,
      earlyDepartureThresholdMinutes: 15,
      sameDayCheckInAndOut: false,
    });
    expect(nightComplete).toEqual({
      isEarlyDeparture: false,
      earlyDepartureMinutes: 0,
    });

    const nightEarly = calculateEarlyDeparture({
      checkOutMinutes: 4 * 60 + 30,
      shiftStartTime: "22:00",
      shiftEndTime: "06:00",
      crossesMidnight: true,
      earlyDepartureThresholdMinutes: 15,
      sameDayCheckInAndOut: false,
    });
    expect(nightEarly).toEqual({
      isEarlyDeparture: true,
      earlyDepartureMinutes: 90,
    });
  });

  it("subtracts break minutes and computes half-day, late, and overtime", () => {
    const checkIn = new Date("2026-12-04T09:00:00.000Z");
    const checkOutFull = new Date("2026-12-04T19:00:00.000Z"); // 600 gross

    const fullWithOt = calculateWorkingAndOvertime({
      checkInTime: checkIn,
      checkOutTime: checkOutFull,
      totalBreakMinutes: 60,
      expectedWorkingMinutes: 480,
      overtimeEligible: true,
      overtimeMinMinutes: 30,
      halfDayThresholdMinutes: 240,
      isLate: false,
    });
    expect(fullWithOt).toEqual({
      totalWorkingMinutes: 540,
      calculatedOvertimeMinutes: 60,
      status: "PRESENT",
    });

    const checkOutHalf = new Date("2026-12-04T12:30:00.000Z"); // 210 gross
    const halfDay = calculateWorkingAndOvertime({
      checkInTime: checkIn,
      checkOutTime: checkOutHalf,
      totalBreakMinutes: 30,
      expectedWorkingMinutes: 480,
      overtimeEligible: true,
      overtimeMinMinutes: 30,
      halfDayThresholdMinutes: 240,
      isLate: true,
    });
    expect(halfDay).toEqual({
      totalWorkingMinutes: 180,
      calculatedOvertimeMinutes: 0,
      status: "HALF_DAY",
    });
  });
});

describe("Phase 3 RBAC, Validation Schemas, and Export Adapters", () => {
  it("enforces Phase 3 RBAC permissions across roles", () => {
    expect(hasPermission("EMPLOYEE", PERMISSIONS.ATTENDANCE_SELF)).toBe(true);
    expect(hasPermission("EMPLOYEE", PERMISSIONS.ATTENDANCE_READ_TEAM)).toBe(false);
    expect(hasPermission("EMPLOYEE", PERMISSIONS.SHIFT_MANAGE)).toBe(false);

    expect(hasPermission("MANAGER", PERMISSIONS.ATTENDANCE_READ_TEAM)).toBe(true);
    expect(hasPermission("MANAGER", PERMISSIONS.REGULARIZATION_APPROVE)).toBe(true);
    expect(hasPermission("MANAGER", PERMISSIONS.ATTENDANCE_MANAGE)).toBe(false);

    expect(hasPermission("ADMIN", PERMISSIONS.ATTENDANCE_MANAGE)).toBe(true);
    expect(hasPermission("ADMIN", PERMISSIONS.SHIFT_MANAGE)).toBe(true);
    expect(hasPermission("ADMIN", PERMISSIONS.REPORTS_ATTENDANCE)).toBe(true);
  });

  it("validates shift, assignment, manual attendance, regularization, and overtime schemas", () => {
    expect(
      createShiftSchema.safeParse({
        name: "General Day",
        code: "gen-01",
        shiftType: "GENERAL",
        startTime: "09:00",
        endTime: "18:00",
      }).success
    ).toBe(true);

    expect(
      createShiftSchema.safeParse({
        name: "Bad Time",
        code: "BAD",
        startTime: "25:99",
        endTime: "18:00",
      }).success
    ).toBe(false);

    expect(
      assignShiftSchema.safeParse({
        shiftId: "11111111-1111-4111-8111-111111111111",
        effectiveFrom: "2026-12-04",
      }).success
    ).toBe(false);

    expect(
      manualAttendanceSchema.safeParse({
        employeeId: "11111111-1111-4111-8111-111111111111",
        attendanceDate: "2026-12-04",
        status: "PRESENT",
        reason: "Forgot badge",
      }).success
    ).toBe(true);

    expect(
      createRegularizationSchema.safeParse({
        attendanceDate: "2026-12-04",
        reason: "Forgot to punch out at gate",
      }).success
    ).toBe(false);

    expect(
      createOvertimeRequestSchema.safeParse({
        attendanceId: "11111111-1111-4111-8111-111111111111",
        requestedMinutes: 90,
        reason: "Production release deployment",
      }).success
    ).toBe(true);
  });

  it("generates non-empty Excel and PDF buffers via export adapters", async () => {
    const payload = {
      filename: "attendance-sample",
      title: "Attendance Report",
      subtitle: "December 2026",
      columns: [
        { key: "code", header: "Code", width: 15 },
        { key: "name", header: "Employee", width: 25 },
        { key: "status", header: "Status", width: 15 },
      ],
      rows: [
        { code: "EMP-001", name: "Alice Johnson", status: "PRESENT" },
        { code: "EMP-002", name: "Bob Smith", status: "LATE" },
      ],
      generatedAt: "2026-12-04T10:00:00.000Z",
      generatedBy: "admin@hrms.local",
    };

    const xlsx = await getExportAdapter("xlsx").render(payload);
    expect(xlsx.mimeType).toContain("spreadsheetml");
    expect(xlsx.filename).toBe("attendance-sample.xlsx");
    expect(xlsx.buffer.byteLength).toBeGreaterThan(1000);

    const pdf = await getExportAdapter("pdf").render(payload);
    expect(pdf.mimeType).toBe("application/pdf");
    expect(pdf.filename).toBe("attendance-sample.pdf");
    expect(pdf.buffer.subarray(0, 4).toString("utf-8")).toBe("%PDF");
    expect(pdf.buffer.byteLength).toBeGreaterThan(500);
  });
});
