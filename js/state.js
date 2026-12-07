/**
 * Derived data built from what is saved in storage:
 * balances, the merged holiday list, the next payday, bills, and the daily budget.
 * Views use these functions instead of repeating the math.
 */

import { getHolidayCache, getSettings, getTransactions } from './storage.js';
import { EXTRA_HOLIDAYS } from './api/holidays.js';
import { toCRC } from './utils/currency.js';
import {
  daysBetween,
  daysInMonth,
  getNextPayday,
  isPayday,
  parseISODate,
  today,
} from './utils/dates.js';

/** Current balance in each currency: starting balance plus income minus expenses. */
export function getBalances() {
  const settings = getSettings();
  const balances = {
    usd: Number(settings.startUSD) || 0,
    crc: Number(settings.startCRC) || 0,
  };

  getTransactions().forEach((transaction) => {
    const sign = transaction.type === 'income' ? 1 : -1;
    const amount = Number(transaction.amount) || 0;
    if (transaction.currency === 'USD') {
      balances.usd += sign * amount;
    } else {
      balances.crc += sign * amount;
    }
  });

  return balances;
}

/** Total balance in colones at the given rate. */
export function getTotalCRC(rate) {
  const { usd, crc } = getBalances();
  return usd * rate + crc;
}

/**
 * Every known holiday: API data + fixes for missing days + the user's own,
 * minus the ones the user removed. Sorted by date.
 */
export function getHolidays({ includeHidden = false } = {}) {
  const settings = getSettings();
  const byDate = new Map();

  Object.values(getHolidayCache()).forEach((list) => {
    if (Array.isArray(list)) {
      list.forEach((holiday) => byDate.set(holiday.date, { ...holiday, source: 'api' }));
    }
  });

  EXTRA_HOLIDAYS.forEach((holiday) => {
    if (!byDate.has(holiday.date)) {
      byDate.set(holiday.date, { ...holiday, source: 'fix' });
    }
  });

  settings.customHolidays.forEach((holiday) => {
    byDate.set(holiday.date, {
      date: holiday.date,
      localName: holiday.name,
      name: holiday.name,
      source: 'custom',
    });
  });

  const hidden = new Set(settings.hiddenHolidays);
  const holidays = [...byDate.values()].map((holiday) => ({
    ...holiday,
    hidden: hidden.has(holiday.date),
  }));

  return holidays
    .filter((holiday) => includeHidden || !holiday.hidden)
    .sort((a, b) => a.date.localeCompare(b.date));
}

/** A Set of holiday dates ("YYYY-MM-DD") for fast lookups. */
export function getHolidaySet() {
  return new Set(getHolidays().map((holiday) => holiday.date));
}

/** Holidays from today up to "daysAhead" days from now. */
export function getUpcomingHolidays(daysAhead) {
  const start = today();
  return getHolidays().filter((holiday) => {
    const distance = daysBetween(start, parseISODate(holiday.date));
    return distance >= 0 && distance <= daysAhead;
  });
}

/** The next adjusted payday after today, or null if no paydays are set. */
export function getNextPaydayInfo() {
  const { paydays } = getSettings();
  return getNextPayday(today(), paydays, getHolidaySet());
}

export function isTodayPayday() {
  const { paydays } = getSettings();
  return isPayday(today(), paydays, getHolidaySet());
}

/** The due date of a monthly bill in a given month (day 31 becomes the last day in short months). */
export function getBillDueDate(bill, year, month) {
  return new Date(year, month, Math.min(Number(bill.day), daysInMonth(year, month)));
}

/** Bills due from "from" (inclusive) until "until" (exclusive). */
export function getBillsDue(from, until) {
  const { bills } = getSettings();
  const due = [];

  for (let offset = 0; offset < 3; offset += 1) {
    const monthStart = new Date(from.getFullYear(), from.getMonth() + offset, 1);
    bills.forEach((bill) => {
      const date = getBillDueDate(bill, monthStart.getFullYear(), monthStart.getMonth());
      if (daysBetween(from, date) >= 0 && daysBetween(date, until) > 0) {
        due.push({ ...bill, date });
      }
    });
  }

  return due.sort((a, b) => a.date - b.date);
}

/**
 * The main number of the app: how much can be spent per day until payday.
 * Bills due before payday are taken out first.
 */
export function getDailyBudget(rate) {
  const payday = getNextPaydayInfo();
  if (!payday || !rate) {
    return null;
  }

  const start = today();
  const days = Math.max(1, daysBetween(start, payday.date));
  const total = getTotalCRC(rate);
  const bills = getBillsDue(start, payday.date);
  const billsCRC = bills.reduce((sum, bill) => sum + toCRC(Number(bill.amount), bill.currency, rate), 0);
  const available = total - billsCRC;

  return {
    payday,
    days,
    total,
    bills,
    billsCRC,
    available,
    perDay: available / days,
  };
}
