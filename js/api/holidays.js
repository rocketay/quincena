import { getHolidayCache, setHolidaysForYear } from '../storage.js';
import { fetchJSON } from '../utils/http.js';

/**
 * Nager.Date public holidays API for Costa Rica (country code CR).
 */
const BASE_URL = 'https://date.nager.at/api/v3/PublicHolidays';

/**
 * Holidays the API is missing. Nager.Date's 2026 list for Costa Rica
 * does not include Día de las Culturas (October 12).
 */
export const EXTRA_HOLIDAYS = [
  { date: '2026-10-12', localName: 'Día de las Culturas', name: 'Day of Cultures' },
];

/**
 * Returns Costa Rica's public holidays for a year.
 * Each year is fetched only once and then read from localStorage.
 */
export async function loadHolidays(year) {
  const cache = getHolidayCache();

  if (Array.isArray(cache[year]) && cache[year].length > 0) {
    return cache[year];
  }

  try {
    const data = await fetchJSON(`${BASE_URL}/${year}/CR`);

    const holidays = data
      .filter((holiday) => !Array.isArray(holiday.types) || holiday.types.includes('Public'))
      .map(({ date, localName, name, types }) => ({ date, localName, name, types }));

    setHolidaysForYear(year, holidays);
    return holidays;
  } catch {
    // Offline or API down: return whatever we have (maybe nothing)
    return Array.isArray(cache[year]) ? cache[year] : [];
  }
}
