import { texts } from './texts.js';
import { HUBS, PORTS, AREAS, seaDays } from './network.js';
import { createDevis } from './devis.js';
import { realisations } from './realisations.js';

const HTML_LANG = { fr: 'fr', ar: 'ar', en: 'en', zh: 'zh-Hans' };
const $ = (id) => document.getElementById(id);
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const state = { lang: 'fr', hub: 'yiwu', port: 'rotterdam', day: 0, step: -1 };
let world = null;

const T = () => texts[state.lang];
const t = (key) => (key.startsWith('q.') ? T().quoteText[`s.${key.slice(2)}`] : T()[key]) ?? '';

/* ---------- Catalogue ---------- */
[...$('yard').children].forEach((li, i) => {
  li.querySelector('.ask').addEventListener('click', () => devis.prefill({ sector: String(i + 1) }));
  const o = new Option('', String(i + 1));
  o.dataset.i18n = `p${i + 1}.title`;
  $('sSector').add(o);
});
const doors = new IntersectionObserver((entries) => entries.forEach((e) => {
  if (!e.isIntersecting) return;
  e.target.classList.add('open');
  doors.unobserve(e.target);
}), { threshold: 0.75 });
document.querySelectorAll('.box').forEach((b) => doors.observe(b));

/* ---------- Real photos and videos: the section appears once the list has entries ---------- */
for (const r of realisations) {
  const fig = document.createElement('figure');
  const media = document.createElement(/\.(mp4|webm)$/i.test(r.fichier) ? 'video' : 'img');
  media.src = `/assets/realisations/${r.fichier}`;
  if (media.tagName === 'VIDEO') Object.assign(media, { controls: true, playsInline: true, preload: 'metadata' });
  else Object.assign(media, { loading: 'lazy', alt: r.legende });
  const cap = document.createElement('figcaption');
  cap.textContent = [r.legende, r.date].filter(Boolean).join(', ');
  fig.append(media, cap);
  $('realGrid').append(fig);
}
$('realisations').hidden = !realisations.length;

/* ---------- Network ---------- */
const pressable = (parent, attr, value, pick) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.dataset[attr] = value;
  b.addEventListener('click', () => pick(value));
  parent.append(b);
  return b;
};
const pickHub = (id) => { state.hub = id; renderRoute(); };
const pickPort = (id) => { state.port = id; renderRoute(); };

for (const id of Object.keys(HUBS)) {
  const b = pressable($('hubList'), 'hub', id, pickHub);
  b.append(document.createElement('strong'), document.createElement('span'));
  $('sHub').add(new Option('', id));
}
for (const area of AREAS) {
  const group = document.createElement('div');
  const head = document.createElement('h4');
  head.dataset.area = area;
  group.append(head);
  const opt = document.createElement('optgroup');
  opt.dataset.area = area;
  for (const p of PORTS.filter((x) => x.area === area)) {
    pressable(group, 'port', p.id, pickPort);
    opt.append(new Option('', p.id));
  }
  $('portList').append(group);
  $('sPort').append(opt);
}
$('sPort').append(new Option('', 'other'));
for (const p of PORTS) {
  const s = document.createElement('span');
  s.dataset.port = p.id;
  s.className = p.minor ? 'minor' : '';
  s.addEventListener('click', () => pickPort(p.id));
  $('mapLabels').append(s);
}
$('mapLabels').append(Object.assign(document.createElement('span'), { className: 'at-right from', id: 'fromLabel' }));

function renderRoute() {
  const x = T();
  document.querySelectorAll('[data-hub]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.hub === state.hub));
  document.querySelectorAll('button[data-port]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.port === state.port));
  document.querySelectorAll('#mapLabels [data-port]').forEach((s) => s.classList.toggle('on', s.dataset.port === state.port));
  $('fromLabel').textContent = x.hubs[state.hub];
  const arrow = state.lang === 'ar' ? '←' : '→';
  $('routeName').textContent = `${x.hubs[state.hub]} ${arrow} ${x.ports[state.port]}`;
  const [a, b] = seaDays(state.hub, state.port);
  $('routeTime').textContent = x['net.time'].replace('{a}', a).replace('{b}', b);
  world?.setRoute(state.hub, state.port);
}
$('routeQuote').addEventListener('click', () => devis.prefill({ hub: state.hub, port: state.port }));
document.querySelectorAll('[data-view]').forEach((b) => b.addEventListener('click', () => {
  document.querySelectorAll('[data-view]').forEach((o) => o.setAttribute('aria-pressed', o === b));
  world?.setView(b.dataset.view);
}));

/* ---------- Quote simulator ---------- */
const devis = createDevis({
  getLang: () => state.lang,
  sectorName: (v) => t(`p${v}.title`),
  hubName: (k) => T().hubs[k]
});

/* ---------- Menu: opens on small screens, and shows the section being read ---------- */
function setMenu(open) {
  document.querySelector('.top').classList.toggle('menu-open', open);
  $('menuBtn').setAttribute('aria-expanded', open);
}
$('menuBtn').addEventListener('click', () => setMenu($('menuBtn').getAttribute('aria-expanded') !== 'true'));
$('menu').addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
document.addEventListener('click', (e) => { if (!e.target.closest('.top')) setMenu(false); });
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || $('menuBtn').getAttribute('aria-expanded') !== 'true') return;
  setMenu(false);
  $('menuBtn').focus();
});
const links = [...document.querySelectorAll('#menu a[href^="#"]')];
const marks = links.map((a) => document.querySelector(a.hash));
function showSection() {
  let now = 0;
  marks.forEach((m, i) => { if (m.getBoundingClientRect().top < innerHeight * 0.45) now = i; });
  links.forEach((a, i) => (i === now ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
}
addEventListener('scroll', showSection, { passive: true });

/* ---------- Step path ---------- */
const stepLinks = [...document.querySelectorAll('#steps a')];
const toStep = (e) => {
  const a = e.target.closest('a[href^="#etape-"], a[href="#services"]');
  if (!a) return;
  e.preventDefault();
  const target = a.hash === '#services' ? $('etape-1') : document.querySelector(a.hash);
  const r = target.getBoundingClientRect();
  scrollTo({ top: scrollY + r.top + r.height / 2 - innerHeight / 2 });
};
document.addEventListener('click', toStep);

// The voyage has five scenes and four services: loading and the crossing both belong to freight
function onVoyage(u, day, active) { // u: 0 at the gate, then 1 to 5 for the scenes
  $('steps').classList.toggle('on', active);
  $('steps').style.setProperty('--p', Math.max(0, Math.min(1, u < 3 ? (u - 1) / 3 : 2 / 3 + (u - 3) / 6)).toFixed(4));
  const scene = Math.floor(u + 0.35), step = scene < 4 ? scene : scene - 1;
  if (step !== state.step) {
    state.step = step;
    stepLinks.forEach((a, i) => {
      a.classList.toggle('done', i + 1 <= step);
      if (i + 1 === step) a.setAttribute('aria-current', 'step'); else a.removeAttribute('aria-current');
    });
  }
  if (day !== state.day) {
    state.day = day;
    $('dayNum').textContent = day;
  }
}

/* ---------- Language ---------- */
function setLang(lang) {
  state.lang = lang;
  const x = T(), root = document.documentElement;
  root.lang = HTML_LANG[lang];
  root.dir = lang === 'ar' ? 'rtl' : 'ltr';
  document.title = x.title;
  document.querySelector('meta[name="description"]').content = x.desc;
  $('lang').value = lang;
  document.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n).replace(/« /g, '«\u00a0').replace(/ »/g, '\u00a0»').replace(/ ([:;?!])/g, '\u00a0$1'); });
  document.querySelectorAll('[data-norm]').forEach((el) => { const [side, i] = el.dataset.norm.split('.'); el.textContent = x.norms[side][i][1]; });
  document.querySelectorAll('[data-alt]').forEach((el) => { el.alt = x[el.dataset.alt]; });
  document.querySelectorAll('[data-i18n-ph]').forEach((el) => { el.placeholder = t(el.dataset.i18nPh); });
  document.querySelectorAll('[data-i18n-label]').forEach((el) => el.setAttribute('aria-label', t(el.dataset.i18nLabel)));
  document.querySelectorAll('#hubList button').forEach((b) => {
    b.children[0].textContent = x.hubs[b.dataset.hub];
    b.children[1].textContent = x.hubInfo[b.dataset.hub];
  });
  document.querySelectorAll('h4[data-area]').forEach((h) => { h.textContent = x.areas[h.dataset.area]; });
  document.querySelectorAll('optgroup[data-area]').forEach((g) => { g.label = x.areas[g.dataset.area]; });
  document.querySelectorAll('button[data-port], #mapLabels [data-port]').forEach((b) => { b.textContent = b.tagName === 'SPAN' ? x.ports[b.dataset.port].replace(/\s*[(（].*/, '') : x.ports[b.dataset.port]; });
  [...$('sHub').options].forEach((o) => { o.textContent = x.hubs[o.value]; });
  [...$('sPort').options].forEach((o) => { o.textContent = x.ports[o.value] ?? x.otherPort; });
  renderRoute();
  devis.refresh();
  world?.measure();
}
$('lang').addEventListener('change', (e) => {
  setLang(e.target.value);
  try { localStorage.setItem('lang', e.target.value); } catch { /* storage unavailable */ }
  history.replaceState(null, '', (e.target.value === 'fr' ? '/' : `/${e.target.value}/`) + location.hash);
});

// The first screen has its own buttons, so the phone bar waits until they are gone
new IntersectionObserver(([e]) => $('callbar').classList.toggle('away', e.isIntersecting)).observe(document.querySelector('.hero .actions'));

/* ---------- Film ---------- */
const film = $('film');
new IntersectionObserver(([e]) => {
  if (e.isIntersecting && !reduced.matches) film.play().catch(() => {});
  else film.pause();
}, { threshold: 0.4 }).observe(film);

if (matchMedia('(hover: hover)').matches) {
  const el = document.querySelector('[data-tilt]');
  el.addEventListener('pointermove', (e) => {
    if (reduced.matches) return;
    const r = el.getBoundingClientRect();
    el.style.setProperty('--ry', `${((e.clientX - r.left) / r.width - 0.5) * 7}deg`);
    el.style.setProperty('--rx', `${((e.clientY - r.top) / r.height - 0.5) * -5}deg`);
  });
  el.addEventListener('pointerleave', () => { el.style.setProperty('--ry', '0deg'); el.style.setProperty('--rx', '0deg'); });
}

/* ---------- Start ---------- */
let saved = null;
try { saved = localStorage.getItem('lang'); } catch { /* storage unavailable */ }
// Each language has its own address. On the French home page, a returning visitor gets the language chosen last time.
const pageLang = document.documentElement.dataset.pageLang;
const wanted = new URLSearchParams(location.search).get('lang');
setLang([wanted, pageLang === 'fr' ? saved : pageLang, pageLang].find((l) => Object.hasOwn(HTML_LANG, l)) ?? 'fr');
showSection();

// The page stays complete without 3D: the scene only adds to it.
import('./scene.js')
  .then(({ createWorld }) => {
    world = createWorld({ canvas: $('scene'), onVoyage, reduced });
    world.setRoute(state.hub, state.port);
  })
  .catch((err) => console.warn('3D scene unavailable:', err));
