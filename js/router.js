/**
 * Hash router: #dashboard, #transactions, #converter, #calendar, #settings.
 * Each view module exports render(container, context).
 * A new <section> is created on every change, so its CSS entrance animation plays again.
 */

import * as dashboard from './views/dashboard.js';

/** Temporary view for sections that are planned for later weeks. */
function comingSoon(routeName, title, week) {
  return {
    render(container) {
      container.innerHTML = `
        <header class="view-header">
          <h1 id="${routeName}-title" tabindex="-1">${title}</h1>
          <p class="view-subtitle">This view is planned for week ${week}.</p>
        </header>
        <div class="card" style="--i: 0">
          <p class="card-meta">Coming soon. Go back to the <a href="#dashboard">dashboard</a>.</p>
        </div>
      `;
    },
  };
}

const ROUTES = {
  dashboard: { view: dashboard, title: 'Dashboard' },
  transactions: { view: comingSoon('transactions', 'Transactions', 6), title: 'Transactions' },
  converter: { view: comingSoon('converter', 'Converter', 6), title: 'Converter' },
  calendar: { view: comingSoon('calendar', 'Calendar', 7), title: 'Calendar' },
  settings: { view: comingSoon('settings', 'Settings', 6), title: 'Settings' },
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
