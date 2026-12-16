import {
  startOfMonth,
  endOfMonth,
  eachDayOfInterval,
  isWeekend,
  startOfWeek,
  endOfWeek,
  isBefore,
  isAfter,
  isSameDay,
  format,
} from "date-fns";

/** Count business days (Mon-Fri) in a date range, inclusive */
export function countBusinessDays(start: Date, end: Date): number {
  if (isAfter(start, end)) return 0;
  return eachDayOfInterval({ start, end }).filter((d) => !isWeekend(d)).length;
}

/** Get business days in a month */
export function businessDaysInMonth(monthRef: Date): number {
  return countBusinessDays(startOfMonth(monthRef), endOfMonth(monthRef));
}

/** Get business days elapsed in the month up to and including today */
export function businessDaysElapsedInMonth(monthRef: Date, today: Date): number {
  const mStart = startOfMonth(monthRef);
  const mEnd = endOfMonth(monthRef);
  const effectiveEnd = isAfter(today, mEnd) ? mEnd : isBefore(today, mStart) ? mStart : today;
  return countBusinessDays(mStart, effectiveEnd);
}

/** Get 4 fixed weeks within a month (days 1-7, 8-14, 15-21, 22-end) */
export function getWeeksInMonth(monthRef: Date): { start: Date; end: Date }[] {
  const mStart = startOfMonth(monthRef);
  const mEnd = endOfMonth(monthRef);
  const year = mStart.getFullYear();
  const month = mStart.getMonth();

  return [
    { start: mStart, end: new Date(year, month, 7, 23, 59, 59) },
    { start: new Date(year, month, 8), end: new Date(year, month, 14, 23, 59, 59) },
    { start: new Date(year, month, 15), end: new Date(year, month, 21, 23, 59, 59) },
    { start: new Date(year, month, 22), end: mEnd },
  ];
}

/** Get business days in a specific week */
export function businessDaysInWeek(weekStart: Date, weekEnd: Date): number {
  return countBusinessDays(weekStart, weekEnd);
}

/** Get business days elapsed in a week up to today */
export function businessDaysElapsedInWeek(
  weekStart: Date,
  weekEnd: Date,
  today: Date
): number {
  const effectiveEnd = isAfter(today, weekEnd) ? weekEnd : isBefore(today, weekStart) ? weekStart : today;
  return countBusinessDays(weekStart, effectiveEnd);
}

/** Get week number label */
export function getWeekLabel(index: number): string {
  return `Sem ${index + 1}`;
}

/** Get current week index within a month */
export function getCurrentWeekIndex(monthRef: Date, today: Date): number {
  const weeks = getWeeksInMonth(monthRef);
  for (let i = 0; i < weeks.length; i++) {
    const { start, end } = weeks[i];
    if (
      (isAfter(today, start) || isSameDay(today, start)) &&
      (isBefore(today, end) || isSameDay(today, end))
    ) {
      return i;
    }
  }
  return 0;
}
