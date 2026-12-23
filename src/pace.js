// One step at a time. This module only shows and hides sections that vista.html has already built.
// It never changes a field, so what is saved does not depend on it.
const KEY = 'vista.v3.whole';
const BODY = {initial: 'auditBody', deepdive: 'deepdiveBody', redesign: 'redesignBody', implementation: 'implBody', final: 'finalBody', reflection: 'reflectBody'};
const ORDER = Object.keys(BODY);
// Index of the page each direct child of a stage belongs to. `head` marks a child that opens a new page.
const OPENS = {
  initial: c => ['step3', 'step4', 'step5', 'step6'].includes(c.id),
  deepdive: c => Boolean(c.querySelector('#dd2, #dd3')),
  redesign: c => Boolean(c.querySelector('#dd4')),
  implementation: c => Boolean(c.querySelector('#implWhen')),
  final: c => Boolean(c.querySelector('#fq4')),
  reflection: c => Boolean(c.querySelector('#nextUncertain'))
};
const T = {
  en: {back: 'Back', next: 'Next', of: (a, b) => `${a} of ${b}`, whole: 'Show this whole stage on one page', steps: 'Show one step at a time', to: 'Next:', stage: 'Stage', done: 'Back to the start'},
  es: {back: 'Atrás', next: 'Siguiente', of: (a, b) => `${a} de ${b}`, whole: 'Mostrar toda la etapa en una página', steps: 'Mostrar un paso a la vez', to: 'Siguiente:', stage: 'Etapa', done: 'Volver al inicio'}
};
const at = Object.fromEntries(ORDER.map(v => [v, 0]));
const $ = id => document.getElementById(id), F = () => window.VistaForm, t = k => T[F().lang() === 'es' ? 'es' : 'en'][k];
let whole = false, started = false, restoring = false;
try { whole = localStorage.getItem(KEY) === '1'; } catch { /* preference only */ }

function pagesOf(view) {
  const pages = [[]];
  for (const child of $(BODY[view]).children) {
    if (child.id === 'auditBack' || child.classList.contains('pacer')) continue;
    if (OPENS[view](child)) pages.push([]);
    pages.at(-1).push(child);
  }
  return pages;
}
const stageLabel = view => document.querySelector(`#stagebar [onclick*="'${view}'"] [data-k]`)?.textContent || view;
const address = () => { const v = F().view(); return v === 'launch' ? location.pathname : '#' + v + (BODY[v] && at[v] ? '/' + (at[v] + 1) : ''); };
function remember(replace) {
  if (!started || restoring) return;
  const next = address(), now = location.hash || location.pathname;
  if (next !== now) history[replace ? 'replaceState' : 'pushState'](null, '', next);
}
function toTop(view) {
  window.scrollTo({top: 0, behavior: 'instant'});
  const h = [...$(BODY[view]).querySelectorAll('h2, .dd-section-head')].find(e => e.offsetHeight);
  if (h) { h.setAttribute('tabindex', '-1'); h.focus({preventScroll: true}); }
}
function turn(view, step) {
  const last = pagesOf(view).length - 1, next = at[view] + step;
  if (!whole && next >= 0 && next <= last) { at[view] = next; pace(); toTop(view); remember(); return; }
  const i = ORDER.indexOf(view) + step;
  if (i < 0 || i >= ORDER.length) { F().show('launch'); return; }
  at[ORDER[i]] = step < 0 && !whole ? pagesOf(ORDER[i]).length - 1 : 0;
  F().show(ORDER[i]);
}
function bar(view, page, count) {
  let nav = $(BODY[view]).querySelector(':scope > .pacer');
  if (!nav) {
    nav = document.createElement('div'); nav.className = 'pacer';
    nav.innerHTML = '<button type="button" class="pacer-back"></button><span class="pacer-at"></span><button type="button" class="pacer-next"></button><button type="button" class="pacer-whole"></button>';
    nav.querySelector('.pacer-back').onclick = () => turn(view, -1);
    nav.querySelector('.pacer-next').onclick = () => turn(view, 1);
    nav.querySelector('.pacer-whole').onclick = () => { whole = !whole; try { localStorage.setItem(KEY, whole ? '1' : '0'); } catch { /* preference only */ } pace(); toTop(view); };
    $(BODY[view]).append(nav);
  }
  const end = whole || page === count - 1, i = ORDER.indexOf(view), set = (c, text) => { const e = nav.querySelector(c); if (e.textContent !== text) e.textContent = text; };
  set('.pacer-back', t('back')); set('.pacer-at', whole ? '' : t('of')(page + 1, count)); set('.pacer-whole', t(whole ? 'steps' : 'whole'));
  set('.pacer-next', !end ? t('next') : i < ORDER.length - 1 ? `${t('to')} ${stageLabel(ORDER[i + 1])}` : t('done'));
}
// Show the right part of the open stage. Safe to call at any time; it never moves the page or the cursor.
export function pace() {
  const view = F()?.view(); chooser(view);
  if (!BODY[view]) return;
  const pages = pagesOf(view); at[view] = Math.min(at[view], pages.length - 1);
  pages.forEach((page, i) => page.forEach(e => e.classList.toggle('off-page', !whole && i !== at[view])));
  document.querySelector(`#view-${view} .meta-bar`)?.classList.toggle('off-page', !whole && at[view] > 0);
  $('view-' + view).classList.toggle('later', !whole && at[view] > 0);
  const recap = $('recap-' + view); if (recap) recap.classList.toggle('empty', !recap.querySelector('dt'));
  bar(view, at[view], pages.length);
}
// On a phone the row of stages becomes one menu.
function chooser(view) {
  const bar = $('stagebar'); if (!bar) return;
  let s = $('stageSelect');
  if (!s) { s = document.createElement('select'); s.id = 'stageSelect'; s.onchange = () => { if (BODY[s.value]) at[s.value] = 0; F().show(s.value); }; bar.prepend(s); }
  const options = [...bar.querySelectorAll('.nav-tab')].map(b => [b.getAttribute('onclick').match(/'(\w+)'/)[1], (b.querySelector('.st-n')?.textContent || '') + ' ' + b.querySelector('[data-k]').textContent]);
  const text = JSON.stringify(options);
  if (s.dataset.made !== text) { s.dataset.made = text; s.replaceChildren(...options.map(([v, l]) => new Option(l.trim(), v))); s.setAttribute('aria-label', t('stage')); }
  s.value = view;
}
// Open the page that holds an element, from a link in another stage.
export function goTo(id) {
  const view = ORDER.find(v => $(BODY[v]).querySelector('#' + id)); if (!view) return;
  at[view] = Math.max(0, pagesOf(view).findIndex(p => p.some(e => e.id === id || e.querySelector('#' + id))));
  if (F().view() !== view) F().show(view); else { pace(); remember(); }
  $(id).scrollIntoView({block: 'start'}); window.scrollBy(0, -130);
}
export const moved = () => { pace(); remember(); };
export function fresh() { for (const v of ORDER) at[v] = 0; }
// The browser's own Back and Forward move through the tool.
export function startPacing() {
  const read = () => {
    const [v, n] = location.hash.slice(1).split('/'); restoring = true;
    if (BODY[v]) at[v] = Math.max(0, (parseInt(n, 10) || 1) - 1);
    F().show(BODY[v] || v === 'refs' ? v : 'launch'); pace(); restoring = false;
  };
  if (BODY[location.hash.slice(1).split('/')[0]]) read();
  started = true; remember(true);
  window.addEventListener('popstate', read);
}
