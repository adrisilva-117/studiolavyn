// Conversion tracking, ready for an analytics account (none is connected yet).
//
// Events sent: start_project_click, discovery_call_click, package_select, package_compare_open,
// service_page_view, quiz_complete, inquiry_start, inquiry_step, inquiry_submit_success.
// (Portfolio views and booking events will be added when those features exist.)
//
// To connect analytics later, add the provider's snippet to every page's <head>:
//  - Plausible or Fathom (cookie-free, no consent banner needed in most cases), or
//  - Google Analytics 4 (gtag.js). GA uses cookies, so add a consent banner first and only
//    load gtag after the visitor accepts.
// Nothing personal is ever sent: no names, emails, phone numbers or form answers. Only the
// event name and short labels such as which button or package was clicked.
const ALLOWED = ['where', 'package', 'service', 'step', 'result', 'page'];

export function track(event, props = {}) {
  const clean = {};
  for (const key of ALLOWED) {
    const v = props[key];
    if (v !== undefined && v !== null && v !== '') clean[key] = String(v).slice(0, 60);
  }
  try {
    if (typeof window.gtag === 'function') window.gtag('event', event, clean);
    if (typeof window.plausible === 'function') window.plausible(event, { props: clean });
    if (typeof window.fathom?.trackEvent === 'function') window.fathom.trackEvent(event);
  } catch (_) { /* analytics must never break the site */ }
  if (window.LAVYN_DEBUG_ANALYTICS) console.info('[track]', event, clean);
}

export function initAnalytics() {
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-track]');
    if (!el) return;
    track(el.dataset.track, { where: el.dataset.trackWhere, package: el.dataset.package, page: location.pathname });
  });
  const m = location.pathname.match(/^\/services\/([^/]+)\//);
  if (m) track('service_page_view', { service: m[1] });
}
