export type ReportingPeriod = { start: string; end: string; label: string };

function isoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function utcDate(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}

function shiftDays(value: string, days: number): string {
  const date = utcDate(value);
  date.setUTCDate(date.getUTCDate() + days);
  return isoDate(date);
}

function monthStart(year: number, monthIndex: number): string {
  return isoDate(new Date(Date.UTC(year, monthIndex, 1)));
}

export function getDayPeriod(today: string, offset = 0): ReportingPeriod {
  const start = shiftDays(today, offset);
  const label = offset === 0 ? "Today" : new Intl.DateTimeFormat("en-NG", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).format(utcDate(start));
  return { start, end: start, label };
}

export function getYearPeriod(today: string, offset = 0): ReportingPeriod {
  const current = utcDate(today);
  const year = current.getUTCFullYear() + offset;
  const start = `${year}-01-01`;
  const end = offset === 0 ? today : `${year}-12-31`;
  return { start, end, label: String(year) };
}

export function getMonthPeriod(today: string, offset = 0): ReportingPeriod {
  const current = utcDate(today);
  const start = monthStart(current.getUTCFullYear(), current.getUTCMonth() + offset);
  const nextStart = monthStart(current.getUTCFullYear(), current.getUTCMonth() + offset + 1);
  const end = offset === 0 ? today : shiftDays(nextStart, -1);
  const monthName = new Intl.DateTimeFormat("en-NG", { month: "long", timeZone: "UTC" }).format(utcDate(start));
  return { start, end, label: monthName };
}

export function getWeekPeriod(today: string, offset = 0): ReportingPeriod {
  const date = utcDate(today);
  const mondayOffset = (date.getUTCDay() + 6) % 7;
  const start = shiftDays(today, -mondayOffset + offset * 7);
  const end = offset === 0 ? today : shiftDays(start, 6);
  return { start, end, label: offset === 0 ? "This week" : offset === -1 ? "Last week" : "Week" };
}

export function getLagosToday(now = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Lagos", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(now);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

export function resolveReportingPeriod(question: string, today = getLagosToday()): ReportingPeriod {
  const current = utcDate(today);
  const year = current.getUTCFullYear();
  const month = current.getUTCMonth();
  const dayOfWeek = (current.getUTCDay() + 6) % 7;
  const weekStart = shiftDays(today, -dayOfWeek);

  if (/\b(last|previous)\s+week\b/i.test(question)) {
    const start = shiftDays(weekStart, -7);
    return { start, end: shiftDays(weekStart, -1), label: "last week" };
  }
  if (/\b(this|current)\s+week\b/i.test(question)) return { start: weekStart, end: today, label: "this week" };
  if (/\b(last|previous)\s+month\b/i.test(question)) {
    const start = monthStart(year, month - 1);
    return { start, end: shiftDays(monthStart(year, month), -1), label: "last month" };
  }
  if (/\b(last|previous)\s+year\b/i.test(question)) return { start: `${year - 1}-01-01`, end: `${year - 1}-12-31`, label: "last year" };
  if (/\b(this|current)\s+year\b/i.test(question)) return { start: `${year}-01-01`, end: today, label: "this year" };
  if (/\byesterday\b/i.test(question)) {
    const start = shiftDays(today, -1);
    return { start, end: start, label: "yesterday" };
  }
  if (/\btoday\b/i.test(question)) return { start: today, end: today, label: "today" };
  return { start: monthStart(year, month), end: today, label: "this month" };
}

export function resolveTransactionDate(referenceText: string, modelDate: string | null, today = getLagosToday()): string | null {
  const text = referenceText.toLocaleLowerCase();
  const current = utcDate(today);
  if (/\bday before yesterday\b/.test(text)) return shiftDays(today, -2);
  if (/\byesterday\b/.test(text)) return shiftDays(today, -1);
  if (/\btoday\b/.test(text)) return today;
  const daysAgo = /\b(\d{1,3})\s+days? ago\b/.exec(text);
  if (daysAgo) return shiftDays(today, -Number(daysAgo[1]));
  const weekdays = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
  const lastWeekday = /\blast\s+(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/.exec(text);
  if (lastWeekday) {
    const target = weekdays.indexOf(lastWeekday[1]);
    const delta = (current.getUTCDay() - target + 7) % 7 || 7;
    return shiftDays(today, -delta);
  }
  if (/\b(last|previous)\s+week\b/.test(text)) return null;
  if (modelDate) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(modelDate) || modelDate.startsWith("0000")) return null;
    const parsed = utcDate(modelDate);
    return Number.isFinite(parsed.getTime()) && isoDate(parsed) === modelDate ? modelDate : null;
  }
  return today;
}
