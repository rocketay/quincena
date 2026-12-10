/**
 * Settings: paydays, starting balances, main currency,
 * recurring bills, and fixes to the holiday list.
 */

import { getSettings, updateSettings } from '../storage.js';
import { getHolidays } from '../state.js';
import { formatMoney } from '../utils/currency.js';
import { formatLongDate, parseISODate } from '../utils/dates.js';
import { announce, createId, escapeHTML } from '../utils/dom.js';

function paydayOptions(selected, allowNone) {
  const options = [];
  if (allowNone) {
    options.push(`<option value="" ${selected === '' ? 'selected' : ''}>No second payday</option>`);
  }
  for (let day = 1; day <= 31; day += 1) {
    options.push(`<option value="${day}" ${String(day) === selected ? 'selected' : ''}>Day ${day}</option>`);
  }
  options.push(`<option value="last" ${selected === 'last' ? 'selected' : ''}>Last day</option>`);
  return options.join('');
}

function billsHTML(bills) {
  if (bills.length === 0) {
    return '<li class="empty">No recurring bills yet.</li>';
  }
  return bills.map((bill) => `
    <li class="settings-item">
      <span><strong>${escapeHTML(bill.name)}</strong> · day ${bill.day}</span>
      <span class="amount">${formatMoney(Number(bill.amount), bill.currency)}</span>
      <button type="button" class="button button-text" data-remove-bill="${escapeHTML(bill.id)}"
        aria-label="Remove ${escapeHTML(bill.name)}">Remove</button>
    </li>
  `).join('');
}

function holidaysHTML(year) {
  const holidays = getHolidays({ includeHidden: true }).filter((holiday) => holiday.date.startsWith(String(year)));
  if (holidays.length === 0) {
    return '<li class="empty">No holidays loaded for this year.</li>';
  }
  return holidays.map((holiday) => {
    const name = escapeHTML(holiday.localName);
    const badge = holiday.source === 'custom' ? '<span class="badge">Added by you</span>' : '';
    const action = holiday.hidden
      ? `<button type="button" class="button button-text" data-restore-holiday="${holiday.date}" aria-label="Restore ${name}">Restore</button>`
      : `<button type="button" class="button button-text" data-remove-holiday="${holiday.date}" aria-label="Remove ${name}">Remove</button>`;

    return `
      <li class="settings-item ${holiday.hidden ? 'is-hidden' : ''}">
        <span><strong>${formatLongDate(parseISODate(holiday.date))}</strong> · ${name} ${badge}</span>
        ${action}
      </li>
    `;
  }).join('');
}

export function render(container) {
  const settings = getSettings();
  const year = new Date().getFullYear();
  const [firstPayday = '15', secondPayday = ''] = settings.paydays;

  container.innerHTML = `
    <header class="view-header">
      <h1 id="settings-title" tabindex="-1">Settings</h1>
      <p class="view-subtitle">Your paydays, balances, bills and holidays.</p>
    </header>

    <div class="settings-layout">
      <form class="card form settings-form" id="settings-form" style="--i: 0">
        <h2>Paydays and balances</h2>
        <div class="form-row">
          <div class="field">
            <label for="payday-1">First payday</label>
            <select id="payday-1" name="payday1">${paydayOptions(firstPayday, false)}</select>
          </div>
          <div class="field">
            <label for="payday-2">Second payday</label>
            <select id="payday-2" name="payday2">${paydayOptions(secondPayday, true)}</select>
          </div>
        </div>
        <p class="hint">If a payday falls on a weekend or holiday, Quincena moves it to the business day before.</p>

        <div class="form-row">
          <div class="field">
            <label for="start-usd">Starting balance in dollars</label>
            <input id="start-usd" name="startUSD" type="number" step="0.01" inputmode="decimal" value="${Number(settings.startUSD) || 0}">
          </div>
          <div class="field">
            <label for="start-crc">Starting balance in colones</label>
            <input id="start-crc" name="startCRC" type="number" step="1" inputmode="numeric" value="${Number(settings.startCRC) || 0}">
          </div>
        </div>

        <div class="field">
          <label for="main-currency">Main currency</label>
          <select id="main-currency" name="mainCurrency">
            <option value="CRC" ${settings.mainCurrency === 'CRC' ? 'selected' : ''}>Colones (₡)</option>
            <option value="USD" ${settings.mainCurrency === 'USD' ? 'selected' : ''}>Dollars ($)</option>
          </select>
        </div>

        <button class="button button-primary" type="submit">Save settings</button>
        <p class="form-status" id="settings-status" role="status" aria-live="polite"></p>
      </form>

      <section class="card" aria-labelledby="bills-title" style="--i: 1">
        <h2 id="bills-title">Recurring bills</h2>
        <p class="hint">Bills due before your next payday are taken out of the daily budget.</p>
        <ul class="settings-list" id="bills-list">${billsHTML(settings.bills)}</ul>

        <form class="form inline-form" id="bill-form">
          <div class="form-row">
            <div class="field">
              <label for="bill-name">Name</label>
              <input id="bill-name" name="name" type="text" maxlength="40" required autocomplete="off">
            </div>
            <div class="field">
              <label for="bill-day">Day of month</label>
              <input id="bill-day" name="day" type="number" min="1" max="31" required>
            </div>
          </div>
          <div class="form-row">
            <div class="field">
              <label for="bill-amount">Amount</label>
              <input id="bill-amount" name="amount" type="number" min="0.01" step="0.01" inputmode="decimal" required>
            </div>
            <div class="field">
              <label for="bill-currency">Currency</label>
              <select id="bill-currency" name="currency">
                <option value="CRC">₡ Colones</option>
                <option value="USD">$ Dollars</option>
              </select>
            </div>
          </div>
          <button class="button button-secondary" type="submit">Add bill</button>
          <p class="form-status" id="bill-status" role="status" aria-live="polite"></p>
        </form>
      </section>

      <section class="card settings-holidays" aria-labelledby="holidays-title" style="--i: 2">
        <h2 id="holidays-title">Holidays ${year}</h2>
        <p class="hint">Costa Rica sometimes moves holidays by law. Remove a day that isn't a holiday, or add one that's missing.</p>
        <ul class="settings-list" id="holidays-list">${holidaysHTML(year)}</ul>

        <form class="form inline-form" id="holiday-form">
          <div class="form-row">
            <div class="field">
              <label for="holiday-date">Date</label>
              <input id="holiday-date" name="date" type="date" required>
            </div>
            <div class="field">
              <label for="holiday-name">Name</label>
              <input id="holiday-name" name="name" type="text" maxlength="40" required autocomplete="off">
            </div>
          </div>
          <button class="button button-secondary" type="submit">Add holiday</button>
          <p class="form-status" id="holiday-status" role="status" aria-live="polite"></p>
        </form>
      </section>
    </div>
  `;

  const settingsForm = container.querySelector('#settings-form');
  const billForm = container.querySelector('#bill-form');
  const holidayForm = container.querySelector('#holiday-form');
  const billsList = container.querySelector('#bills-list');
  const holidaysList = container.querySelector('#holidays-list');

  settingsForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const data = new FormData(settingsForm);
    const startUSD = Number(data.get('startUSD'));
    const startCRC = Number(data.get('startCRC'));

    if (!Number.isFinite(startUSD) || !Number.isFinite(startCRC)) {
      announce(container.querySelector('#settings-status'), 'Balances must be numbers.', 'error');
      return;
    }

    updateSettings({
      paydays: [data.get('payday1'), data.get('payday2')].filter(Boolean),
      startUSD,
      startCRC,
      mainCurrency: data.get('mainCurrency'),
    });
    announce(container.querySelector('#settings-status'), 'Settings saved.');
  });

  billForm.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!billForm.checkValidity()) {
      billForm.reportValidity();
      return;
    }
    const data = new FormData(billForm);
    const bills = [...getSettings().bills, {
      id: createId(),
      name: data.get('name').trim(),
      day: Number(data.get('day')),
      amount: Number(data.get('amount')),
      currency: data.get('currency'),
    }];
    updateSettings({ bills });
    billsList.innerHTML = billsHTML(bills);
    billForm.reset();
    announce(container.querySelector('#bill-status'), 'Bill added.');
  });

  billsList.addEventListener('click', (event) => {
    const button = event.target.closest('[data-remove-bill]');
    if (!button) {
      return;
    }
    const bills = getSettings().bills.filter((bill) => bill.id !== button.dataset.removeBill);
    updateSettings({ bills });
    billsList.innerHTML = billsHTML(bills);
    announce(container.querySelector('#bill-status'), 'Bill removed.');
  });

  holidayForm.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!holidayForm.checkValidity()) {
      holidayForm.reportValidity();
      return;
    }
    const data = new FormData(holidayForm);
    const date = data.get('date');
    const current = getSettings();
    updateSettings({
      customHolidays: [
        ...current.customHolidays.filter((holiday) => holiday.date !== date),
        { date, name: data.get('name').trim() },
      ],
      hiddenHolidays: current.hiddenHolidays.filter((hidden) => hidden !== date),
    });
    holidaysList.innerHTML = holidaysHTML(year);
    holidayForm.reset();
    announce(container.querySelector('#holiday-status'), 'Holiday added. Paydays are recalculated.');
  });

  holidaysList.addEventListener('click', (event) => {
    const removeButton = event.target.closest('[data-remove-holiday]');
    const restoreButton = event.target.closest('[data-restore-holiday]');
    const current = getSettings();

    if (removeButton) {
      const date = removeButton.dataset.removeHoliday;
      const isCustom = current.customHolidays.some((holiday) => holiday.date === date);
      updateSettings(isCustom
        ? { customHolidays: current.customHolidays.filter((holiday) => holiday.date !== date) }
        : { hiddenHolidays: [...current.hiddenHolidays, date] });
      announce(container.querySelector('#holiday-status'), 'Holiday removed.');
    } else if (restoreButton) {
      const date = restoreButton.dataset.restoreHoliday;
      updateSettings({ hiddenHolidays: current.hiddenHolidays.filter((hidden) => hidden !== date) });
      announce(container.querySelector('#holiday-status'), 'Holiday restored.');
    } else {
      return;
    }

    holidaysList.innerHTML = holidaysHTML(year);
  });
}
