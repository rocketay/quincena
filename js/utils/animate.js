import { prefersReducedMotion } from './dom.js';

/**
 * Counts a number up or down inside an element with requestAnimationFrame.
 * "format" turns the raw number into the text shown on screen.
 */
export function animateNumber(element, from, to, format, duration = 700) {
  if (!element) {
    return;
  }

  if (prefersReducedMotion() || from === to) {
    element.textContent = format(to);
    return;
  }

  const start = performance.now();

  function step(now) {
    const progress = Math.min((now - start) / duration, 1);
    // Ease-out cubic: fast at first, gentle at the end
    const eased = 1 - (1 - progress) ** 3;
    element.textContent = format(from + (to - from) * eased);

    if (progress < 1) {
      requestAnimationFrame(step);
    }
  }

  requestAnimationFrame(step);
}
