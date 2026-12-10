/**
 * Transactions: add income and expenses in USD or CRC, filter them,
 * delete them, and export them to CSV.
 */

import { addTransaction, deleteTransaction, getSettings, getTransactions } from '../storage.js';
import { formatMoney, formatRate, toCRC } from '../utils/currency.js';
import { formatShortDate, parseISODate, toISODate } from '../utils/dates.js';
import { announce, createId, escapeHTML } from '../utils/dom.js';
import { downloadCSV, transactionsToCSV } from '../utils/csv.js';

const CATEGORIES = [
  'Salary',
  'Freelance',
  'Groceries',
  'Food out',
  'Transport',
  'Housing',
  'Utilities',
  'Health',
  'Family',
  'Fun',
  'Other',
];

// Filters stay the same while moving between views
const filters = { type: 'all', currency: 'all', month: '' };

function getFilteredTransactions() {
  return getTransactions()
    .filter((transaction) => filters.type === 'all' || transaction.type === filters.type)
    .filter((transaction) => filters.currency === 'all' || transaction.currency === filters.currency)
    .filter((transaction) => !filters.month || transaction.date.startsWith(filters.month))
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
}

function transactionItemHTML(transaction, currentRate) {
  const isIncome = transaction.type === 'income';
  const sign = isIncome ? '+' : '−';
  const date = formatShortDate(parseISODate(transaction.date));
  const amountText = `${sign}${formatMoney(Number(transaction.amount), transaction.currency)}`;
  const rate = transaction.rate ?? currentRate;

  const converted = transaction.currency === 'USD' && rate
    ? `<p class="tx-converted">≈ ${formatMoney(transaction.amount * rate, 'CRC')} at ${formatRate(rate)}</p>`
    : '';

  return `
    <li class="transaction-item ${isIncome ? 'is-income' : 'is-expense'}">
      <div class="tx-main">
        <p class="tx-category">${escapeHTML(transaction.category)}</p>
        ${transaction.note ? `<p class="tx-note">${escapeHTML(transaction.note)}</p>` : ''}
        <p class="tx-date">${date}</p>
      </div>
      <div class="tx-amount">
        <p class="amount">${amountText}</p>
        ${converted}
      </div>
      <button class="icon-button" type="button" data-delete="${escapeHTML(transaction.id)}"
        aria-label="Delete ${escapeHTML(transaction.category)} ${transaction.type} of ${amountText} from ${date}">
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M18 6 6 18M6 6l12 12"/></svg>
      </button>
    </li>
  `;
}

function renderList(container, currentRate) {
  const list = getFilteredTransactions();
  const listElement = container.querySelector('#transaction-list');
  const summary = container.querySelector('#list-summary');

  if (list.length === 0) {
    listElement.innerHTML = '<li class="empty">No transactions match these filters yet.</li>';
    summary.textContent = '';
    return;
  }

  listElement.innerHTML = list.map((transaction) => transactionItemHTML(transaction, currentRate)).join('');

  // Totals in colones, using each transaction's saved rate
  const totals = list.reduce((sum, transaction) => {
    const rate = transaction.rate ?? currentRate ?? 0;
    const amountCRC = toCRC(Number(transaction.amount), transaction.currency, rate);
    sum[transaction.type] += amountCRC;
    return sum;
  }, { income: 0, expense: 0 });

  summary.textContent = `${list.length} ${list.length === 1 ? 'transaction' : 'transactions'} · `
    + `In ${formatMoney(totals.income, 'CRC')} · Out ${formatMoney(totals.expense, 'CRC')}`;
}

export function render(container, { rateInfo }) {
  const currentRate = rateInfo?.rate ?? null;
  const { mainCurrency } = getSettings();
  const isWide = window.matchMedia('(min-width: 900px)').matches;

  container.innerHTML = `
    <header class="view-header">
      <h1 id="transactions-title" tabindex="-1">Transactions</h1>
      <p class="view-subtitle">Log money in dollars or colones. Each entry keeps the rate from the day you add it.</p>
    </header>

    <div class="transactions-layout">
      <form class="card form" id="transaction-form" style="--i: 0">
        <h2>Add a transaction</h2>

        <fieldset class="segmented">
          <legend>Type</legend>
          <input type="radio" id="type-expense" name="type" value="expense" checked>
          <label for="type-expense">Expense</label>
          <input type="radio" id="type-income" name="type" value="income">
          <label for="type-income">Income</label>
        </fieldset>

        <div class="form-row">
          <div class="field">
            <label for="tx-amount">Amount</label>
            <input id="tx-amount" name="amount" type="number" inputmode="decimal" min="0.01" step="0.01" required>
          </div>
          <div class="field">
            <label for="tx-currency">Currency</label>
            <select id="tx-currency" name="currency">
              <option value="CRC" ${mainCurrency === 'CRC' ? 'selected' : ''}>₡ Colones</option>
              <option value="USD" ${mainCurrency === 'USD' ? 'selected' : ''}>$ Dollars</option>
            </select>
          </div>
        </div>

        <div class="form-row">
          <div class="field">
            <label for="tx-category">Category</label>
            <select id="tx-category" name="category">
              ${CATEGORIES.map((category) => `<option>${category}</option>`).join('')}
            </select>
          </div>
          <div class="field">
            <label for="tx-date">Date</label>
            <input id="tx-date" name="date" type="date" value="${toISODate(new Date())}" required>
          </div>
        </div>

        <div class="field">
          <label for="tx-note">Note <span class="optional">(optional)</span></label>
          <input id="tx-note" name="note" type="text" maxlength="80" autocomplete="off">
        </div>

        <button class="button button-primary" type="submit">Add transaction</button>
        <p class="form-status" id="form-status" role="status" aria-live="polite"></p>
      </form>

      <section class="card transactions-panel" aria-labelledby="history-title" style="--i: 1">
        <div class="panel-header">
          <h2 id="history-title">History</h2>
          <button class="button button-secondary" type="button" id="export-csv">Export CSV</button>
        </div>

        <details class="filters" ${isWide ? 'open' : ''}>
          <summary>Filters</summary>
          <div class="filters-grid">
            <div class="field">
              <label for="filter-type">Type</label>
              <select id="filter-type">
                <option value="all">All</option>
                <option value="income">Income</option>
                <option value="expense">Expenses</option>
              </select>
            </div>
            <div class="field">
              <label for="filter-currency">Currency</label>
              <select id="filter-currency">
                <option value="all">All</option>
                <option value="CRC">Colones</option>
                <option value="USD">Dollars</option>
              </select>
            </div>
            <div class="field">
              <label for="filter-month">Month</label>
              <input id="filter-month" type="month">
            </div>
            <button class="button button-text" type="button" id="clear-filters">Clear filters</button>
          </div>
        </details>

        <p class="list-summary" id="list-summary"></p>
        <ul class="transaction-list" id="transaction-list"></ul>
      </section>
    </div>

    <button class="fab" type="button" id="fab-add">+ Add</button>
  `;

  const form = container.querySelector('#transaction-form');
  const status = container.querySelector('#form-status');
  const typeFilter = container.querySelector('#filter-type');
  const currencyFilter = container.querySelector('#filter-currency');
  const monthFilter = container.querySelector('#filter-month');

  // Restore the filters saved in this session
  typeFilter.value = filters.type;
  currencyFilter.value = filters.currency;
  monthFilter.value = filters.month;

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const data = new FormData(form);
    const amount = Number(data.get('amount'));
    const date = data.get('date');

    if (!Number.isFinite(amount) || amount <= 0) {
      announce(status, 'Enter an amount greater than zero.', 'error');
      form.querySelector('#tx-amount').focus();
      return;
    }
    if (!date) {
      announce(status, 'Choose a date.', 'error');
      form.querySelector('#tx-date').focus();
      return;
    }

    addTransaction({
      id: createId(),
      type: data.get('type'),
      amount,
      currency: data.get('currency'),
      category: data.get('category'),
      date,
      note: data.get('note').trim(),
      rate: currentRate,
      createdAt: Date.now(),
    });

    // Keep the currency, date and type, clear the rest
    form.querySelector('#tx-amount').value = '';
    form.querySelector('#tx-note').value = '';
    announce(status, 'Transaction added. Your daily budget is updated.');
    renderList(container, currentRate);
  });

  container.querySelector('#transaction-list').addEventListener('click', (event) => {
    const button = event.target.closest('[data-delete]');
    if (!button) {
      return;
    }
    deleteTransaction(button.dataset.delete);
    renderList(container, currentRate);
    announce(status, 'Transaction deleted.');
    container.querySelector('#history-title').focus();
  });

  [typeFilter, currencyFilter, monthFilter].forEach((control) => {
    control.addEventListener('change', () => {
      filters.type = typeFilter.value;
      filters.currency = currencyFilter.value;
      filters.month = monthFilter.value;
      renderList(container, currentRate);
    });
  });

  container.querySelector('#clear-filters').addEventListener('click', () => {
    filters.type = 'all';
    filters.currency = 'all';
    filters.month = '';
    typeFilter.value = 'all';
    currencyFilter.value = 'all';
    monthFilter.value = '';
    renderList(container, currentRate);
  });

  container.querySelector('#export-csv').addEventListener('click', () => {
    const all = getTransactions().sort((a, b) => a.date.localeCompare(b.date));
    if (all.length === 0) {
      announce(status, 'There are no transactions to export yet.', 'error');
      return;
    }
    downloadCSV(`quincena-transactions-${toISODate(new Date())}.csv`, transactionsToCSV(all));
  });

  // Mobile shortcut: jump to the form
  container.querySelector('#fab-add').addEventListener('click', () => {
    form.scrollIntoView({ behavior: 'smooth', block: 'start' });
    form.querySelector('#tx-amount').focus({ preventScroll: true });
  });

  // History heading receives focus after a delete
  container.querySelector('#history-title').setAttribute('tabindex', '-1');

  renderList(container, currentRate);
}
