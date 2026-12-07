/**
 * Small DOM helpers.
 */

const ESCAPE_MAP = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

/** Escapes user text before it goes inside an HTML template. */
export function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, (character) => ESCAPE_MAP[character]);
}

/** Creates a unique id, with a fallback for browsers without crypto.randomUUID. */
export function createId() {
  if (window.crypto?.randomUUID) {
    return window.crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/** Shows a short message in a live region and clears it after a few seconds. */
export function announce(element, message, type = 'success') {
  if (!element) {
    return;
  }
  element.textContent = message;
  element.dataset.type = type;
  clearTimeout(element.clearTimer);
  element.clearTimer = setTimeout(() => {
    element.textContent = '';
  }, 4000);
}

/** True when the user prefers less motion. */
export function prefersReducedMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}
