/**
 * Turns transactions into a CSV file and downloads it.
 */

const COLUMNS = ['date', 'type', 'amount', 'currency', 'category', 'note', 'rate'];

/** Wraps a value in quotes when it contains commas, quotes, or line breaks. */
function escapeCell(value) {
  const text = value === null || value === undefined ? '' : String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function transactionsToCSV(transactions) {
  const header = COLUMNS.join(',');
  const rows = transactions.map((transaction) =>
    COLUMNS.map((column) => escapeCell(transaction[column])).join(','),
  );
  return [header, ...rows].join('\n');
}

export function downloadCSV(filename, csvText) {
  // The BOM helps Excel read accents and the ₡ symbol correctly
  const blob = new Blob(['﻿', csvText], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
