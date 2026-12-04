export interface LeaveDurationInput {
  startDateStr: string;
  endDateStr: string;
  isHalfDay?: boolean;
  weeklyOffDays: number[];
  holidayDateStrings: ReadonlySet<string>;
  excludeWeeklyOffs: boolean;
  excludeHolidays: boolean;
}

export interface LeaveDurationResult {
  totalDays: number;
  calendarDays: number;
  excludedWeeklyOffDays: number;
  excludedHolidayDays: number;
  leaveDates: string[];
}

export function roundLeaveDays(value: number): number {
  return Math.round(value * 100) / 100;
}

export function normalizeUtcDateOnly(value: string | Date): Date {
  const iso =
    value instanceof Date
      ? value.toISOString().slice(0, 10)
      : new Date(value).toISOString().slice(0, 10);
  return new Date(`${iso}T00:00:00.000Z`);
}

export function calculateLeaveDuration(
  input: LeaveDurationInput
): LeaveDurationResult {
  const start = new Date(`${input.startDateStr}T00:00:00.000Z`);
  const end = new Date(`${input.endDateStr}T00:00:00.000Z`);

  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    throw new Error("Invalid start or end date provided to leave calculator");
  }
  if (end < start) {
    throw new Error("End date cannot be earlier than start date");
  }
  if (input.isHalfDay && input.startDateStr !== input.endDateStr) {
    throw new Error("Half-day leave must start and end on the same date");
  }

  const offSet = new Set(input.weeklyOffDays);
  const leaveDates: string[] = [];
  let calendarDays = 0;
  let excludedWeeklyOffDays = 0;
  let excludedHolidayDays = 0;

  for (
    let cur = new Date(start.getTime());
    cur <= end;
    cur.setUTCDate(cur.getUTCDate() + 1)
  ) {
    calendarDays += 1;
    const dateStr = cur.toISOString().slice(0, 10);
    const dow = cur.getUTCDay();

    if (input.excludeWeeklyOffs && offSet.has(dow)) {
      excludedWeeklyOffDays += 1;
      continue;
    }

    if (input.excludeHolidays && input.holidayDateStrings.has(dateStr)) {
      excludedHolidayDays += 1;
      continue;
    }

    leaveDates.push(dateStr);
  }

  const totalDays = input.isHalfDay
    ? leaveDates.length > 0
      ? 0.5
      : 0
    : leaveDates.length;

  return {
    totalDays: roundLeaveDays(totalDays),
    calendarDays,
    excludedWeeklyOffDays,
    excludedHolidayDays,
    leaveDates,
  };
}

export interface LeaveBalanceComponents {
  openingBalance: number;
  annualAllocation: number;
  accruedBalance: number;
  carryForwardDays: number;
  manualAdjustmentDays: number;
  usedDays: number;
  pendingDays: number;
  expiredDays: number;
  encashedDays: number;
}

export function computeAvailableBalance(b: LeaveBalanceComponents): number {
  return roundLeaveDays(
    b.openingBalance +
      b.annualAllocation +
      b.accruedBalance +
      b.carryForwardDays +
      b.manualAdjustmentDays -
      b.usedDays -
      b.pendingDays -
      b.expiredDays -
      b.encashedDays
  );
}
