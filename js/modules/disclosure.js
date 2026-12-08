// Expand / collapse: process steps, FAQ answers and the package comparison.
// Markup: <button aria-expanded="false" aria-controls="panel-id" class="disclosure | disclosure-btn">
//         <div class="disclosure-panel" id="panel-id"><div>…</div></div>
// Panels stay open without JavaScript (the collapsed state only applies under html.js).
import { track } from './analytics.js';

export function initDisclosures() {
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('button.disclosure[aria-controls], button.disclosure-btn[aria-controls]');
    if (!btn) return;
    const panel = document.getElementById(btn.getAttribute('aria-controls'));
    if (!panel) return;
    const open = btn.getAttribute('aria-expanded') !== 'true';
    btn.setAttribute('aria-expanded', String(open));
    panel.classList.toggle('is-open', open);
    if (open && panel.id === 'compare') track('package_compare_open');
  });

  // A link to something inside a closed panel (e.g. /#faq-3) opens it first
  const openFor = (hash) => {
    if (!hash || hash.length < 2 || hash.startsWith('#/')) return;
    const target = document.getElementById(decodeURIComponent(hash.slice(1)));
    const panel = target?.closest('.disclosure-panel');
    if (!panel || panel.classList.contains('is-open')) return;
    const btn = document.querySelector(`[aria-controls="${panel.id}"]`);
    btn?.click();
  };
  openFor(location.hash);
  window.addEventListener('hashchange', () => openFor(location.hash));
}
