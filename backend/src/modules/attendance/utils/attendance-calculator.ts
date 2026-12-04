import type { AttendanceStatus } from "@/generated/prisma/client";

export interface CompanyDateParts {
  dateString: string; // YYYY-MM-DD in company timezone
  attendanceDate: Date; // UTC midnight Date representing YYYY-MM-DD for @db.Date
  minutesSinceMidnight: number;
  dayOfWeek: number; // 0 = Sun ... 6 = Sat
}

const WEEKDAY_MAP: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

export function getCompanyDateParts(
  instant: Date,
  timezone = "UTC"
): CompanyDateParts {
  const safeTz = timezone || "UTC";
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: safeTz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    weekday: "short",
    hour12: false,
  });

  const parts = formatter.formatToParts(instant);
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? "";

  const year = get("year");
  const month = get("month");
  const day = get("day");
  const hourRaw = Number(get("hour"));
  const hour = hourRaw === 24 ? 0 : hourRaw;
  const minute = Number(get("minute"));
  const weekday = get("weekday");

  const dateString = `${year}-${month}-${day}`;
  const attendanceDate = new Date(`${dateString}T00:00:00.000Z`);

  return {
    dateString,
    attendanceDate,
    minutesSinceMidnight: hour * 60 + minute,
    dayOfWeek: WEEKDAY_MAP[weekday] ?? instant.getUTCDay(),
  };
}

export function parseTimeToMinutes(hhmm: string): number {
  const [hStr, mStr] = hhmm.split(":");
  const h = Number(hStr ?? 0);
  const m = Number(mStr ?? 0);
  return h * 60 + m;
}

export function calculateLateArrival(params: {
  checkInMinutes: number;
  shiftStartTime: string;
  gracePeriodMinutes: number;
  lateArrivalThresholdMinutes: number;
}): { isLate: boolean; lateByMinutes: number } {
  const shiftStart = parseTimeToMinutes(params.shiftStartTime);
  const diff = params.checkInMinutes - shiftStart;
  const effectiveAllowance = Math.max(
    params.gracePeriodMinutes,
    params.lateArrivalThresholdMinutes
  );

  if (diff > effectiveAllowance) {
    return { isLate: true, lateByMinutes: diff };
  }
  return { isLate: false, lateByMinutes: 0 };
}

export function calculateEarlyDeparture(params: {
  checkOutMinutes: number;
  shiftStartTime: string;
  shiftEndTime: string;
  crossesMidnight: boolean;
  earlyDepartureThresholdMinutes: number;
  sameDayCheckInAndOut: boolean;
}): { isEarlyDeparture: boolean; earlyDepartureMinutes: number } {
  const startMinutes = parseTimeToMinutes(params.shiftStartTime);
  const endMinutes = parseTimeToMinutes(params.shiftEndTime);

  if (!params.crossesMidnight) {
    const diff = endMinutes - params.checkOutMinutes;
    if (diff > params.earlyDepartureThresholdMinutes) {
      return { isEarlyDeparture: true, earlyDepartureMinutes: diff };
    }
    return { isEarlyDeparture: false, earlyDepartureMinutes: 0 };
  }

  // Night shift crossing midnight: e.g. 22:00 -> 06:00
  const adjustedShiftEnd = endMinutes + 24 * 60;
  const adjustedCheckOut =
    params.sameDayCheckInAndOut && params.checkOutMinutes >= startMinutes
      ? params.checkOutMinutes
      : params.checkOutMinutes + 24 * 60;

  const diff = adjustedShiftEnd - adjustedCheckOut;
  if (diff > params.earlyDepartureThresholdMinutes) {
    return { isEarlyDeparture: true, earlyDepartureMinutes: diff };
  }
  return { isEarlyDeparture: false, earlyDepartureMinutes: 0 };
}

export function calculateWorkingAndOvertime(params: {
  checkInTime: Date;
  checkOutTime: Date;
  totalBreakMinutes: number;
  expectedWorkingMinutes: number;
  overtimeEligible: boolean;
  overtimeMinMinutes: number;
  halfDayThresholdMinutes: number;
  isLate: boolean;
}): {
  totalWorkingMinutes: number;
  calculatedOvertimeMinutes: number;
  status: AttendanceStatus;
} {
  const grossMinutes = Math.max(
    0,
    Math.floor(
      (params.checkOutTime.getTime() - params.checkInTime.getTime()) / 60_000
    )
  );
  const totalWorkingMinutes = Math.max(
    0,
    grossMinutes - Math.max(0, params.totalBreakMinutes)
  );

  let calculatedOvertimeMinutes = 0;
  if (params.overtimeEligible) {
    const extra = totalWorkingMinutes - params.expectedWorkingMinutes;
    if (extra >= params.overtimeMinMinutes) {
      calculatedOvertimeMinutes = extra;
    }
  }

  let status: AttendanceStatus = "PRESENT";
  if (totalWorkingMinutes < params.halfDayThresholdMinutes) {
    status = "HALF_DAY";
  } else if (params.isLate) {
    status = "LATE";
  }

  return {
    totalWorkingMinutes,
    calculatedOvertimeMinutes,
    status,
  };
}
