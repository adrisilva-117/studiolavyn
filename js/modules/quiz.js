// "Find the right service for your brand": an optional 5-question quiz in a <dialog>.
// Answers stay in the browser. The result suggests one monthly package and links to the discovery-call form with it preselected.
import { track } from './analytics.js';

// Everything shown here comes from the published packages. The result is always one monthly package;
// à la carte services are add-ons for packages, and branding projects are quoted separately.
const FORM = ['', 'start-a-project', ''].join('/');
const PACKAGES = {
  essential: {
    name: 'Essential', monthly: 450, core: 'we plan, write and post your content every month',
    why: 'Essential gives you a consistent, professional social presence: we plan, write and post for you, without paying for shoots you may not need.',
    list: ['8 feed posts and 8 Story frames per month', 'Monthly content planning', 'Caption writing, scheduling and publishing', 'Basic monthly performance report'],
  },
  growth: {
    name: 'Growth', monthly: 800, core: 'you get a monthly shoot, edited Reels and custom graphics, plus full social media management',
    why: 'Growth combines professional content with full social media management: a monthly shoot, edited Reels and custom graphics, all planned and posted for you.',
    list: ['1 monthly content shoot (2 hours) with up to 15 edited photos', 'Up to 2 professionally edited Reels', '12 feed posts and 12 Story frames per month', 'Monthly strategy, planning and performance report'],
  },
  premium: {
    name: 'Premium', monthly: 1300,
    why: 'Premium is our complete creative and marketing partnership: brand strategy, monthly content production and Instagram + Facebook management in one plan.',
    list: ['Brand and social media audit, plus a 5–8 page strategy document', '1 monthly shoot with up to 25 edited photos and 4 Reels', 'Instagram + Facebook management', '1 monthly campaign concept and a monthly performance report'],
  },
  creator: {
    name: 'Creator', monthly: 425,
    why: 'Creator is made for people who film their own content: we turn your footage into polished short-form videos and help you plan what to post next.',
    list: ['6 professionally edited short-form videos per month', 'Subtitles, music, cuts and color correction', 'Monthly content ideas and a 20-minute planning call', 'Hook suggestions and storytelling guidance'],
  },
};
const LADDER = ['essential', 'growth', 'premium'];
const BUDGET_MAX = { lt500: 500, '500-1000': 1000, '1000-2500': 2500, '2500+': Infinity, unsure: Infinity };

// Step 1: what they need. Step 2: keep it within their budget, and remember what we stepped down from.
export function recommend(a) {
  const has = (v) => a.q_services.includes(v);
  let need;
  const filmsOwn = has('editing') && !has('photo');
  if (filmsOwn && a.q_goal !== 'partner' && (a.q_type === 'creator' || a.q_services.every((v) => v === 'editing' || v === 'social'))) need = 'creator';
  else if (a.q_goal === 'partner' || (has('strategy') && (has('photo') || a.q_goal === 'brand'))) need = 'premium';
  else if (a.q_goal === 'content' || has('photo')) need = 'growth';
  else if (a.q_goal === 'brand') need = BUDGET_MAX[a.q_budget] > 1000 ? 'premium' : 'growth';
  else if (has('strategy') && BUDGET_MAX[a.q_budget] > 1000) need = 'premium';
  else need = 'essential';

  let key = need;
  const max = BUDGET_MAX[a.q_budget] ?? Infinity;
  while (LADDER.includes(key) && key !== 'essential' && PACKAGES[key].monthly > max) key = LADDER[LADDER.indexOf(key) - 1];
  return { key, steppedDownFrom: key !== need ? need : null };
}

// The sentences explaining the suggestion, built from the visitor's own answers.
function reasons(a, key, steppedDownFrom, label) {
  const r = PACKAGES[key];
  const has = (v) => a.q_services.includes(v);
  const out = [];
  const GOAL = {
    brand: 'You told us you want to build or refresh your brand identity. ',
    social: 'You told us you want to grow and stay consistent on social media. ',
    content: 'You told us you want professional photos and videos. ',
    partner: 'You told us you\'re looking for a complete creative and marketing partner. ',
    oneoff: 'You told us you have a specific project in mind. ',
  };
  const said = GOAL[a.q_goal] || '';
  // When the budget made us step down, don't repeat the package's usual pitch; say why it's the right place to start.
  out.push(steppedDownFrom ? `${said}Within your budget, ${r.name} is the best place to start: ${r.core}.` : `${said}${r.why}`);
  const budget = label('q_budget', a.q_budget);
  if (steppedDownFrom) {
    const up = PACKAGES[steppedDownFrom];
    out.push(`It fits your budget (${budget.toLowerCase()}). If you'd like to go further later, ${up.name} adds ${steppedDownFrom === 'premium' ? 'a full brand strategy, more content and Facebook management' : 'a monthly shoot, edited Reels and custom graphics'}.`);
  } else if (a.q_budget === 'unsure') {
    out.push("It's a good starting point, and we'll go over pricing and adjust the scope together on the call.");
  } else if (budget) {
    out.push(`It fits your budget (${budget.toLowerCase()}), and we'll go over pricing together on the call.`);
  }
  if (has('photo') && (key === 'essential' || key === 'creator')) out.push('Want professional photos too? A 2-hour content shoot can be added to your package as an à la carte add-on.');
  if (has('branding') || has('website') || a.q_goal === 'brand') out.push('Logo, branding and website design are quoted separately, so we\'ll scope that with you on the call.');
  if (a.q_goal === 'oneoff') out.push('For one-off pieces, à la carte services can be added on top of any package.');
  return out;
}

const CALL_LINE = {
  asap: "Since you'd like to start as soon as possible, book a discovery call and we'll get things moving.",
  month: 'To start within the next month, book a discovery call and we\'ll plan your first month together.',
  quarter: 'Book a discovery call now and we\'ll have everything ready for when you want to start.',
  exploring: 'Just exploring? A short discovery call is the easiest way to ask questions and see if we\'re the right fit.',
};

export function initQuiz() {
  const dialog = document.querySelector('[data-quiz]');
  if (!dialog || typeof dialog.showModal !== 'function') {
    // Very old browsers: send people to the form instead of a broken button
    document.querySelectorAll('[data-quiz-open]').forEach((b) => b.addEventListener('click', () => { location.href = '/start-a-project/'; }));
    return;
  }
  const form = dialog.querySelector('[data-quiz-form]');
  const steps = [...dialog.querySelectorAll('[data-quiz-step]')];
  const result = dialog.querySelector('[data-quiz-result]');
  const nav = dialog.querySelector('[data-quiz-nav]');
  const back = dialog.querySelector('[data-quiz-back]');
  const next = dialog.querySelector('[data-quiz-next]');
  const bar = dialog.querySelector('[data-quiz-bar]');
  const error = dialog.querySelector('[data-quiz-error]');
  let i = 0;
  let opener = null;

  function show(n) {
    i = n;
    steps.forEach((s, k) => { s.hidden = k !== i; });
    result.hidden = true;
    nav.hidden = false;
    back.style.visibility = i === 0 ? 'hidden' : 'visible';
    next.textContent = i === steps.length - 1 ? 'See my suggestion' : 'Next';
    bar.style.width = `${((i + 1) / steps.length) * 100}%`;
    error.textContent = '';
    steps[i].querySelector('input')?.focus();
  }

  const answered = (step) => !!step.querySelector('input:checked');

  function answers() {
    const fd = new FormData(form);
    return { q_type: fd.get('q_type'), q_goal: fd.get('q_goal'), q_services: fd.getAll('q_services'), q_budget: fd.get('q_budget'), q_when: fd.get('q_when') };
  }

  // The visible text of the option a visitor picked, e.g. "Grow and stay consistent on social media"
  const label = (name, value) => form.querySelector(`input[name="${name}"][value="${CSS.escape(value || '')}"] + span`)?.textContent.trim() || '';

  function finish() {
    const a = answers();
    const { key, steppedDownFrom } = recommend(a);
    const r = PACKAGES[key];
    result.querySelector('[data-r-name]').textContent = r.name;
    const why = result.querySelector('[data-r-why]');
    why.replaceChildren(...reasons(a, key, steppedDownFrom, label).map((t) => Object.assign(document.createElement('li'), { textContent: t })));
    const list = result.querySelector('[data-r-list]');
    list.replaceChildren(...r.list.map((t) => Object.assign(document.createElement('li'), { textContent: t })));
    result.querySelector('[data-r-call]').textContent = CALL_LINE[a.q_when] || CALL_LINE.asap;
    result.querySelector('[data-r-cta]').href = `${FORM}?package=${key}&intent=call&from=quiz`;
    steps.forEach((s) => { s.hidden = true; });
    nav.hidden = true;
    result.hidden = false;
    bar.style.width = '100%';
    result.focus();
    track('quiz_complete', { result: key });
  }

  function goNext() {
    if (!answered(steps[i])) {
      error.textContent = steps[i].querySelector('input[type="checkbox"]') ? 'Choose at least one option to continue.' : 'Choose an option to continue.';
      steps[i].querySelector('input')?.focus();
      return;
    }
    if (i < steps.length - 1) show(i + 1);
    else finish();
  }

  next.addEventListener('click', goNext);
  back.addEventListener('click', () => { if (i > 0) show(i - 1); });
  // Pressing Enter inside the quiz moves forward instead of closing the dialog
  form.addEventListener('submit', (e) => {
    if (e.submitter?.value === 'close') return;
    e.preventDefault();
    if (result.hidden) goNext();
  });
  form.addEventListener('change', () => { error.textContent = ''; });
  dialog.querySelector('[data-quiz-restart]').addEventListener('click', () => { form.reset(); show(0); });

  document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-quiz-open]');
    if (!btn) return;
    opener = btn;
    if (!result.hidden || i === 0) { form.reset(); show(0); }
    dialog.showModal();
    show(i);
  });
  // Clicking the dimmed backdrop closes the quiz
  dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });
  dialog.addEventListener('close', () => { opener?.focus(); });
}
