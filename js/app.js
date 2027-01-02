import { texts } from './texts.js';
import { HUBS, PORTS, AREAS, seaDays } from './network.js';
import { createDevis } from './devis.js';

const HTML_LANG = { fr: 'fr', ar: 'ar', en: 'en', zh: 'zh-Hans' };
const PRODUCTS = [
  { place: 'Yiwu, Guangdong', color: '#9c3b2e' },
  { place: 'Guangzhou, Foshan', color: '#1d5a63' },
  { place: 'Hangzhou, Zhongshan', color: '#b98a1f' },
  { place: 'Ningbo, Yongkang', color: '#2b3f73' },
  { place: 'Ningbo, Qingdao', color: '#2f6b86' },
  { place: 'OEM', color: '#6e2f3d' }
];

const $ = (id) => document.getElementById(id);
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const state = { lang: 'fr', hub: 'yiwu', port: 'rotterdam', day: 0, step: -1 };
let world = null;

const T = () => texts[state.lang];
const t = (key) => (key.startsWith('q.') ? T().quoteText[`s.${key.slice(2)}`] : T()[key]) ?? '';

/* ---------- Catalogue ---------- */
PRODUCTS.forEach((p, i) => {
  const li = document.createElement('li');
  li.style.setProperty('--c', p.color);
  li.innerHTML = `
    <div class="box"><img src="assets/catalogue-${i + 1}.jpg" width="1000" height="700" loading="lazy" alt="">
      <span class="leaf leaf-l"></span><span class="leaf leaf-r"></span></div>
    <h3 data-i18n="p${i + 1}.title"></h3>
    <p class="desc" data-i18n="p${i + 1}.text"></p>
    <p class="place"><bdi>${p.place}</bdi></p>
    <button type="button" class="ask" data-i18n="cat.cta"></button>`;
  li.querySelector('.ask').addEventListener('click', () => devis.prefill({ sector: String(i + 1) }));
  $('yard').append(li);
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
  s.className = `at-${p.label}`;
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
const links = [...document.querySelectorAll('#menu a')];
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
  const a = e.target.closest('a[href^="#etape-"], a[href="#methode"]');
  if (!a) return;
  e.preventDefault();
  const target = a.hash === '#methode' ? $('etape-1') : document.querySelector(a.hash);
  const r = target.getBoundingClientRect();
  scrollTo({ top: scrollY + r.top + r.height / 2 - innerHeight / 2 });
};
document.addEventListener('click', toStep);

function onVoyage(u, day, active) { // u: 0 at the gate, then 1 to 5 for the steps
  $('steps').classList.toggle('on', active);
  $('steps').style.setProperty('--p', Math.max(0, Math.min(1, (u - 1) / 4)).toFixed(4));
  const step = Math.floor(u + 0.35);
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
  try { localStorage.setItem('lang', lang); } catch { /* storage unavailable */ }
  world?.measure();
}
$('lang').addEventListener('change', (e) => setLang(e.target.value));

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
// A link can open the site in one language, for example laportedelasoie.casa/?lang=zh
const wanted = new URLSearchParams(location.search).get('lang');
setLang([wanted, saved].find((l) => Object.hasOwn(HTML_LANG, l)) ?? 'fr');
showSection();

// The page stays complete without 3D: the scene only adds to it.
import('./scene.js')
  .then(({ createWorld }) => {
    world = createWorld({ canvas: $('scene'), onVoyage, reduced });
    world.setRoute(state.hub, state.port);
  })
  .catch((err) => console.warn('3D scene unavailable:', err));
