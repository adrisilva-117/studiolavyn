// Multi-step project inquiry form (/start-a-project/).
//
// Submissions are emailed to contact@studiolavyn.com by FormSubmit (formsubmit.co, free, works on
// GitHub Pages). FormSubmit also emails the visitor a confirmation (the _autoresponse text below).
// The success screen only appears after FormSubmit confirms it received the inquiry.
// On localhost, sending is simulated so test runs don't email anyone.
//
// Preselection from links: ?service=content|branding|social, ?package=essential|growth|premium|creator|
// a-la-carte|custom, ?intent=call (discovery call wording).
import { track } from './analytics.js';

const ENDPOINT = 'https://formsubmit.co/ajax/contact@studiolavyn.com';
const IS_LOCAL = ['localhost', '127.0.0.1', ''].includes(location.hostname);
const DRAFT_KEY = 'lavyn-inquiry-draft';

const PACKAGES = {
  essential: 'Essential', growth: 'Growth',
  premium: 'Premium', creator: 'Creator',
};
const SERVICES = { content: ['Content creation'], branding: ['Branding'], social: ['Social media management'] };
const SERVICE_NAMES = { content: 'Content Production', branding: 'Branding & Design', social: 'Social Media & Strategy' };

const LABELS = {
  request: 'Request', name: 'Full name', business: 'Business', email: 'Email', phone: 'Phone',
  website: 'Website / social', services: 'Services', package: 'Package', brand_stage: 'Brand identity',
  current_website: 'Current website', shoot_details: 'Shoot details', other_service: 'Other',
  description: 'Project', objectives: 'Objectives', launch_date: 'Launch date', challenges: 'Challenges',
  budget: 'Budget', source: 'Heard about us', references: 'References', additional_info: 'More info',
  privacy_consent: 'Privacy',
};

const MESSAGES = {
  name: 'Please enter your name.',
  email: 'Please enter a valid email address, like name@example.com.',
  phone: 'Please enter a valid phone number.',
  description: 'Please tell us a little about your project (at least 20 characters).',
  launch_date: 'Please choose a date in the future.',
  privacy_consent: 'Please agree to the Privacy Policy so we can reply to you.',
  services: 'Choose at least one service.',
  budget: 'Choose a budget range, or "Not sure yet".',
};

const store = {
  get() { try { return JSON.parse(sessionStorage.getItem(DRAFT_KEY) || 'null'); } catch (_) { return null; } },
  set(v) { try { sessionStorage.setItem(DRAFT_KEY, JSON.stringify(v)); } catch (_) {} },
  clear() { try { sessionStorage.removeItem(DRAFT_KEY); } catch (_) {} },
};

export function initInquiry() {
  const form = document.querySelector('[data-inquiry]');
  if (!form) return;
  const steps = [...form.querySelectorAll('[data-step]')];
  const prev = form.querySelector('[data-prev]');
  const next = form.querySelector('[data-next]');
  const submitBtn = form.querySelector('[data-submit]');
  const label = form.querySelector('[data-step-label]');
  const bar = form.querySelector('[data-step-bar]');
  const status = form.querySelector('[data-form-status]');
  const success = document.querySelector('[data-success]');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let current = 0;
  let started = false;
  let sending = false;
  // Today's date in the visitor's own time zone (toISOString would give the UTC date)
  const today = (() => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); })();
  const dateInput = form.querySelector('input[type="date"]');
  if (dateInput) dateInput.min = today;

  // ---------- Field validation ----------
  function setError(id, msg, control) {
    const el = document.getElementById(id);
    if (el) el.textContent = msg;
    if (control) {
      if (msg) { control.setAttribute('aria-invalid', 'true'); } else { control.removeAttribute('aria-invalid'); }
    }
  }

  function validateField(input) {
    const v = input.type === 'checkbox' ? input.checked : input.value.trim();
    let msg = '';
    if (input.required && !v) msg = MESSAGES[input.name] || 'This field is required.';
    else if (input.type === 'email' && v && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) msg = MESSAGES.email;
    else if (input.type === 'tel' && v && (!/^\+?[\d\s().-]+$/.test(v) || v.replace(/\D/g, '').length < 7)) msg = MESSAGES.phone;
    else if (input.minLength > 0 && v && v.length < input.minLength) msg = MESSAGES[input.name] || `Please enter at least ${input.minLength} characters.`;
    else if (input.type === 'date' && v && v < today) msg = MESSAGES.launch_date;
    const errId = `${input.id}-error`;
    if (document.getElementById(errId)) {
      setError(errId, msg, input);
      if (msg) input.setAttribute('aria-describedby', errId);
      else if (input.getAttribute('aria-describedby') === errId) input.removeAttribute('aria-describedby');
    }
    return !msg;
  }

  function validateGroup(group) {
    const name = group.dataset.requiredGroup;
    const ok = !!group.querySelector('input:checked');
    setError(`iq-${name}-error`, ok ? '' : MESSAGES[name], group);
    return ok;
  }

  function validateStep(n) {
    const step = steps[n];
    const fields = [...step.querySelectorAll('input[id], textarea[id]')].filter((f) => !f.closest('[hidden]') && document.getElementById(`${f.id}-error`));
    const results = fields.map((f) => ({ el: f, ok: validateField(f) }));
    step.querySelectorAll('[data-required-group]').forEach((g) => results.push({ el: g.querySelector('input'), ok: validateGroup(g) }));
    const bad = results.find((r) => !r.ok);
    if (bad) bad.el.focus();
    return !bad;
  }

  // Re-check as people fix things
  form.addEventListener('focusout', (e) => {
    const f = e.target;
    if (f.matches('input[id], textarea[id]') && f.value && document.getElementById(`${f.id}-error`)) validateField(f);
  });
  form.addEventListener('input', (e) => {
    const f = e.target;
    if (f.hasAttribute('aria-invalid')) validateField(f);
    const group = f.closest('[data-required-group]');
    if (group?.hasAttribute('aria-invalid')) validateGroup(group);
    if (!started && f.name && !f.name.startsWith('_')) { started = true; track('inquiry_start'); }
    saveDraft();
  });
  form.addEventListener('change', (e) => {
    if (e.target.name === 'services') updateConditionals();
    const group = e.target.closest('[data-required-group]');
    if (group?.hasAttribute('aria-invalid')) validateGroup(group);
    saveDraft();
  });

  // ---------- Conditional follow-up questions ----------
  function updateConditionals() {
    const picked = new Set([...form.querySelectorAll('input[name="services"]:checked')].map((i) => i.value));
    form.querySelectorAll('[data-show-if]').forEach((block) => {
      block.hidden = !block.dataset.showIf.split('|').some((v) => picked.has(v));
    });
  }

  // ---------- Steps ----------
  function show(n, focus = true) {
    if (sending) return;
    current = n;
    steps.forEach((s, k) => {
      s.hidden = k !== n;
      s.classList.toggle('is-entering', k === n && !reduce);
    });
    const last = n === steps.length - 1;
    label.textContent = `Step ${n + 1} of ${steps.length}: ${steps[n].dataset.step}`;
    bar.style.width = `${((n + 1) / steps.length) * 100}%`;
    prev.hidden = n === 0;
    next.hidden = last;
    submitBtn.hidden = !last;
    status.textContent = '';
    status.classList.remove('is-error');
    if (last) buildReview();
    if (focus) {
      const title = steps[n].querySelector('.step-title');
      title.tabIndex = -1;
      title.focus({ preventScroll: true });
      const top = form.getBoundingClientRect().top;
      if (top < 0 || top > window.innerHeight * 0.6) {
        window.scrollTo({ top: window.scrollY + top - 90, behavior: reduce ? 'auto' : 'smooth' });
      }
    }
    track('inquiry_step', { step: n + 1 });
  }

  next.addEventListener('click', () => { if (validateStep(current)) show(current + 1); });
  // Some browsers (older Safari) won't submit a form when its send button is hidden, so handle Enter ourselves
  form.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || e.isComposing || !e.target.matches('input:not([type="checkbox"]):not([type="radio"]), select')) return;
    e.preventDefault();
    form.requestSubmit ? form.requestSubmit() : form.dispatchEvent(new Event('submit', { cancelable: true }));
  });
  prev.addEventListener('click', () => show(current - 1));

  // ---------- Collect answers ----------
  function collect() {
    const out = {};
    for (const el of form.elements) {
      if (!el.name || el.name.startsWith('_') || el.closest('.conditional[hidden]')) continue;
      if ((el.type === 'checkbox' || el.type === 'radio') && !el.checked) continue;
      const v = (el.value || '').trim();
      if (!v) continue;
      out[el.name] = out[el.name] ? `${out[el.name]}, ${v}` : v;
    }
    return out;
  }

  function buildReview() {
    const box = form.querySelector('[data-review]');
    const data = collect();
    const blocks = steps.slice(0, -1).map((step, k) => {
      const names = new Set([...step.querySelectorAll('[name]')].map((el) => el.name));
      if (k === 0) names.add('request');
      const rows = [...names].filter((n) => data[n] && LABELS[n]);
      const wrap = document.createElement('div');
      wrap.className = 'review-block';
      const head = document.createElement('div');
      head.className = 'review-head';
      const h = document.createElement('h3');
      h.textContent = step.dataset.step;
      const edit = document.createElement('button');
      edit.type = 'button';
      edit.className = 'text-link';
      edit.textContent = 'Edit';
      edit.setAttribute('aria-label', `Edit ${step.dataset.step}`);
      edit.addEventListener('click', () => show(k));
      head.append(h, edit);
      const dl = document.createElement('dl');
      if (!rows.length) {
        const dd = document.createElement('dd');
        dd.textContent = 'Nothing added.';
        dl.append(dd);
      }
      rows.forEach((n) => {
        const dt = document.createElement('dt');
        dt.textContent = LABELS[n];
        const dd = document.createElement('dd');
        dd.textContent = n === 'launch_date' ? new Date(`${data[n]}T12:00`).toLocaleDateString(undefined, { dateStyle: 'long' }) : data[n];
        dl.append(dt, dd);
      });
      wrap.append(head, dl);
      return wrap;
    });
    box.replaceChildren(...blocks);
  }

  // ---------- Draft (kept in this tab only) ----------
  function saveDraft() {
    const draft = {};
    for (const el of form.elements) {
      if (!el.name || el.name.startsWith('_') || el.name === 'request') continue;
      if (el.type === 'checkbox' || el.type === 'radio') {
        if (el.checked) (draft[el.name] ||= []).push(el.value);
      } else if (el.value) draft[el.name] = el.value;
    }
    store.set(draft);
  }
  function restoreDraft() {
    const d = store.get();
    if (!d) return;
    for (const el of form.elements) {
      if (!el.name || !(el.name in d)) continue;
      if (el.type === 'checkbox' || el.type === 'radio') el.checked = d[el.name].includes(el.value);
      else el.value = d[el.name];
    }
  }

  // ---------- Preselection from the link that brought people here ----------
  function applyParams() {
    const p = new URLSearchParams(location.search);
    const notes = [];
    const tick = (value) => {
      const box = form.querySelector(`input[name="services"][value="${CSS.escape(value)}"]`);
      if (box) box.checked = true;
    };
    const service = p.get('service');
    if (SERVICES[service]) { SERVICES[service].forEach(tick); notes.push(SERVICE_NAMES[service]); }
    const pkg = p.get('package');
    if (PACKAGES[pkg]) {
      tick('Monthly package');
      form.elements.package.value = PACKAGES[pkg];
      notes.push(`the ${PACKAGES[pkg]} package`);
    } else if (pkg === 'a-la-carte') {
      notes.push('À la carte services');
    } else if (pkg === 'custom') {
      notes.push('a custom quote');
    }
    const requests = [];
    if (pkg === 'a-la-carte') requests.push('À la carte services');
    if (pkg === 'custom') requests.push('Custom quote');
    if (p.get('intent') === 'call') {
      requests.push('Discovery call');
      document.querySelector('[data-intent-title]').innerHTML = 'Book a discovery <span class="serif">call.</span>';
      document.querySelector('[data-intent-eyebrow]').textContent = 'Discovery call';
      document.querySelector('[data-intent-lead]').textContent = 'Every discovery call starts with a few questions, so we can come prepared and make the most of your time. Fill this in (about 3 minutes) and we\'ll reach out by email to schedule your call.';
      document.title = 'Book a Discovery Call | Studio Lavyn';
    }
    if (p.get('from') === 'quiz') requests.push('Came from the website quiz');
    form.elements.request.value = requests.join(', ');
    const banner = document.querySelector('[data-selected]');
    if (notes.length && banner) {
      banner.textContent = `You're asking about ${notes.join(' and ')}. You can change this in step 2.`;
      banner.hidden = false;
    }
  }

  // ---------- Submit ----------
  async function send(data) {
    if (IS_LOCAL) {
      console.info('Inquiry (local preview, not sent):', data);
      await new Promise((r) => setTimeout(r, 600));
      return;
    }
    // Give up after 20 seconds instead of leaving the button on "Sending…" forever
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 20000);
    const res = await fetch(ENDPOINT, {
      signal: ctrl.signal,
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(data),
    });
    const reply = await res.json().catch(() => ({}));
    clearTimeout(timer);
    // FormSubmit answers {"success": "true"} once the email is on its way
    if (!res.ok || String(reply.success) !== 'true') throw new Error(`Inquiry failed: ${res.status} ${reply.message || ''}`);
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (sending) return;
    // Enter pressed on an earlier step: treat it as "Next"
    if (current < steps.length - 1) { if (validateStep(current)) show(current + 1); return; }
    // Final check of every step, in case something was changed via "Edit"
    for (let k = 0; k < steps.length - 1; k++) {
      if (!validateStep(k)) { show(k, false); validateStep(k); return; }
    }

    const data = collect();
    const first = data.name.split(' ')[0];
    const honey = form.elements._honey.value;
    const payload = {
      ...data,
      _subject: `New project inquiry: ${data.business || data.name}`,
      _template: 'table',
      _honey: honey,
      _autoresponse: `Hi ${first}, thank you for reaching out to Studio Lavyn! We've received your project details and will review them shortly. We'll get back to you by email to schedule your discovery call. Talk soon, Carla & Adriano, Studio Lavyn (studiolavyn.com)`,
    };

    sending = true;
    submitBtn.disabled = true;
    prev.disabled = true;
    submitBtn.textContent = 'Sending…';
    status.classList.remove('is-error');
    status.textContent = 'Sending your inquiry…';

    try {
      if (!honey) await send(payload); // bots that fill the hidden field get a fake success
      store.clear();
      form.hidden = true;
      success.querySelector('[data-success-name]').textContent = `, ${first}`;
      success.querySelector('[data-success-email]').textContent = data.email;
      success.hidden = false;
      success.focus();
      success.scrollIntoView({ block: 'start', behavior: reduce ? 'auto' : 'smooth' });
      const pkgKey = Object.keys(PACKAGES).find((k) => PACKAGES[k] === data.package);
      track('inquiry_submit_success', { package: pkgKey || (data.request ? 'request' : 'none') });
    } catch (err) {
      status.classList.add('is-error');
      status.innerHTML = 'Sorry, your inquiry couldn\'t be sent. Please try again in a moment, or email us at <a href="mailto:contact@studiolavyn.com">contact@studiolavyn.com</a>. Your answers are still here.';
      status.focus();
    } finally {
      sending = false;
      submitBtn.disabled = false;
      prev.disabled = false;
      submitBtn.textContent = 'Send inquiry';
    }
  });

  // ---------- Start ----------
  restoreDraft();
  applyParams();
  updateConditionals();
  show(0, false);
}
