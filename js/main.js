/**
 * Entry point. The HTML loads only this file.
 * It refreshes the exchange rate and holidays, then starts the router.
 */

import { startRouter } from './router.js';
import { loadRate } from './api/exchange-rate.js';
import { loadHolidays } from './api/holidays.js';

// Shared data that every view receives
const context = {
  rateInfo: null,
};

async function init() {
  const now = new Date();
  const year = now.getFullYear();

  // In December, also load next year's holidays so January paydays are adjusted correctly
  const years = now.getMonth() === 11 ? [year, year + 1] : [year];

  const [rateInfo] = await Promise.all([loadRate(), ...years.map((y) => loadHolidays(y))]);
  context.rateInfo = rateInfo;

  document.querySelector('#current-year').textContent = year;
  startRouter(context);
}

init();
