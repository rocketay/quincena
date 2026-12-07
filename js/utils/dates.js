/**
 * Date helpers for Quincena.
 * Every date is treated as a local calendar day ("YYYY-MM-DD") so that
 * time zones never shift a payday or a holiday by one day.
 */

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/** Returns a Date as "YYYY-MM-DD" using local time. */
export function toISODate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** Turns "YYYY-MM-DD" into a local Date at midnight. */
export function parseISODate(iso) {
  const [year, month, day] = iso.split('-').map(Number);
  return new Date(year, month - 1, day);
}

/** Today at local midnight. */
export function today() {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

/** Returns a new Date moved by a number of days (can be negative). */
export function addDays(date, days) {
  const copy = new Date(date);
  copy.setDate(copy.getDate() + days);
  return copy;
}

/** Whole calendar days from "from" to "to". Uses UTC so DST never adds or removes an hour. */
export function daysBetween(from, to) {
  const start = Date.UTC(from.getFullYear(), from.getMonth(), from.getDate());
  const end = Date.UTC(to.getFullYear(), to.getMonth(), to.getDate());
  return Math.round((end - start) / MS_PER_DAY);
}

/** Number of days in a month (month is 0-based). */
export function daysInMonth(year, month) {
  return new Date(year, month + 1, 0).getDate();
}

export function isWeekend(date) {
  const day = date.getDay();
  return day === 0 || day === 6;
}

export function isSameDay(a, b) {
  return daysBetween(a, b) === 0;
}

/**
 * The calendar date of a payday setting in a given month.
 * A setting is a day number ("15") or "last". Days that don't exist
 * in short months (like the 31st) fall back to the last day.
 */
export function scheduledPayday(year, month, setting) {
  const lastDay = daysInMonth(year, month);
  const day = setting === 'last' ? lastDay : Math.min(Number(setting), lastDay);
  return new Date(year, month, day);
}

/**
 * Moves a date back until it lands on a business day
 * (not a weekend and not a holiday). Returns the new date and why it moved.
 */
export function toPreviousBusinessDay(date, holidaySet) {
  let current = new Date(date);
  let reason = null;

  while (isWeekend(current) || holidaySet.has(toISODate(current))) {
    if (!reason) {
      reason = isWeekend(current) ? 'weekend' : 'holiday';
    }
    current = addDays(current, -1);
  }

  return { date: current, reason };
}

/** All adjusted paydays whose scheduled date is in the given month. */
export function getPaydaysForMonth(year, month, paydaySettings, holidaySet) {
  return paydaySettings
    .filter(Boolean)
    .map((setting) => {
      const scheduled = scheduledPayday(year, month, setting);
      const { date, reason } = toPreviousBusinessDay(scheduled, holidaySet);
      return { date, scheduled, reason };
    })
    .sort((a, b) => a.date - b.date);
}

/**
 * The first adjusted payday strictly after "fromDate".
 * Checks the current month and the next two, because an adjusted payday
 * can move back into an earlier month.
 */
export function getNextPayday(fromDate, paydaySettings, holidaySet) {
  const candidates = [];

  for (let offset = 0; offset < 3; offset += 1) {
    const monthStart = new Date(fromDate.getFullYear(), fromDate.getMonth() + offset, 1);
    candidates.push(
      ...getPaydaysForMonth(monthStart.getFullYear(), monthStart.getMonth(), paydaySettings, holidaySet),
    );
  }

  const upcoming = candidates
    .filter((payday) => daysBetween(fromDate, payday.date) > 0)
    .sort((a, b) => a.date - b.date);

  return upcoming[0] ?? null;
}

/** True when any adjusted payday falls on the given date. */
export function isPayday(date, paydaySettings, holidaySet) {
  const paydays = [
    ...getPaydaysForMonth(date.getFullYear(), date.getMonth(), paydaySettings, holidaySet),
    ...getPaydaysForMonth(date.getFullYear(), date.getMonth() + 1, paydaySettings, holidaySet),
  ];
  return paydays.some((payday) => isSameDay(payday.date, date));
}

const shortDateFormatter = new Intl.DateTimeFormat('en-US', {
  weekday: 'short',
  month: 'short',
  day: 'numeric',
});

const longDateFormatter = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
});

const monthFormatter = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' });

/** "Fri, Dec 15" */
export function formatShortDate(date) {
  return shortDateFormatter.format(date);
}

/** "Dec 15, 2026" */
export function formatLongDate(date) {
  return longDateFormatter.format(date);
}

/** "December 2026" */
export function formatMonth(date) {
  return monthFormatter.format(date);
}
