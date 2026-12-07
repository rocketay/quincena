/**
 * The only module that touches localStorage.
 * Every read has a safe fallback, so broken or missing data never crashes the app.
 */

const KEYS = {
  transactions: 'quincena.transactions',
  settings: 'quincena.settings',
  rateCache: 'quincena.rateCache',
  rateHistory: 'quincena.rateHistory',
  holidays: 'quincena.holidays',
};

const DEFAULT_SETTINGS = {
  paydays: ['15', 'last'],
  startUSD: 0,
  startCRC: 0,
  mainCurrency: 'CRC',
  customHolidays: [],
  hiddenHolidays: [],
  bills: [],
};

// Keep about a year of daily rates
const MAX_HISTORY_DAYS = 400;

function read(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? fallback : JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function write(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

/* ---------- Transactions ---------- */

export function getTransactions() {
  const list = read(KEYS.transactions, []);
  return Array.isArray(list) ? list : [];
}

export function saveTransactions(list) {
  return write(KEYS.transactions, list);
}

export function addTransaction(transaction) {
  const list = getTransactions();
  list.push(transaction);
  return saveTransactions(list);
}

export function deleteTransaction(id) {
  const list = getTransactions().filter((transaction) => transaction.id !== id);
  return saveTransactions(list);
}

/* ---------- Settings ---------- */

export function getSettings() {
  const saved = read(KEYS.settings, {});
  return { ...DEFAULT_SETTINGS, ...(saved && typeof saved === 'object' ? saved : {}) };
}

export function updateSettings(changes) {
  const next = { ...getSettings(), ...changes };
  write(KEYS.settings, next);
  return next;
}

/* ---------- Exchange rate ---------- */

export function getRateCache() {
  return read(KEYS.rateCache, null);
}

export function setRateCache(rateInfo) {
  return write(KEYS.rateCache, rateInfo);
}

export function getRateHistory() {
  const history = read(KEYS.rateHistory, {});
  return history && typeof history === 'object' ? history : {};
}

/** Saves one rate per day. Old days beyond the limit are dropped. */
export function addRateHistory(isoDate, rate) {
  const history = getRateHistory();
  history[isoDate] = rate;

  const dates = Object.keys(history).sort();
  dates.slice(0, Math.max(0, dates.length - MAX_HISTORY_DAYS)).forEach((date) => {
    delete history[date];
  });

  return write(KEYS.rateHistory, history);
}

/* ---------- Holidays ---------- */

export function getHolidayCache() {
  const cache = read(KEYS.holidays, {});
  return cache && typeof cache === 'object' ? cache : {};
}

export function setHolidaysForYear(year, holidays) {
  const cache = getHolidayCache();
  cache[year] = holidays;
  return write(KEYS.holidays, cache);
}
