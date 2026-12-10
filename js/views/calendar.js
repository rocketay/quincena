/**
 * Calendar (stretch goal): a month grid that marks adjusted paydays,
 * Costa Rican holidays, and recurring bills.
 */

import { getHolidayCache, getSettings } from '../storage.js';
import { getBillDueDate, getHolidays, getHolidaySet } from '../state.js';
import { loadHolidays } from '../api/holidays.js';
import { formatMoney } from '../utils/currency.js';
import {
  daysInMonth,
  formatMonth,
  getPaydaysForMonth,
  isSameDay,
  toISODate,
  today,
} from '../utils/dates.js';
import { escapeHTML } from '../utils/dom.js';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

// Month being viewed and the selected day, kept between renders
const viewState = {
  year: null,
  month: null,
  selected: null,
};

const dayFormatter = new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric' });

/** Builds a map of "YYYY-MM-DD" → list of events for the month. */
function getEventsForMonth(year, month) {
  const settings = getSettings();
  const holidaySet = getHolidaySet();
  const events = new Map();
  const add = (date, event) => {
    const key = toISODate(date);
    events.set(key, [...(events.get(key) ?? []), event]);
  };

  // Paydays can move back into this month from the next one, so check both
  [0, 1].forEach((offset) => {
    const start = new Date(year, month + offset, 1);
    getPaydaysForMonth(start.getFullYear(), start.getMonth(), settings.paydays, holidaySet)
      .filter((payday) => payday.date.getMonth() === month && payday.date.getFullYear() === year)
      .forEach((payday) => {
        const label = payday.reason ? `Payday (moved, ${payday.reason})` : 'Payday';
        add(payday.date, { type: 'payday', label });
      });
  });

  getHolidays()
    .filter((holiday) => holiday.date.startsWith(`${year}-${String(month + 1).padStart(2, '0')}`))
    .forEach((holiday) => {
      const [y, m, d] = holiday.date.split('-').map(Number);
      add(new Date(y, m - 1, d), { type: 'holiday', label: holiday.localName });
    });

  settings.bills.forEach((bill) => {
    add(getBillDueDate(bill, year, month), {
      type: 'bill',
      label: `${bill.name} · ${formatMoney(Number(bill.amount), bill.currency)}`,
    });
  });

  return events;
}

function detailsHTML(selectedDate, events) {
  if (!selectedDate) {
    return '<p class="card-meta">Choose a day to see what\'s on it.</p>';
  }
  const list = events.get(toISODate(selectedDate)) ?? [];
  const items = list.length
    ? list.map((event) => `<li class="event event-${event.type}">${escapeHTML(event.label)}</li>`).join('')
    : '<li class="event">Nothing scheduled.</li>';

  return `
    <h3>${dayFormatter.format(selectedDate)}</h3>
    <ul class="event-list">${items}</ul>
  `;
}

export function render(container) {
  const now = today();
  if (viewState.year === null) {
    viewState.year = now.getFullYear();
    viewState.month = now.getMonth();
    viewState.selected = now;
  }

  const { year, month } = viewState;
  const events = getEventsForMonth(year, month);
  const firstWeekday = new Date(year, month, 1).getDay();
  const totalDays = daysInMonth(year, month);

  const blanks = Array.from({ length: firstWeekday }, () => '<li class="day day-blank" aria-hidden="true"></li>');
  const days = Array.from({ length: totalDays }, (_, index) => {
    const date = new Date(year, month, index + 1);
    const dayEvents = events.get(toISODate(date)) ?? [];
    const types = [...new Set(dayEvents.map((event) => event.type))];
    const isToday = isSameDay(date, now);
    const isSelected = viewState.selected && isSameDay(date, viewState.selected);
    const description = dayEvents.length ? `, ${dayEvents.map((event) => event.label).join(', ')}` : '';

    return `
      <li class="day">
        <button type="button" class="day-button ${isToday ? 'is-today' : ''} ${isSelected ? 'is-selected' : ''}"
          data-day="${index + 1}" aria-pressed="${isSelected ? 'true' : 'false'}"
          aria-label="${escapeHTML(dayFormatter.format(date) + description)}">
          <span class="day-number">${index + 1}</span>
          <span class="day-dots" aria-hidden="true">
            ${types.map((type) => `<span class="dot dot-${type}"></span>`).join('')}
          </span>
          <span class="day-labels" aria-hidden="true">
            ${dayEvents.slice(0, 2).map((event) => `<span class="day-label label-${event.type}">${escapeHTML(event.label)}</span>`).join('')}
          </span>
        </button>
      </li>
    `;
  });

  container.innerHTML = `
    <header class="view-header">
      <h1 id="calendar-title" tabindex="-1">Calendar</h1>
      <p class="view-subtitle">Paydays, holidays and bills in one month view.</p>
    </header>

    <div class="calendar-layout">
      <section class="card calendar-card" aria-labelledby="month-title" style="--i: 0">
        <div class="calendar-header">
          <button type="button" class="icon-button" id="prev-month" aria-label="Previous month">
            <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="m15 18-6-6 6-6"/></svg>
          </button>
          <h2 id="month-title">${formatMonth(new Date(year, month, 1))}</h2>
          <button type="button" class="icon-button" id="next-month" aria-label="Next month">
            <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="m9 18 6-6-6-6"/></svg>
          </button>
        </div>

        <ul class="legend">
          <li><span class="dot dot-payday" aria-hidden="true"></span> Payday</li>
          <li><span class="dot dot-holiday" aria-hidden="true"></span> Holiday</li>
          <li><span class="dot dot-bill" aria-hidden="true"></span> Bill</li>
        </ul>

        <ol class="weekdays" aria-hidden="true">
          ${WEEKDAYS.map((day) => `<li>${day}</li>`).join('')}
        </ol>
        <ol class="month-grid">
          ${blanks.join('')}${days.join('')}
        </ol>
      </section>

      <section class="card day-details" aria-live="polite" style="--i: 1">
        ${detailsHTML(viewState.selected, events)}
      </section>
    </div>
  `;

  const changeMonth = (step) => {
    const next = new Date(viewState.year, viewState.month + step, 1);
    viewState.year = next.getFullYear();
    viewState.month = next.getMonth();
    viewState.selected = null;
    render(container);
    container.querySelector(step < 0 ? '#prev-month' : '#next-month').focus();

    // Holidays for a new year are loaded the first time that year is shown
    if (!getHolidayCache()[viewState.year]) {
      loadHolidays(viewState.year).then((holidays) => {
        if (holidays.length > 0 && container.isConnected) {
          render(container);
        }
      });
    }
  };

  container.querySelector('#prev-month').addEventListener('click', () => changeMonth(-1));
  container.querySelector('#next-month').addEventListener('click', () => changeMonth(1));

  container.querySelector('.month-grid').addEventListener('click', (event) => {
    const button = event.target.closest('[data-day]');
    if (!button) {
      return;
    }
    viewState.selected = new Date(year, month, Number(button.dataset.day));

    container.querySelectorAll('.day-button').forEach((dayButton) => {
      const selected = dayButton === button;
      dayButton.classList.toggle('is-selected', selected);
      dayButton.setAttribute('aria-pressed', String(selected));
    });
    container.querySelector('.day-details').innerHTML = detailsHTML(viewState.selected, events);
  });
}
