import { compute } from './calcul.js';
import { tarifs, societe } from './tarifs.js';

export const devisText = {
  fr: {
    's.lead': 'Le volume, le transport conseillé et le devis se mettent à jour pendant la saisie.',
    's.need': 'Votre besoin',
    's.sector': 'Secteur',
    's.hub': 'Pôle de sourcing',
    's.qty': 'Quantité (pièces)',
    's.price': 'Prix usine par pièce, en MAD (si connu)',
    's.pack': 'Emballage',
    's.packHelp': 'Valeurs d’exemple : remplacez-les par celles de votre produit si vous les connaissez.',
    's.per': 'Pièces par carton',
    's.kg': 'Poids du carton (kg)',
    's.l': 'Longueur (cm)', 's.w': 'Largeur (cm)', 's.h': 'Hauteur (cm)',
    's.ship': 'Transport',
    's.port': 'Arrivée au Maroc',
    's.auto': 'Conseillez-moi',
    's.lcl': 'Groupage maritime (LCL)', 's.fcl20': "Conteneur complet 20'", 's.fcl40': "Conteneur complet 40'", 's.air': 'Fret aérien', 's.none': 'Sourcing usine uniquement',
    's.you': 'Vos coordonnées',
    's.phone': 'Téléphone (facultatif)',
    's.vol': 'Volume', 's.weight': 'Poids', 's.mode': 'Mode', 's.time': 'Délai indicatif',
    's.download': 'Télécharger mon devis (PDF)',
    's.preview': 'Aperçu du devis',
    's.casa': 'Casablanca', 's.tanger': 'Tanger Med',
    doc: 'Devis estimatif', ref: 'Référence', date: 'Date', client: 'Client', city: 'Ville', phone: 'Téléphone',
    request: 'Demande', logistics: 'Transport', cartons: 'Cartons', carton: 'Carton', containers: 'Conteneurs', route: 'Trajet',
    estimate: 'Estimation', amount: 'Montant (MAD)', goods: 'Marchandise, prix usine', freight: 'Fret', fee: 'Commission de sourcing', inspection: 'Inspection vidéo avant solde', duty: 'Droits de douane et TVA à l’import',
    confirm: 'À confirmer', total: 'Total estimé hors douane', partial: 'Sous-total connu',
    pieces: 'pièces', perCarton: 'pièces par carton', noTransport: 'Non inclus',
    clientPrice: 'Prix par pièce indiqué par le client',
    note: 'Document estimatif, établi à partir des informations saisies par le client. Il ne constitue pas une offre ferme. Les prix, le fret, les droits de douane et les délais sont confirmés par La Porte de la Soie Commerce avant toute commande.',
    days: { sea: '28 à 35 jours', guangzhou: '26 à 33 jours', hangzhou: 'environ 30 jours', air: '6 à 9 jours', none: 'Selon l’usine' },
    fillText: (n, p) => `${n > 1 ? `${n} conteneurs, remplis` : 'Conteneur rempli'} à ${p}\u00a0%`,
    lclText: (p) => `Environ ${p}\u00a0% d'un conteneur 20'`,
    done: 'Votre devis est téléchargé.',
    sent: 'Le devis PDF est téléchargé et le résumé est copié. Dans WhatsApp, collez le résumé et joignez le PDF.',
    noCopy: 'Le devis PDF est téléchargé, mais le résumé n’a pas pu être copié. Copiez le texte ci-dessous et joignez le PDF dans WhatsApp.',
    failed: 'Le PDF n’a pas pu être créé. Rechargez la page, puis réessayez.'
  },
  ar: {
    's.lead': 'يتم تحديث الحجم ووسيلة الشحن المقترحة وعرض السعر مباشرة أثناء الكتابة.',
    's.need': 'طلبك',
    's.sector': 'القطاع',
    's.hub': 'قطب التوريد',
    's.qty': 'الكمية (قطعة)',
    's.price': 'سعر المصنع للقطعة بالدرهم (إن كان معروفاً)',
    's.pack': 'التغليف',
    's.packHelp': 'هذه قيم للمثال فقط: استبدلها بقيم منتجك إذا كنت تعرفها.',
    's.per': 'عدد القطع في الكرتون',
    's.kg': 'وزن الكرتون (كغ)',
    's.l': 'الطول (سم)', 's.w': 'العرض (سم)', 's.h': 'الارتفاع (سم)',
    's.ship': 'الشحن',
    's.port': 'الوصول إلى المغرب',
    's.auto': 'اقترحوا علي الأنسب',
    's.lcl': 'شحن بحري مشترك (LCL)', 's.fcl20': 'حاوية كاملة 20 قدم', 's.fcl40': 'حاوية كاملة 40 قدم', 's.air': 'شحن جوي', 's.none': 'توريد من المصنع فقط',
    's.you': 'معلوماتك',
    's.phone': 'الهاتف (اختياري)',
    's.vol': 'الحجم', 's.weight': 'الوزن', 's.mode': 'الوسيلة', 's.time': 'المدة التقريبية',
    's.download': 'تحميل عرض السعر (PDF)',
    's.preview': 'معاينة عرض السعر',
    's.casa': 'الدار البيضاء', 's.tanger': 'طنجة المتوسط',
    doc: 'عرض سعر تقديري', ref: 'المرجع', date: 'التاريخ', client: 'العميل', city: 'المدينة', phone: 'الهاتف',
    request: 'الطلب', logistics: 'الشحن', cartons: 'عدد الكراتين', carton: 'الكرتون', containers: 'عدد الحاويات', route: 'المسار',
    estimate: 'التقدير', amount: 'المبلغ (درهم)', goods: 'البضاعة، سعر المصنع', freight: 'الشحن', fee: 'عمولة التوريد', inspection: 'الفحص بالفيديو قبل السداد', duty: 'الرسوم الجمركية وضريبة الاستيراد',
    confirm: 'يؤكد لاحقاً', total: 'المجموع التقديري دون الجمارك', partial: 'مجموع المبالغ المعروفة',
    pieces: 'قطعة', perCarton: 'قطعة في الكرتون', noTransport: 'غير مشمول',
    clientPrice: 'سعر القطعة حسب إفادة العميل',
    note: 'وثيقة تقديرية تم إعدادها بناءً على المعلومات التي أدخلها العميل، ولا تشكل عرضاً نهائياً. يتم تأكيد الأسعار والشحن والرسوم الجمركية والآجال من طرف شركة La Porte de la Soie Commerce قبل أي طلبية.',
    days: { sea: 'من 28 إلى 35 يوماً', guangzhou: 'من 26 إلى 33 يوماً', hangzhou: 'حوالي 30 يوماً', air: 'من 6 إلى 9 أيام', none: 'حسب المصنع' },
    fillText: (n, p) => (n > 1 ? `عدد الحاويات ${n}، نسبة الامتلاء ${p}%` : `نسبة امتلاء الحاوية ${p}%`),
    lclText: (p) => `حوالي ${p}% من حاوية 20 قدم`,
    done: 'تم تحميل عرض السعر.',
    sent: 'تم تحميل ملف PDF ونسخ الملخص. في واتساب، الصق الملخص وأرفق ملف PDF.',
    noCopy: 'تم تحميل ملف PDF لكن تعذر نسخ الملخص. انسخ النص أدناه وأرفق ملف PDF في واتساب.',
    failed: 'تعذر إنشاء ملف PDF. أعد تحميل الصفحة ثم حاول مرة أخرى.'
  }
};

const WA = 'https://wa.me/message/4QGVGSIUXDRVP1';
const $ = (id) => document.getElementById(id);
const W = 1240, H = 1754, SCALE = 1.34;
const LOCALE = { fr: 'fr-FR', ar: 'ar-MA', en: 'en-GB', zh: 'zh-CN' };
const CJK = '"PingFang SC", "Microsoft YaHei", "Noto Sans SC", "Noto Sans CJK SC"';

/* Wraps one JPEG page in a minimal A4 PDF. The page is drawn by the browser, so Arabic keeps its correct shaping. */
export function jpegToPdf(jpeg, w, h) {
  const enc = new TextEncoder();
  const parts = [], offsets = [];
  let size = 0;
  const add = (x) => { const b = typeof x === 'string' ? enc.encode(x) : x; parts.push(b); size += b.length; };
  const obj = (n, head, body) => {
    offsets[n] = size;
    add(`${n} 0 obj\n${head}\n`);
    if (body) { add('stream\n'); add(body); add('\nendstream\n'); }
    add('endobj\n');
  };
  const draw = enc.encode('q 595.28 0 0 841.89 0 0 cm /Im0 Do Q');
  add('%PDF-1.4\n');
  add(new Uint8Array([37, 226, 227, 207, 211, 10]));
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  obj(2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
  obj(3, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>');
  obj(4, `<< /Type /XObject /Subtype /Image /Width ${w} /Height ${h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>`, jpeg);
  obj(5, `<< /Length ${draw.length} >>`, draw);
  const xref = size;
  add('xref\n0 6\n0000000000 65535 f \n');
  for (let i = 1; i < 6; i++) add(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`);
  add(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(parts, { type: 'application/pdf' });
}

export function createDevis({ getLang, sectorName, hubName }) {
  const form = $('simForm'), canvas = $('paper'), ctx = canvas.getContext('2d');
  canvas.width = Math.round(W * SCALE);
  canvas.height = Math.round(H * SCALE);
  const now = new Date();
  const two = (n) => String(n).padStart(2, '0');
  const ref = `PS-${now.getFullYear()}${two(now.getMonth() + 1)}${two(now.getDate())}-${two(now.getHours())}${two(now.getMinutes())}${two(now.getSeconds())}`;
  const logo = new Image();
  logo.src = 'assets/logo-mark.png';
  logo.onload = () => refresh();

  const x = () => devisText[getLang()];
  const num = (v, d = 0) => new Intl.NumberFormat(LOCALE[getLang()], { maximumFractionDigits: d, minimumFractionDigits: d }).format(v).replace(/\u202f/g, '\u00a0');
  const val = (id, min, max, fallback) => {
    const v = parseFloat($(id).value);
    return Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback;
  };

  function read() {
    return {
      sector: $('sSector').value, hub: $('sHub').value, port: $('sPort').value, mode: $('sMode').value,
      qty: Math.round(val('sQty', 1, 1e7, 1)), unitPrice: val('sPrice', 0, 1e7, 0),
      perCarton: Math.round(val('sPer', 1, 1e5, 1)), kgCarton: val('sKg', 0.1, 2000, 1),
      l: val('sL', 1, 1200, 1), w: val('sW', 1, 240, 1), h: val('sH', 1, 270, 1),
      details: $('fDesc').value.trim(), name: $('fName').value.trim(), city: $('fCity').value.trim(), phone: $('fPhone').value.trim()
    };
  }
  const delay = (r, i) => {
    const d = x().days;
    if (r.mode === 'air' || r.mode === 'none') return d[r.mode];
    return d[i.hub] ?? d.sea;
  };
  const modeName = (r) => x()[`s.${r.mode}`] + (r.containers > 1 ? ` × ${r.containers}` : '');
  const portName = (i) => x()[i.port === 'tanger' ? 's.tanger' : 's.casa'];

  /* Isometric container that fills with the visitor's volume */
  function drawBox(r) {
    const NX = 12, NY = 3, NZ = 3, s = 17, cells = NX * NY * NZ;
    const on = r.mode === 'none' ? 0 : Math.max(1, Math.round(r.fill * cells));
    const P = (a, b, c) => [24 + a * s * 0.9 + b * s * 0.62, 118 - c * s * 1.02 + a * s * 0.34 - b * s * 0.3];
    const poly = (pts, fill, stroke = 'none', o = 1) => `<polygon points="${pts.map((p) => p.map((n) => n.toFixed(1)).join()).join(' ')}" fill="${fill}" stroke="${stroke}" fill-opacity="${o}"/>`;
    const colors = [['#c99a2e', '#8f6b1a', '#e6c264'], ['#a63d2f', '#74271d', '#c9604f'], ['#1f5f68', '#133f46', '#3b8791']];
    let g = poly([P(0, 0, 0), P(NX, 0, 0), P(NX, NY, 0), P(0, NY, 0)], '#13244a', '#6d7ca3');
    let n = 0;
    const filled = [];
    for (let a = 0; a < NX; a++) for (let c = 0; c < NZ; c++) for (let b = NY - 1; b >= 0; b--) if (n++ < on) filled.push([a, b, c]);
    filled.sort((p, q) => q[1] - p[1] || p[0] - q[0] || p[2] - q[2]);
    for (const [a, b, c] of filled) {
      const [f, d, t] = colors[(a * 5 + b * 3 + c * 7) % 3];
      const e = 0.05, A = a + e, B = b + e, C = c + e, a1 = a + 1 - e, b1 = b + 1 - e, c1 = c + 1 - e;
      g += poly([P(A, B, C), P(a1, B, C), P(a1, B, c1), P(A, B, c1)], f);
      g += poly([P(a1, B, C), P(a1, b1, C), P(a1, b1, c1), P(a1, B, c1)], d);
      g += poly([P(A, B, c1), P(a1, B, c1), P(a1, b1, c1), P(A, b1, c1)], t);
    }
    const line = (p, q) => `<line x1="${p[0]}" y1="${p[1]}" x2="${q[0]}" y2="${q[1]}" stroke="#d9b248" stroke-width="1.4"/>`;
    for (const [a, b] of [[0, 0], [NX, 0], [NX, NY], [0, NY]]) g += line(P(a, b, 0), P(a, b, NZ));
    g += poly([P(0, 0, NZ), P(NX, 0, NZ), P(NX, NY, NZ), P(0, NY, NZ)], 'none', '#d9b248');
    $('boxArt').innerHTML = g;
    const pct = num(Math.max(1, Math.round(r.fill * 100)));
    $('boxText').textContent = r.mode === 'none' ? '' : r.containers ? x().fillText(r.containers, pct) : x().lclText(pct);
  }

  /* The devis page itself */
  function drawPaper(i, r) {
    const T = x(), rtl = getLang() === 'ar';
    const body = rtl ? 'Cairo' : `"Albert Sans", ${CJK}`, disp = rtl ? 'Cairo' : `Marcellus, ${CJK}`;
    const M = 84;
    ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
    ctx.direction = rtl ? 'rtl' : 'ltr';
    const rect = (a, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(rtl ? W - a - w : a, y, w, h); };
    const text = (s, a, y, { size = 24, weight = 400, color = '#0d1730', font = body, end = false, max } = {}) => {
      ctx.font = `${weight} ${size}px ${font}, Arial, sans-serif`;
      ctx.fillStyle = color;
      ctx.textAlign = rtl !== end ? 'right' : 'left';
      let str = String(s);
      if (max) while (str.length > 1 && ctx.measureText(str).width > max) str = `${str.replace(/…$/, '').slice(0, -1).trimEnd()}…`;
      ctx.fillText(str, rtl ? W - a : a, y);
    };
    const wrap = (s, a, y, max, lines, o) => {
      ctx.font = `${o.weight ?? 400} ${o.size}px ${body}, Arial, sans-serif`;
      const out = [];
      for (const para of s.split('\n')) {
        let cur = '';
        // Chinese has no spaces: a line may break after any character, but not before closing punctuation
        for (const word of para.match(/[\u3000-\u9fff\uff00-\uffef][\uff0c\u3002\u3001\uff1b\uff1a\uff09\u201d]*\s*|[^\s\u3000-\u9fff\uff00-\uffef]+\s*/g) ?? []) {
          const next = cur + word;
          if (cur && ctx.measureText(next.trimEnd()).width > max) { out.push(cur.trimEnd()); cur = word; } else cur = next;
        }
        out.push(cur.trimEnd());
      }
      const show = out.slice(0, lines);
      if (out.length > lines) show[lines - 1] += ' …';
      show.forEach((l, k) => text(l, a, y + k * o.size * 1.45, { ...o, max }));
      return y + show.length * o.size * 1.45;
    };

    ctx.fillStyle = '#fffdf7';
    ctx.fillRect(0, 0, W, H);
    rect(0, 0, W, 214, '#050a1a');
    rect(0, 214, W, 6, '#d9b248');
    if (logo.complete && logo.naturalWidth) ctx.drawImage(logo, rtl ? W - M - 232 : M, 50, 232, 110);
    text('LA PORTE DE LA SOIE COMMERCE', M + 258, 98, { size: 27, color: '#d9b248', font: 'Marcellus' });
    text('SARL AU, Casablanca', M + 258, 134, { size: 21, color: '#dfe3ee' });
    text(T.doc, W - M, 98, { size: 36, color: '#f5efe1', font: disp, weight: rtl ? 700 : 400, end: true });
    text(ref, W - M, 134, { size: 21, color: '#dfe3ee', end: true });

    const head = (s, y) => { text(s, M, y, { size: 29, font: disp, weight: rtl ? 700 : 400 }); rect(M, y + 16, W - 2 * M, 2, '#d9b248'); };
    const row = (k, v, y, a = M, max = 330) => { text(k, a, y, { size: 21, color: '#5a6379' }); text(v, a + 190, y, { size: 22, weight: 600, max }); };
    const R = W / 2 + 14;

    row(T.client, i.name || '—', 278);
    row(T.city, i.city || '—', 316);
    row(T.date, new Intl.DateTimeFormat(LOCALE[getLang()], { dateStyle: 'long' }).format(now), 278, R);
    row(T.phone, i.phone ? `\u2066${i.phone}\u2069` : '—', 316, R);

    head(T.request, 396);
    let y = 456;
    row(T['s.sector'], sectorName(i.sector), y, M, W - 2 * M - 190); y += 40;
    row(T['s.hub'], hubName(i.hub), y);
    row(T['s.qty'].replace(/\s*[(\uff08].*/, ''), `${num(i.qty)} ${T.pieces}`, y, R); y += 40;
    if (i.unitPrice > 0) { text(T.clientPrice, M, y, { size: 21, color: '#5a6379' }); text(`${num(i.unitPrice, 2)} MAD`, W - M, y, { size: 22, weight: 600, end: true }); y += 40; }
    if (i.details) y = wrap(i.details, M, y + 4, W - 2 * M, 5, { size: 21 });

    y += 54;
    head(T.logistics, y); y += 60;
    row(T['s.mode'], modeName(r), y); row(T['s.time'], r.mode === 'none' ? T.days.none : delay(r, i), y, R); y += 40;
    row(T.route, r.mode === 'none' ? T.noTransport : `${hubName(i.hub)} ${rtl ? '←' : '→'} ${portName(i)}`, y); row(T.cartons, `${num(r.cartons)} (${num(i.perCarton)} ${T.perCarton})`, y, R); y += 40;
    row(T['s.vol'], `${num(r.m3, 2)} m³`, y); row(T['s.weight'], `${num(r.kg)} kg`, y, R); y += 40;
    row(T.carton, `\u2066${num(i.l)} × ${num(i.w)} × ${num(i.h)} cm, ${num(i.kgCarton, i.kgCarton % 1 ? 1 : 0)} kg\u2069`, y);

    y += 70;
    head(T.estimate, y);
    text(T.amount, W - M, y, { size: 21, color: '#5a6379', end: true });
    y += 24;
    const money = (v) => (v == null ? T.confirm : num(v, 2));
    const items = [
      [T.goods, money(r.goods), r.goods == null],
      ...(r.mode === 'none' ? [] : [[`${T.freight}, ${modeName(r)}`, money(r.freight), r.freight == null]]),
      [T.fee, money(r.fee), r.fee == null],
      [T.inspection, money(r.inspection), r.inspection == null],
      [T.duty, T.confirm, true]
    ];
    items.forEach(([k, v, soft], n) => {
      if (n % 2 === 0) rect(M, y, W - 2 * M, 50, '#f5efe1');
      text(k, M + 16, y + 33, { size: 22, max: 720 });
      text(v, W - M - 16, y + 33, { size: 22, weight: 600, color: soft ? '#7d5e0f' : '#0d1730', end: true });
      y += 50;
    });
    rect(M, y + 8, W - 2 * M, 66, '#0d1730');
    text(r.complete || r.total == null ? T.total : T.partial, M + 16, y + 50, { size: 25, weight: 600, color: '#f5efe1' });
    text(r.total == null ? T.confirm : `${num(r.total, 2)} MAD`, W - M - 16, y + 50, { size: 29, weight: 700, color: '#d9b248', end: true });
    y += 118;
    wrap(T.note, M, y, W - 2 * M, 4, { size: 18, color: '#44506b' });

    rect(M, H - 96, W - 2 * M, 1, '#a89c7f');
    text('\u2066+212 6 88 57 18 26   stafoux321@gmail.com   laportedelasoie.casa\u2069', M, H - 60, { size: 19, color: '#44506b' });
    const legal = [societe.ice && `ICE ${societe.ice}`, societe.rc && `RC ${societe.rc}`].filter(Boolean).join('   ');
    if (legal) text(legal, W - M, H - 60, { size: 19, color: '#44506b', end: true });
  }

  let state = null, queued = false;
  function render() {
    queued = false;
    const i = read(), r = compute(i, tarifs);
    state = { i, r };
    $('outVol').textContent = `${num(r.m3, 2)} m³`;
    $('outKg').textContent = `${num(r.kg)} kg`;
    $('outMode').textContent = modeName(r);
    $('outTime').textContent = delay(r, i);
    drawBox(r);
    drawPaper(i, r);
  }
  function refresh() { if (!queued) { queued = true; requestAnimationFrame(render); } }

  async function pdf() {
    await fonts();
    render();
    const jpeg = await new Promise((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no(new Error('canvas export failed'))), 'image/jpeg', 0.9));
    return jpegToPdf(new Uint8Array(await jpeg.arrayBuffer()), canvas.width, canvas.height);
  }
  function save(blob) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `devis-${ref}.pdf`;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  }
  function copyNow(text) {
    const area = Object.assign(document.createElement('textarea'), { value: text });
    area.style.cssText = 'position:fixed;top:0;opacity:0';
    document.body.append(area);
    area.select();
    const ok = document.execCommand('copy');
    area.remove();
    return ok;
  }
  function summary() {
    const { i, r } = state, T = x();
    return [
      'Salam La Porte de la Soie Commerce,',
      `• ${T.ref} : ${ref}`,
      `• ${T.client} : ${i.name}, ${i.city}${i.phone ? `, ${i.phone}` : ''}`,
      `• ${T['s.sector']} : ${sectorName(i.sector)}`,
      `• ${T.request} : ${num(i.qty)} ${T.pieces}${i.details ? `, ${i.details}` : ''}`,
      `• ${T.logistics} : ${modeName(r)}, ${num(r.m3, 2)} m³, ${num(r.kg)} kg`,
      r.mode === 'none' ? '' : `• ${T.route} : ${hubName(i.hub)} → ${portName(i)}`
    ].filter(Boolean).join('\n');
  }
  const say = (msg, showText) => { $('sent').hidden = false; $('sentMsg').textContent = msg; $('sentText').hidden = !showText; };

  form.addEventListener('input', refresh);
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const send = e.submitter?.id === 'simSend';
    render();
    const text = summary();
    $('sentText').value = text;
    // Copy first: the page loses focus, and with it clipboard access, once WhatsApp's tab opens
    const copied = send && copyNow(text);
    const tab = send ? window.open('', '_blank') : null; // opened during the click so the browser allows it
    try { save(await pdf()); } catch (err) {
      console.error(err);
      tab?.close();
      say(x().failed, false);
      return;
    }
    say(send ? (copied ? x().sent : x().noCopy) : x().done, send && !copied);
    $('sentWa').hidden = !send;
    if (tab) { tab.opener = null; tab.location.href = WA; }
  });

  const fonts = () => Promise.all((getLang() === 'ar' ? ['400 20px Cairo', '700 20px Cairo'] : ['400 20px "Albert Sans"', '600 20px "Albert Sans"', '700 20px "Albert Sans"'])
    .concat('400 20px Marcellus').map((f) => document.fonts.load(f, 'Aéع'))).catch(() => {});

  return {
    refresh() { refresh(); fonts().then(refresh); },
    prefill({ sector, hub, details }) {
      if (sector) $('sSector').value = sector;
      if (hub) $('sHub').value = hub;
      if (details) $('fDesc').value = details;
      refresh();
      $('cotation').scrollIntoView();
      $('sQty').focus({ preventScroll: true });
    }
  };
}
