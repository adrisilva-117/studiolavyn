// Header navigation: mobile menu, Services dropdown, active-section highlight,
// current-page marker, header border on scroll, back-to-top button and the mobile CTA bar.
export function initNav() {
  const toggle = document.querySelector('.nav-toggle');
  const nav = document.getElementById('site-nav');
  const header = document.querySelector('.site-header');
  const menuItem = document.querySelector('.has-menu');
  const menuBtn = menuItem?.querySelector('.nav-menu-btn');

  // ---- Mobile menu ----
  const setOpen = (open) => {
    if (!toggle || !nav) return;
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    nav.classList.toggle('is-open', open);
    document.documentElement.classList.toggle('menu-open', open);
  };
  toggle?.addEventListener('click', () => setOpen(toggle.getAttribute('aria-expanded') !== 'true'));

  // ---- Services dropdown (click / Enter / Space; never hover-only) ----
  const setMenu = (open) => {
    if (!menuItem) return;
    menuBtn.setAttribute('aria-expanded', String(open));
    menuItem.classList.toggle('is-open', open);
  };
  // On desktop, also open on hover for mouse users (keyboard and touch use the button).
  // A click right after hovering keeps it open instead of toggling it shut.
  const desktop = window.matchMedia('(min-width: 1024px) and (hover: hover)');
  let hoverOpened = false;
  menuBtn?.addEventListener('click', (e) => {
    if (hoverOpened && e.detail > 0) { hoverOpened = false; setMenu(true); return; }
    hoverOpened = false;
    setMenu(menuBtn.getAttribute('aria-expanded') !== 'true');
  });
  menuItem?.addEventListener('mouseenter', () => { if (desktop.matches && menuBtn.getAttribute('aria-expanded') !== 'true') { hoverOpened = true; setMenu(true); } });
  menuItem?.addEventListener('mouseleave', () => { if (desktop.matches) { hoverOpened = false; setMenu(false); } });
  // Close when focus or a click leaves the menu
  menuItem?.addEventListener('focusout', (e) => { if (!menuItem.contains(e.relatedTarget)) setMenu(false); });
  document.addEventListener('click', (e) => {
    if (menuItem && !menuItem.contains(e.target)) setMenu(false);
    // Mobile menu: a tap outside the menu and its button closes it
    if (nav?.classList.contains('is-open') && !nav.contains(e.target) && !toggle.contains(e.target)) setOpen(false);
  });
  // Mobile menu: tabbing out of it closes it, so focus never wanders behind it
  nav?.addEventListener('focusout', (e) => {
    if (nav.classList.contains('is-open') && e.relatedTarget && !nav.contains(e.relatedTarget) && e.relatedTarget !== toggle) setOpen(false);
  });

  // Choosing a link closes everything; Escape closes the dropdown first, then the menu
  nav?.addEventListener('click', (e) => {
    if (e.target.closest('a')) { setMenu(false); setOpen(false); }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (menuItem?.classList.contains('is-open')) { setMenu(false); menuBtn.focus(); return; }
    if (nav?.classList.contains('is-open')) { setOpen(false); toggle.focus(); }
  });
  // Leaving mobile width with the menu open shouldn't leave it stuck open
  window.matchMedia('(min-width: 1024px)').addEventListener('change', () => setOpen(false));

  // ---- Current page (service pages, inquiry, privacy) ----
  const path = location.pathname.replace(/index\.html$/, '');
  document.querySelectorAll('.site-nav a[href^="/"]').forEach((a) => {
    const url = new URL(a.href);
    if (!url.hash && url.pathname === path && path !== '/') a.setAttribute('aria-current', 'page');
  });
  if (path.startsWith('/services/')) menuBtn?.classList.add('is-active');

  // ---- Active section on the homepage ----
  if (path === '/' && 'IntersectionObserver' in window) {
    const MAP = { top: 'top', about: 'about', services: 'services', process: 'services', packages: 'packages', contact: 'contact' };
    const links = [...document.querySelectorAll('.site-nav [data-nav]')];
    const setActive = (key) => {
      links.forEach((l) => {
        const on = l.dataset.nav === key;
        l.classList.toggle('is-active', on);
        if (l.tagName === 'A') { if (on) l.setAttribute('aria-current', 'true'); else l.removeAttribute('aria-current'); }
      });
    };
    const sections = ['top', 'about', 'services', 'process', 'packages', 'founders', 'faq', 'contact']
      .map((id) => document.getElementById(id)).filter(Boolean);
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => { if (en.isIntersecting) setActive(MAP[en.target.id] || null); });
    }, { rootMargin: '-45% 0px -50% 0px' });
    sections.forEach((s) => io.observe(s));
  }

  // ---- Scroll-driven bits: header border, back to top, mobile CTA ----
  const toTop = document.querySelector('[data-to-top]');
  const mobileCta = document.querySelector('[data-mobile-cta]');
  if (mobileCta && path.startsWith('/start-a-project/')) mobileCta.remove();
  // The mobile CTA steps aside when the page's own CTAs or the footer are on screen
  let endVisible = false;
  const ends = [document.getElementById('contact'), document.querySelector('.site-footer'), document.querySelector('.svc-cta')].filter(Boolean);
  if (mobileCta && ends.length && 'IntersectionObserver' in window) {
    const visible = new Set();
    const eo = new IntersectionObserver((entries) => {
      entries.forEach((en) => (en.isIntersecting ? visible.add(en.target) : visible.delete(en.target)));
      endVisible = visible.size > 0;
      onScroll();
    });
    ends.forEach((el) => eo.observe(el));
  }
  function onScroll() {
    const y = window.scrollY;
    header?.classList.toggle('is-scrolled', y > 8);
    if (toTop) toTop.hidden = y < 900;
    if (mobileCta && mobileCta.isConnected) mobileCta.hidden = y < 520 || endVisible;
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // Back to top: on pages without the pan effect, scroll smoothly and move focus to the top
  toTop?.addEventListener('click', (e) => {
    if (document.querySelector('[data-shot-view]')) return; // homepage: detail.js pans to #top
    e.preventDefault();
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
    document.querySelector('.logo')?.focus({ preventScroll: true });
  });
}
