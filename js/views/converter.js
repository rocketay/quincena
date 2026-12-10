/**
 * Two-way converter: USD to CRC or CRC to USD as you type.
 * Uses the same cached rate as the rest of the app.
 */

import { getRateHistory, getSettings } from '../storage.js';
import { convert, formatMoney, formatRate } from '../utils/currency.js';
import { formatLongDate, parseISODate } from '../utils/dates.js';
import { renderRateChart } from '../components/rate-chart.js';

const LABELS = {
  USD: 'US dollars ($)',
  CRC: 'Costa Rican colones (₡)',
};

// Direction and amount survive moving between views
let fromCurrency = null;
let amount = '100';

export function render(container, { rateInfo }) {
  const rate = rateInfo?.rate ?? null;
  fromCurrency = fromCurrency ?? (getSettings().mainCurrency === 'USD' ? 'CRC' : 'USD');

  const fallbackNote = rateInfo?.source === 'fallback'
    ? `<p class="note note-warning">Using rate from ${formatLongDate(parseISODate(rateInfo.savedOn))}.</p>`
    : '';

  container.innerHTML = `
    <header class="view-header">
      <h1 id="converter-title" tabindex="-1">Converter</h1>
      <p class="view-subtitle">Quick math between dollars and colones.</p>
    </header>

    <div class="converter-layout">
      <div class="card converter-card" style="--i: 0">
        ${rate ? '' : '<p class="note note-warning">The exchange rate isn\'t available right now. Connect to the internet and reload.</p>'}

        <div class="field field-large">
          <label for="convert-from" id="from-label"></label>
          <input id="convert-from" type="number" inputmode="decimal" min="0" step="any" ${rate ? '' : 'disabled'}>
        </div>

        <button class="swap-button" type="button" id="swap-button" aria-label="Swap currencies" ${rate ? '' : 'disabled'}>
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M7 4v16M3 16l4 4 4-4M17 20V4M13 8l4-4 4 4"/></svg>
        </button>

        <div class="field field-large">
          <span class="label" id="to-label"></span>
          <output id="convert-to" class="converter-output" for="convert-from" aria-labelledby="to-label" aria-live="polite"></output>
        </div>

        ${rate ? `<p class="card-meta">Reference rate ${formatRate(rate)} per $1. Banks buy and sell at slightly different rates.</p>` : ''}
        ${fallbackNote}
      </div>

      <article class="card card-chart" style="--i: 1">
        <h2 class="card-label">Dollar rate, last 30 days</h2>
        <div class="chart-container" id="converter-chart"></div>
      </article>
    </div>
  `;

  const input = container.querySelector('#convert-from');
  const output = container.querySelector('#convert-to');
  const swapButton = container.querySelector('#swap-button');
  const fromLabel = container.querySelector('#from-label');
  const toLabel = container.querySelector('#to-label');

  function toCurrency() {
    return fromCurrency === 'USD' ? 'CRC' : 'USD';
  }

  function update() {
    fromLabel.textContent = LABELS[fromCurrency];
    toLabel.textContent = LABELS[toCurrency()];
    const value = Number(input.value);
    output.textContent = rate && Number.isFinite(value)
      ? formatMoney(convert(value, fromCurrency, toCurrency(), rate), toCurrency())
      : '—';
  }

  input.value = amount;
  update();

  input.addEventListener('input', () => {
    amount = input.value;
    update();
  });

  swapButton.addEventListener('click', () => {
    // The converted value becomes the new starting amount
    const value = Number(input.value);
    if (rate && Number.isFinite(value)) {
      const converted = convert(value, fromCurrency, toCurrency(), rate);
      amount = String(Math.round(converted * 100) / 100);
      input.value = amount;
    }
    fromCurrency = toCurrency();
    swapButton.classList.toggle('is-flipped');
    update();
  });

  renderRateChart(container.querySelector('#converter-chart'), getRateHistory());
}
