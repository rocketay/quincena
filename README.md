# Quincena

A vanilla JavaScript web app that turns dollars and colones into one number: how much you can spend per day until your next payday in Costa Rica.

WDD 330 Final Project · Tay Murillo

## Features

- Total balance in colones (USD + CRC) using today's exchange rate, with a counting animation
- Daily budget until payday, after bills due before payday
- Paydays moved to the previous business day when they land on a weekend or Costa Rican holiday
- Holiday alert for the next 7 days
- Transactions in USD or CRC that keep the rate of the day they were added, with filters, delete, and CSV export
- Two-way USD/CRC converter
- Exchange rate history chart drawn with SVG (no libraries); gaps shown as dashed lines
- Rate and holiday caching in localStorage, with a fallback to the last saved rate
- Month calendar with paydays, holidays, and recurring bills
- Settings for paydays, balances, main currency, bills, and holiday fixes

## APIs

- [ExchangeRate-API](https://www.exchangerate-api.com) open access endpoint: `https://open.er-api.com/v6/latest/USD`
- [Nager.Date](https://date.nager.at): `https://date.nager.at/api/v3/PublicHolidays/{year}/CR`

## Run locally

ES modules need a server. Use the VS Code Live Server extension, or:

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000.

## Lint

```bash
npm install
npm run lint
```

## Structure

```
index.html
css/styles.css
images/icon.svg
js/main.js                  entry point
js/router.js                hash router
js/storage.js               all localStorage reads and writes
js/state.js                 balances, holidays, paydays, budget
js/api/exchange-rate.js     ExchangeRate-API with cache and fallback
js/api/holidays.js          Nager.Date holidays with cache
js/views/*.js               dashboard, transactions, converter, calendar, settings
js/components/rate-chart.js SVG chart
js/utils/*.js               dates, currency, csv, dom, http, animate
```
