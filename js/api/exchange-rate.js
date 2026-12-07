import { addRateHistory, getRateCache, setRateCache } from '../storage.js';
import { fetchJSON } from '../utils/http.js';
import { toISODate } from '../utils/dates.js';

/**
 * ExchangeRate-API, open access endpoint (no API key, updates once a day).
 * Attribution is required, so the footer links to exchangerate-api.com.
 */
const ENDPOINT = 'https://open.er-api.com/v6/latest/USD';

/**
 * Returns today's USD to CRC rate.
 * 1. If the cached rate was saved today, use it (no request).
 * 2. Otherwise fetch a fresh one and save it.
 * 3. If the request fails, fall back to the last saved rate.
 * The "source" property tells the UI which case happened.
 */
export async function loadRate() {
  const todayISO = toISODate(new Date());
  const cache = getRateCache();

  if (cache?.rate && cache.savedOn === todayISO) {
    addRateHistory(todayISO, cache.rate);
    return { ...cache, source: 'cache' };
  }

  try {
    const data = await fetchJSON(ENDPOINT);

    if (data.result !== 'success' || !Number.isFinite(data.rates?.CRC)) {
      throw new Error('Unexpected response from the exchange rate API');
    }

    const rateInfo = {
      rate: data.rates.CRC,
      lastUpdate: data.time_last_update_utc,
      nextUpdate: data.time_next_update_utc,
      savedOn: todayISO,
    };

    setRateCache(rateInfo);
    addRateHistory(todayISO, rateInfo.rate);
    return { ...rateInfo, source: 'api' };
  } catch {
    // No connection or a bad response: use the last saved rate if there is one
    return cache?.rate ? { ...cache, source: 'fallback' } : null;
  }
}
