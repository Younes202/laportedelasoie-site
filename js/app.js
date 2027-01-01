import { translations, hubsData } from './content.js';
import { createDevis, devisText } from './devis.js';
import { translations2, hubs2, more, extra2, devisText2 } from './langs.js';

const extra = {
  fr: {
    'x.skip': 'Aller au catalogue',
    'x.from': 'Chine',
    'x.to': 'Casablanca',
    'x.tanger': 'Tanger Med',
    'x.day': 'Jour',
    'x.transit': 'Fret maritime vers le Maroc : environ 28 à 35 jours',
    'x.freight': 'Acheminement',
    'x.openWa': 'Ouvrir WhatsApp',
    phases: ['La porte', 'À l’usine', 'Inspection', 'Chargement', 'En mer', 'Arrivée'],
    hubs: { yiwu: 'Yiwu', ningbo: 'Ningbo', hangzhou: 'Hangzhou', guangzhou: 'Guangzhou' }
  },
  ar: {
    'x.skip': 'انتقل إلى الكتالوج',
    'x.from': 'الصين',
    'x.to': 'الدار البيضاء',
    'x.tanger': 'طنجة المتوسط',
    'x.day': 'اليوم',
    'x.transit': 'الشحن البحري إلى المغرب: حوالي 28 إلى 35 يوماً',
    'x.freight': 'مدة الشحن',
    'x.openWa': 'افتح واتساب',
    phases: ['البوابة', 'في المصنع', 'الفحص', 'التحميل', 'في البحر', 'الوصول'],
    hubs: { yiwu: 'إيوو', ningbo: 'نينغبو', hangzhou: 'هانغتشو', guangzhou: 'قوانغتشو' }
  }
};

Object.assign(translations, translations2);
Object.assign(devisText, devisText2);
Object.assign(extra, extra2);
for (const [k, v] of Object.entries(hubs2)) Object.assign(hubsData[k], v);
for (const l of Object.keys(extra)) Object.assign(extra[l], devisText[l], more[l]);
const HTML_LANG = { fr: 'fr', ar: 'ar', en: 'en', zh: 'zh-Hans' };

const products = [
  { cat: 'Pack', place: 'Yiwu • Guangdong', color: '#9c3b2e' },
  { cat: 'Chr', place: 'Guangzhou • Foshan', color: '#1d5a63' },
  { cat: 'Led', place: 'Hangzhou • Zhongshan', color: '#b98a1f' },
  { cat: 'Auto', place: 'Ningbo • Yongkang', color: '#2b3f73' },
  { cat: 'Marine', place: 'Ningbo • Qingdao', color: '#2f6b86' },
  { cat: 'Marine', place: 'OEM • Private Label', color: '#6e2f3d' }
];
const cats = ['All', 'Pack', 'Chr', 'Led', 'Auto', 'Marine'];

const $ = (id) => document.getElementById(id);
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const state = { lang: 'fr', hub: 'yiwu', cat: 'All', phase: -1, day: 0 };
let world = null;

const t = (key) => extra[state.lang][key] ?? translations[state.lang][key] ?? '';

/* ---------- Catalogue ---------- */
products.forEach((p, i) => {
  const li = document.createElement('li');
  li.dataset.cat = p.cat;
  li.style.setProperty('--c', p.color);
  li.innerHTML = `
    <div class="box"><img src="assets/catalogue-${i + 1}.jpg" width="1000" height="700" loading="lazy" alt="">
      <span class="leaf leaf-l"></span><span class="leaf leaf-r"></span></div>
    <p class="place"><bdi>${p.place}</bdi></p>
    <h3 data-i18n="prod.p${i + 1}Title"></h3>
    <p class="desc" data-i18n="prod.p${i + 1}Desc"></p>
    <button type="button" class="ask" data-i18n="prod.cta"></button>`;
  li.querySelector('.ask').addEventListener('click', () => devis.prefill({ sector: String(i + 1) }));
  $('yard').append(li);
});
cats.forEach((c) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.dataset.i18n = `cat.filter${c}`;
  b.setAttribute('aria-pressed', c === 'All');
  b.addEventListener('click', () => {
    state.cat = c;
    [...$('filters').children].forEach((x) => x.setAttribute('aria-pressed', x === b));
    [...$('yard').children].forEach((x) => { x.hidden = c !== 'All' && x.dataset.cat !== c; });
    $('yard').scrollTo({ left: 0 });
  });
  $('filters').append(b);
});
const doors = new IntersectionObserver((entries) => entries.forEach((e) => {
  if (!e.isIntersecting) return;
  e.target.classList.add('open');
  doors.unobserve(e.target);
}), { threshold: 0.75 });
document.querySelectorAll('.box').forEach((b) => doors.observe(b));

/* ---------- Quote simulator ---------- */
products.forEach((p, i) => $('sSector').add(new Option('', String(i + 1))));
[...$('sSector').options].forEach((o, i) => { o.dataset.i18n = `prod.p${i + 1}Title`; });
Object.keys(hubsData).forEach((k) => $('sHub').add(new Option(k, k)));
const devis = createDevis({
  getLang: () => state.lang,
  sectorName: (v) => t(`prod.p${v}Title`),
  hubName: (k) => extra[state.lang].hubs[k]
});

/* ---------- Factory hubs ---------- */
function renderHub() {
  const c = hubsData[state.hub][state.lang];
  $('hubBadge').textContent = c.badge;
  $('hubTitle').textContent = c.title;
  $('hubProvince').textContent = c.province;
  $('hubDesc').textContent = c.desc;
  $('hubSpec').textContent = c.specialties;
  $('hubMoq').textContent = c.moq;
  $('hubTransit').textContent = c.transit;
  document.querySelectorAll('#hubTabs button').forEach((b) => {
    b.textContent = extra[state.lang].tabs[b.dataset.hub];
    b.setAttribute('aria-pressed', b.dataset.hub === state.hub);
  });
  $('pinHub').textContent = extra[state.lang].hubs[state.hub];
}
$('hubTabs').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  state.hub = b.dataset.hub;
  renderHub();
  world?.setHub(state.hub);
});
$('hubQuote').addEventListener('click', () => devis.prefill({ hub: state.hub }));

/* ---------- Phone menu ---------- */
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

/* ---------- Language ---------- */
function setLang(lang) {
  state.lang = lang;
  document.documentElement.lang = HTML_LANG[lang];
  document.title = extra[lang].title;
  $('lang').value = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  document.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n).replace(/« /g, '«\u00a0').replace(/ »/g, '\u00a0»'); });
  document.querySelectorAll('[data-i18n-ph]').forEach((el) => { el.placeholder = t(el.dataset.i18nPh); });
  document.querySelectorAll('[data-i18n-label]').forEach((el) => el.setAttribute('aria-label', t(el.dataset.i18nLabel)));
  [...$('sHub').options].forEach((o) => { o.textContent = extra[lang].hubs[o.value]; });
  state.phase = -1;
  renderHub();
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

/* ---------- Voyage read-out ---------- */
function onVoyage(u, day, active) {
  $('hud').classList.toggle('on', active);
  $('hud').style.setProperty('--p', Math.min(1, u / 5).toFixed(4));
  const phase = Math.max(0, Math.min(5, Math.round(u)));
  if (phase !== state.phase) {
    state.phase = phase;
    $('hudPhase').textContent = extra[state.lang].phases[phase];
  }
  if (day !== state.day) {
    state.day = day;
    $('dayNum').textContent = day;
  }
}

let saved = null;
try { saved = localStorage.getItem('lang'); } catch { /* storage unavailable */ }
// A link can open the site in one language, for example laportedelasoie.casa/?lang=zh
const wanted = new URLSearchParams(location.search).get('lang');
setLang([wanted, saved].find((l) => Object.hasOwn(HTML_LANG, l)) ?? 'fr');

// The page stays complete without 3D: the scene only adds to it.
import('./scene.js')
  .then(({ createWorld }) => {
    world = createWorld({ canvas: $('scene'), onVoyage, reduced });
    world.setHub(state.hub);
  })
  .catch((err) => console.warn('3D scene unavailable:', err));
