/**
 * Dashboard: total balance, daily budget, next payday, holiday alert,
 * rate history and upcoming holidays.
 */

import { getSettings, getRateHistory, getTransactions } from '../storage.js';
import {
  getBalances,
  getDailyBudget,
  getHolidays,
  getUpcomingHolidays,
  isTodayPayday,
} from '../state.js';
import { formatInMainCurrency, formatMoney, formatRate } from '../utils/currency.js';
import { daysBetween, formatLongDate, formatShortDate, parseISODate, today } from '../utils/dates.js';
import { animateNumber } from '../utils/animate.js';
import { escapeHTML } from '../utils/dom.js';
import { renderRateChart } from '../components/rate-chart.js';

// Remember the last numbers shown, so the counter animates from the old value to the new one
const lastShown = { total: 0, perDay: 0 };

function holidayBannerHTML() {
  const upcoming = getUpcomingHolidays(7);
  if (upcoming.length === 0) {
    return '';
  }

  const next = upcoming[0];
  const date = parseISODate(next.date);
  const distance = daysBetween(today(), date);
  const when = distance === 0 ? 'today' : distance === 1 ? 'tomorrow' : `on ${formatShortDate(date)}`;

  return `
    <aside class="banner" aria-label="Holiday alert">
      <svg class="banner-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 9v4M12 17h.01M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/></svg>
      <p><strong>${escapeHTML(next.localName)}</strong> is ${when}. Banks close and there's no new exchange rate, so change dollars or pay bills before then.</p>
    </aside>
  `;
}

function rateLineHTML(rateInfo) {
  if (!rateInfo) {
    return '<p class="note note-warning">The exchange rate isn\'t available. Connect to the internet and reload to see your total in one currency.</p>';
  }

  const savedOn = formatLongDate(parseISODate(rateInfo.savedOn));
  const fallbackNote = rateInfo.source === 'fallback'
    ? `<p class="note note-warning">Using rate from ${savedOn}. The rate service couldn't be reached.</p>`
    : '';

  return `
    <p class="card-meta">Reference rate ${formatRate(rateInfo.rate)} per $1 · updated ${savedOn}</p>
    ${fallbackNote}
  `;
}

function upcomingHolidaysHTML() {
  const start = today();
  const next = getHolidays()
    .filter((holiday) => daysBetween(start, parseISODate(holiday.date)) >= 0)
    .slice(0, 4);

  if (next.length === 0) {
    return '<p class="card-meta">No holidays loaded yet.</p>';
  }

  return `
    <ul class="holiday-list">
      ${next.map((holiday) => `
        <li>
          <span class="holiday-date">${formatShortDate(parseISODate(holiday.date))}</span>
          <span>${escapeHTML(holiday.localName)}</span>
        </li>
      `).join('')}
    </ul>
  `;
}

export function render(container, { rateInfo }) {
  const settings = getSettings();
  const rate = rateInfo?.rate ?? null;
  const balances = getBalances();
  const budget = rate ? getDailyBudget(rate) : null;
  const isEmpty = getTransactions().length === 0 && balances.usd === 0 && balances.crc === 0;
  const main = settings.mainCurrency;
  const secondary = main === 'USD' ? 'CRC' : 'USD';

  const totalCRC = rate ? balances.usd * rate + balances.crc : null;
  const formatMain = (amountCRC) => formatInMainCurrency(amountCRC, main, rate);

  // Pieces of the budget and payday cards
  let budgetBody = '<p class="card-meta">Set your paydays in <a href="#settings">Settings</a> to see your daily budget.</p>';
  let paydayBody = budgetBody;

  if (budget) {
    const { payday, days, bills, billsCRC, perDay } = budget;
    const billsNote = bills.length > 0
      ? `<p class="card-meta">After ${formatMain(billsCRC)} in bills due before payday.</p>`
      : '';
    const warning = perDay < 0
      ? '<p class="note note-warning">Your bills before payday are bigger than your balance.</p>'
      : '';

    budgetBody = `
      <p class="card-value ${perDay < 0 ? 'is-negative' : ''}" id="budget-value">${formatMain(0)}</p>
      <p class="card-meta">per day for the next ${days} ${days === 1 ? 'day' : 'days'}</p>
      ${billsNote}
      ${warning}
    `;

    const movedNote = payday.reason
      ? `<p class="card-meta">Moved from ${formatShortDate(payday.scheduled)} because of a ${payday.reason}.</p>`
      : '';

    paydayBody = `
      <p class="card-value">${days} ${days === 1 ? 'day' : 'days'}</p>
      <p class="card-meta">${formatShortDate(payday.date)}</p>
      ${movedNote}
    `;
  } else if (!rate) {
    budgetBody = '<p class="card-meta">Needs today\'s exchange rate.</p>';
  }

  const totalBody = rate
    ? `
      <p class="card-value" id="total-value">${formatMain(0)}</p>
      <p class="card-meta">≈ ${formatMoney(main === 'USD' ? totalCRC : totalCRC / rate, secondary)}
        · ${formatMoney(balances.usd, 'USD')} + ${formatMoney(balances.crc, 'CRC')}</p>
    `
    : `
      <p class="card-value card-value-small">${formatMoney(balances.usd, 'USD')} + ${formatMoney(balances.crc, 'CRC')}</p>
    `;

  container.innerHTML = `
    <header class="view-header">
      <h1 id="dashboard-title" tabindex="-1">Dashboard</h1>
      <p class="view-subtitle">${isTodayPayday() ? 'It\'s payday today. ' : ''}Your dollars and colones in one honest number.</p>
    </header>

    ${holidayBannerHTML()}

    ${isEmpty ? '<p class="note">Start by adding your current balances in <a href="#settings">Settings</a>.</p>' : ''}

    <div class="dashboard-grid">
      <article class="card card-total" style="--i: 0">
        <h2 class="card-label">Total balance</h2>
        ${totalBody}
        ${rateLineHTML(rateInfo)}
      </article>

      <article class="card card-budget" style="--i: 1">
        <h2 class="card-label">Daily budget until payday</h2>
        ${budgetBody}
      </article>

      <article class="card card-payday" style="--i: 2">
        <h2 class="card-label">Next payday</h2>
        ${paydayBody}
      </article>

      <article class="card card-chart" style="--i: 3">
        <h2 class="card-label">Dollar rate, last 30 days</h2>
        <div class="chart-container" id="dashboard-chart"></div>
      </article>

      <article class="card card-holidays" style="--i: 4">
        <h2 class="card-label">Upcoming holidays</h2>
        ${upcomingHolidaysHTML()}
      </article>
    </div>
  `;

  renderRateChart(container.querySelector('#dashboard-chart'), getRateHistory());

  // Count the big numbers up (or down) from the last values shown
  if (rate) {
    animateNumber(container.querySelector('#total-value'), lastShown.total, totalCRC, formatMain);
    lastShown.total = totalCRC;
  }
  if (budget) {
    animateNumber(container.querySelector('#budget-value'), lastShown.perDay, budget.perDay, formatMain);
    lastShown.perDay = budget.perDay;
  }
}
