/**
 * Draws the exchange rate history as an SVG line chart, with no libraries.
 * History only has the days the app was opened, so:
 * - each point goes on its real date
 * - points on back-to-back days are joined with a solid line
 * - gaps of more than one day are joined with a dashed line
 */

import { addDays, daysBetween, formatShortDate, parseISODate, today } from '../utils/dates.js';
import { formatRate } from '../utils/currency.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const WIDTH = 320;
const HEIGHT = 140;
const PADDING = { top: 12, right: 10, bottom: 12, left: 10 };

function createSvgElement(tag, attributes) {
  const element = document.createElementNS(SVG_NS, tag);
  Object.entries(attributes).forEach(([name, value]) => element.setAttribute(name, value));
  return element;
}

/** Points from the last "days" days, sorted by date. */
function getPoints(history, days) {
  const cutoff = addDays(today(), -(days - 1));
  return Object.entries(history)
    .map(([iso, rate]) => ({ iso, date: parseISODate(iso), rate: Number(rate) }))
    .filter((point) => Number.isFinite(point.rate) && point.date >= cutoff)
    .sort((a, b) => a.date - b.date);
}

export function renderRateChart(container, history, { days = 30 } = {}) {
  container.replaceChildren();
  const points = getPoints(history, days);

  if (points.length < 2) {
    const message = document.createElement('p');
    message.className = 'chart-empty';
    message.textContent = points.length === 1
      ? `Today: ${formatRate(points[0].rate)}. Open Quincena on other days to build your history.`
      : 'Your rate history starts the first day the rate loads.';
    container.append(message);
    return;
  }

  const first = points[0];
  const last = points[points.length - 1];
  const rates = points.map((point) => point.rate);
  const min = Math.min(...rates);
  const max = Math.max(...rates);
  const range = max - min || 1;
  const span = daysBetween(first.date, last.date) || 1;
  const innerWidth = WIDTH - PADDING.left - PADDING.right;
  const innerHeight = HEIGHT - PADDING.top - PADDING.bottom;

  const x = (date) => PADDING.left + (daysBetween(first.date, date) / span) * innerWidth;
  const y = (rate) => PADDING.top + (1 - (rate - min) / range) * innerHeight;

  const svg = createSvgElement('svg', {
    viewBox: `0 0 ${WIDTH} ${HEIGHT}`,
    class: 'rate-chart',
    role: 'img',
    'aria-labelledby': 'rate-chart-title rate-chart-desc',
  });

  const title = createSvgElement('title', { id: 'rate-chart-title' });
  title.textContent = 'Exchange rate history';
  const desc = createSvgElement('desc', { id: 'rate-chart-desc' });
  desc.textContent = `The dollar went from ${formatRate(first.rate)} on ${formatShortDate(first.date)} `
    + `to ${formatRate(last.rate)} on ${formatShortDate(last.date)}. `
    + `Lowest ${formatRate(min)}, highest ${formatRate(max)}. Dashed lines mark days without data.`;
  svg.append(title, desc);

  // Horizontal guide lines for the high and low values
  [min, max].forEach((value) => {
    svg.append(createSvgElement('line', {
      x1: PADDING.left,
      x2: WIDTH - PADDING.right,
      y1: y(value),
      y2: y(value),
      class: 'chart-guide',
    }));
  });

  // One segment between each pair of points
  for (let index = 1; index < points.length; index += 1) {
    const previous = points[index - 1];
    const current = points[index];
    const hasGap = daysBetween(previous.date, current.date) > 1;

    svg.append(createSvgElement('line', {
      x1: x(previous.date),
      y1: y(previous.rate),
      x2: x(current.date),
      y2: y(current.rate),
      class: hasGap ? 'chart-line chart-line-gap' : 'chart-line',
    }));
  }

  points.forEach((point, index) => {
    const isLast = index === points.length - 1;
    svg.append(createSvgElement('circle', {
      cx: x(point.date),
      cy: y(point.rate),
      r: isLast ? 5 : 3,
      class: isLast ? 'chart-point chart-point-last' : 'chart-point',
    }));
  });

  // Text labels go in HTML, so they stay readable at any size
  const labels = document.createElement('div');
  labels.className = 'chart-labels';
  labels.innerHTML = `
    <span>Low <strong>${formatRate(min)}</strong></span>
    <span>High <strong>${formatRate(max)}</strong></span>
    <span>${formatShortDate(first.date)} – ${formatShortDate(last.date)}</span>
  `;

  container.append(svg, labels);
}
