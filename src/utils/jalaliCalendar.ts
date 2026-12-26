export interface JalaliDate {
  year: number;
  month: number; // 1..12
  day: number;   // 1..31
}

export interface CalendarDayInfo {
  dateKey: string;       // e.g. "1405-09-01"
  weekdayName: string;   // e.g. "یکشنبه"
  dateLabel: string;     // e.g. "۱ آذر"
  jalali: JalaliDate;
}

export const PERSIAN_WEEKDAYS = [
  'شنبه',
  'یکشنبه',
  'دوشنبه',
  'سه‌شنبه',
  'چهارشنبه',
  'پنجشنبه',
  'جمعه',
] as const;

export const PERSIAN_MONTHS = [
  'فروردین',
  'اردیبهشت',
  'خرداد',
  'تیر',
  'مرداد',
  'شهریور',
  'مهر',
  'آبان',
  'آذر',
  'دی',
  'بهمن',
  'اسفند',
] as const;

export function getJalaliMonthDays(year: number, month: number): number {
  if (month <= 6) return 31;
  if (month <= 11) return 30;
  // Standard 33-year leap cycle check for Esfand
  const leapRemainders = [1, 5, 9, 13, 17, 22, 26, 30];
  return leapRemainders.includes(year % 33) ? 30 : 29;
}

export function formatJalaliKey(date: JalaliDate): string {
  const y = String(date.year);
  const m = String(date.month).padStart(2, '0');
  const d = String(date.day).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseJalaliKey(dateKey: string): JalaliDate | null {
  const cleaned = dateKey.trim().replace(/\//g, '-');
  const parts = cleaned.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) {
    return null;
  }
  const [year, month, day] = parts;
  if (month < 1 || month > 12 || day < 1 || day > getJalaliMonthDays(year, month)) {
    return null;
  }
  return { year, month, day };
}

export function formatJalaliSlash(dateOrKey: JalaliDate | string): string {
  if (typeof dateOrKey === 'string') {
    const parsed = parseJalaliKey(dateOrKey);
    if (!parsed) return dateOrKey.replace(/-/g, '/');
    return `${parsed.year}/${String(parsed.month).padStart(2, '0')}/${String(parsed.day).padStart(2, '0')}`;
  }
  return `${dateOrKey.year}/${String(dateOrKey.month).padStart(2, '0')}/${String(dateOrKey.day).padStart(2, '0')}`;
}

export function toPersianDigits(input: string | number): string {
  const map = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
  return String(input).replace(/\d/g, (digit) => map[Number(digit)]);
}

export function addJalaliDays(base: JalaliDate, delta: number): JalaliDate {
  let { year, month, day } = base;
  let remaining = delta;

  while (remaining > 0) {
    const dim = getJalaliMonthDays(year, month);
    if (day + remaining <= dim) {
      day += remaining;
      remaining = 0;
    } else {
      remaining -= dim - day + 1;
      day = 1;
      month += 1;
      if (month > 12) {
        month = 1;
        year += 1;
      }
    }
  }

  while (remaining < 0) {
    if (day + remaining >= 1) {
      day += remaining;
      remaining = 0;
    } else {
      remaining += day;
      month -= 1;
      if (month < 1) {
        month = 12;
        year -= 1;
      }
      day = getJalaliMonthDays(year, month);
    }
  }

  return { year, month, day };
}

// Reference Saturday: 30 Aban 1405 (so Sunday is 1 Azar 1405, matching the calendar)
export const REFERENCE_WEEK_START: JalaliDate = {
  year: 1405,
  month: 8,
  day: 30,
};

export const DEFAULT_SELECTED_DATE_KEY = '1405-09-01'; // یکشنبه ۱ آذر

function compareJalali(a: JalaliDate, b: JalaliDate): number {
  if (a.year !== b.year) return a.year - b.year;
  if (a.month !== b.month) return a.month - b.month;
  return a.day - b.day;
}

function jalaliDayDiff(from: JalaliDate, to: JalaliDate): number {
  const cmp = compareJalali(from, to);
  if (cmp === 0) return 0;

  const sign = cmp < 0 ? 1 : -1;
  let start = cmp < 0 ? { ...from } : { ...to };
  const end = cmp < 0 ? to : from;

  let days = 0;
  while (start.year < end.year || (start.year === end.year && start.month < end.month)) {
    days += getJalaliMonthDays(start.year, start.month) - start.day + 1;
    start.day = 1;
    start.month += 1;
    if (start.month > 12) {
      start.month = 1;
      start.year += 1;
    }
  }
  days += end.day - start.day;
  return sign * days;
}

export function getJalaliWeekdayIndex(date: JalaliDate): number {
  const diff = jalaliDayDiff(REFERENCE_WEEK_START, date);
  return ((diff % 7) + 7) % 7;
}

export function getWeekDays(weekOffset: number): CalendarDayInfo[] {
  const weekStart = addJalaliDays(REFERENCE_WEEK_START, weekOffset * 7);
  return PERSIAN_WEEKDAYS.map((weekdayName, index) => {
    const jalali = addJalaliDays(weekStart, index);
    return {
      dateKey: formatJalaliKey(jalali),
      weekdayName,
      dateLabel: `${toPersianDigits(jalali.day)} ${PERSIAN_MONTHS[jalali.month - 1]}`,
      jalali,
    };
  });
}

export function formatJalaliDisplay(dateKey: string): string {
  const parts = dateKey.split('-').map(Number);
  if (parts.length !== 3) return dateKey;
  const [, month, day] = parts;
  const monthName = PERSIAN_MONTHS[month - 1] ?? '';
  return `${toPersianDigits(day)} ${monthName}`;
}
