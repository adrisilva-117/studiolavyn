// Entry point: wires up each feature module. Every page loads this; modules skip pages they don't apply to.
import { initTheme } from './modules/theme.js';
import { initNav } from './modules/nav.js';
import { initReveal } from './modules/reveal.js';
import { initTilt } from './modules/tilt.js';
import { initDetail } from './modules/detail.js';
import { initDisclosures } from './modules/disclosure.js';
import { initQuiz } from './modules/quiz.js';
import { initInquiry } from './modules/inquiry.js';
import { initAnalytics } from './modules/analytics.js';

document.documentElement.classList.add('js');

initAnalytics();
initTheme();
initNav();
initReveal();
initTilt();
initDetail();
initDisclosures();
initQuiz();
initInquiry();

document.querySelectorAll('[data-year]').forEach((el) => {
  el.textContent = new Date().getFullYear();
});
