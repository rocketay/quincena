/**
 * Hash router: #dashboard, #transactions, #converter, #calendar, #settings.
 * Each view module exports render(container, context).
 * A new <section> is created on every change, so its CSS entrance animation plays again.
 */

import * as dashboard from './views/dashboard.js';
import * as transactions from './views/transactions.js';
import * as converter from './views/converter.js';
import * as calendar from './views/calendar.js';
import * as settings from './views/settings.js';

const ROUTES = {
  dashboard: { view: dashboard, title: 'Dashboard' },
  transactions: { view: transactions, title: 'Transactions' },
  converter: { view: converter, title: 'Converter' },
  calendar: { view: calendar, title: 'Calendar' },
  settings: { view: settings, title: 'Settings' },
};

const DEFAULT_ROUTE = 'dashboard';

let appContext = null;

function getRouteName() {
  return window.location.hash.replace('#', '');
}

function renderRoute(routeName, { moveFocus }) {
  const { view, title } = ROUTES[routeName];
  const main = document.querySelector('#main');

  const section = document.createElement('section');
  section.className = `view view-${routeName}`;
  section.setAttribute('aria-labelledby', `${routeName}-title`);
  main.replaceChildren(section);

  view.render(section, appContext);

  document.title = `${title} | Quincena`;

  document.querySelectorAll('.nav-link').forEach((link) => {
    if (link.dataset.route === routeName) {
      link.setAttribute('aria-current', 'page');
    } else {
      link.removeAttribute('aria-current');
    }
  });

  if (moveFocus) {
    // Send keyboard and screen reader users to the new view's heading
    window.scrollTo(0, 0);
    section.querySelector('h1')?.focus();
  }
}

/** Re-renders the current view (used after data changes). */
export function refreshView() {
  const name = getRouteName();
  renderRoute(ROUTES[name] ? name : DEFAULT_ROUTE, { moveFocus: false });
}

export function startRouter(context) {
  appContext = context;

  window.addEventListener('hashchange', () => {
    const name = getRouteName();
    // Ignore hashes that are not views, like the skip link's #main
    if (ROUTES[name]) {
      renderRoute(name, { moveFocus: true });
    } else if (name === '') {
      renderRoute(DEFAULT_ROUTE, { moveFocus: true });
    }
  });

  refreshView();
}
