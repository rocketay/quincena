/**
 * Money helpers: conversion between USD and CRC and display formatting.
 */

const crcFormatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'CRC',
  currencyDisplay: 'narrowSymbol',
  maximumFractionDigits: 0,
});

const usdFormatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
});

const rateFormatter = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** Formats an amount with the right symbol and separators: ₡18,500 or $1,234.56 */
export function formatMoney(amount, currency) {
  const value = Number.isFinite(amount) ? amount : 0;
  return currency === 'USD' ? usdFormatter.format(value) : crcFormatter.format(value);
}

/** Formats an exchange rate: ₡503.12 */
export function formatRate(rate) {
  return `₡${rateFormatter.format(rate)}`;
}

/** Converts any amount to colones. */
export function toCRC(amount, currency, rate) {
  return currency === 'USD' ? amount * rate : amount;
}

/** Converts an amount between USD and CRC in either direction. */
export function convert(amount, fromCurrency, toCurrency, rate) {
  if (fromCurrency === toCurrency) {
    return amount;
  }
  return fromCurrency === 'USD' ? amount * rate : amount / rate;
}

/** Turns a colones amount into the user's main currency for display. */
export function formatInMainCurrency(amountCRC, mainCurrency, rate) {
  return mainCurrency === 'USD'
    ? formatMoney(amountCRC / rate, 'USD')
    : formatMoney(amountCRC, 'CRC');
}
