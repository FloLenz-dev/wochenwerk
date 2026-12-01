'use strict';
/* =====================================================================
   Planner – Kanban mit Wochen-Sprints, Wiederholungen & Drag-Dock
   ===================================================================== */

/* ---------- Helfer ---------- */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = n => String(n).padStart(2, '0');
const clone = o => JSON.parse(JSON.stringify(o));

const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseYmd = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const todayStr = () => ymd(new Date());
function mondayOf(d) { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; }
function isoWeek(d) {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - day);
  const y = t.getUTCFullYear();
  return { y, w: Math.ceil(((t - Date.UTC(y, 0, 1)) / 864e5 + 1) / 7) };
}
const weekKey = d => { const { y, w } = isoWeek(d); return `${y}-W${pad(w)}`; };

const MONTHS = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];
const WD = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
const WD_LONG = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];
const PRIO = ['Keine', 'Niedrig', 'Mittel', 'Hoch'];

function rangeLabel(start, short) {
  const s = parseYmd(start), e = addDays(s, 6);
  const base = s.getMonth() === e.getMonth()
    ? `${s.getDate()}.–${e.getDate()}. ${MONTHS[e.getMonth()]}`
    : `${s.getDate()}. ${MONTHS[s.getMonth()]} – ${e.getDate()}. ${MONTHS[e.getMonth()]}`;
  return short ? base : `${base} ${e.getFullYear()}`;
}
function dateLabel(s) {
  const d = parseYmd(s);
  return `${WD[(d.getDay() + 6) % 7]}, ${d.getDate()}. ${MONTHS[d.getMonth()]}`;
}
function dueLabel(s) {
  const now = new Date();
  if (s === ymd(now)) return 'Heute';
  if (s === ymd(addDays(now, 1))) return 'Morgen';
  if (s === ymd(addDays(now, -1))) return 'Gestern';
  return dateLabel(s);
}
const tagHue = t => { let h = 0; for (const ch of t.toLowerCase()) h = (h * 31 + ch.charCodeAt(0)) % 360; return h; };
const inlineMd = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/`(.+?)`/g, '<code>$1</code>');

const ICON = {
  calendar: '<rect x="3" y="4" width="18" height="18" rx="3"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  inbox: '<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>',
  board: '<rect x="3" y="3" width="5" height="16" rx="1.5"/><rect x="10" y="3" width="5" height="10" rx="1.5"/><rect x="17" y="3" width="4" height="13" rx="1.5"/>',
  repeat: '<path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/>',
  archive: '<rect x="2" y="3" width="20" height="5" rx="1"/><path d="M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8M10 12h4"/>',
  settings: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  more: '<circle cx="5" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="19" cy="12" r="1.2"/>',
  trash: '<path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  list: '<path d="m3 7 2 2 4-4M3 17l2 2 4-4M13 6h8M13 12h8M13 18h8"/>',
  carry: '<path d="m15 10 5 5-5 5"/><path d="M4 4v7a4 4 0 0 0 4 4h12"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  arrow: '<path d="M5 12h14M13 5l7 7-7 7"/>',
  arrowL: '<path d="M19 12H5M11 5l-7 7 7 7"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01"/>',
  chev: '<path d="m9 18 6-6-6-6"/>',
  edit: '<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  next: '<path d="M5 12h12M13 6l6 6-6 6"/><path d="M3 5v14"/>',
  undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>',
  download: '<path d="M12 3v12M7 10l5 5 5-5M5 21h14"/>',
  upload: '<path d="M12 21V9M7 14l5-5 5 5M5 3h14"/>',
  flag: '<path d="M4 22V4M4 4h13l-2 4 2 4H4"/>',
  note: '<path d="M15 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V9z"/><path d="M15 3v6h6M7 13h10M7 17h6"/>',
  valve: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="2.2"/><path d="M12 3.5v6.3M12 14.2v6.3M3.5 12h6.3M14.2 12h6.3"/><circle cx="12" cy="3.5" r=".9"/><circle cx="12" cy="20.5" r=".9"/><circle cx="3.5" cy="12" r=".9"/><circle cx="20.5" cy="12" r=".9"/>',
};
const ic = (n, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICON[n] || ''}</svg>`;

/* ---------- Steampunk-Grafiken ---------- */
function gearPath(cx, cy, teeth, ro, ri, hole) {
  const step = (Math.PI * 2) / teeth;
  let d = '';
  for (let i = 0; i < teeth; i++) {
    const a = i * step;
    [[ri, a], [ro, a + step * 0.12], [ro, a + step * 0.42], [ri, a + step * 0.54]].forEach(([r, t], j) => {
      d += `${i === 0 && j === 0 ? 'M' : 'L'}${(cx + r * Math.cos(t)).toFixed(2)} ${(cy + r * Math.sin(t)).toFixed(2)} `;
    });
  }
  d += 'Z';
  if (hole) d += ` M${cx + hole} ${cy} A${hole} ${hole} 0 1 0 ${cx - hole} ${cy} A${hole} ${hole} 0 1 0 ${cx + hole} ${cy}Z`;
  return d;
}
const gearSvg = (cls = '', teeth = 10) => `<svg class="${cls}" viewBox="0 0 100 100" fill="currentColor"><path fill-rule="evenodd" d="${gearPath(50, 50, teeth, 49, 39, 15)}"/></svg>`;

/** Manometer: Messing-Fassung mit Schrauben, Papier-Zifferblatt, Zählwerk */
function gauge(pct) {
  const f = n => n.toFixed(2);
  const ang = v => -135 + (270 * v) / 100;                       // Grad, im Uhrzeigersinn ab 12 Uhr
  const P = (deg, r, cx = 50, cy = 50) => { const t = (deg * Math.PI) / 180; return [cx + r * Math.sin(t), cy - r * Math.cos(t)]; };
  const arc = (v1, v2, r) => {
    const [x1, y1] = P(ang(v1), r), [x2, y2] = P(ang(v2), r);
    return `M${f(x1)} ${f(y1)} A${r} ${r} 0 ${ang(v2) - ang(v1) > 180 ? 1 : 0} 1 ${f(x2)} ${f(y2)}`;
  };
  let ticks = '', nums = '';
  for (let v = 0; v <= 100; v += 2.5) {
    const major = v % 25 === 0, mid = v % 5 === 0;
    const [x1, y1] = P(ang(v), major ? 28.5 : mid ? 31.5 : 33.5), [x2, y2] = P(ang(v), 36);
    ticks += `<line x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}" stroke="#2b2117" stroke-width="${major ? 1.7 : mid ? 0.8 : 0.45}"/>`;
    if (major) {
      const [x, y] = P(ang(v), 21.5);
      nums += `<text x="${f(x)}" y="${f(y + 2.4)}" text-anchor="middle">${v}</text>`;
    }
  }
  const rivets = Array.from({ length: 12 }, (_, i) => {
    const [x, y] = P(i * 30 + 15, 45.2);
    return `<circle cx="${f(x)}" cy="${f(y)}" r="1.5" fill="url(#gRivet)" stroke="#3a250c" stroke-width=".35"/>`;
  }).join('');
  const digits = String(Math.round(pct)).padStart(3, '0').split('');
  const a = f(ang(Math.max(0, Math.min(100, pct))));
  // Dezente Belohnung: je mehr erledigt, desto gepflegter das Instrument
  const p = Math.max(0, Math.min(1, pct / 100)), full = pct >= 100;
  const rust = (1 - 0.85 * p).toFixed(2), stain = (0.7 - 0.45 * p).toFixed(2), shine = (0.08 + 0.5 * p).toFixed(2);
  return `<svg class="gauge${full ? ' full' : ''}" viewBox="0 -16 100 120" aria-hidden="true">
    <defs>
      <linearGradient id="gBrass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f3d38f"/><stop offset=".4" stop-color="#c9973f"/><stop offset=".75" stop-color="#8a5f22"/><stop offset="1" stop-color="#4f3410"/></linearGradient>
      <linearGradient id="gBrass2" x1="1" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#e6bf74"/><stop offset=".5" stop-color="#9d6c28"/><stop offset="1" stop-color="#4f3410"/></linearGradient>
      <linearGradient id="gCopper" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#3e1d0c"/><stop offset=".35" stop-color="#c0743f"/><stop offset=".5" stop-color="#eeac7e"/><stop offset="1" stop-color="#4a2410"/></linearGradient>
      <radialGradient id="gRivet" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff0c0"/><stop offset=".45" stop-color="#b98a3a"/><stop offset="1" stop-color="#3a250c"/></radialGradient>
      <radialGradient id="gFace" cx=".45" cy=".38" r=".72"><stop offset="0" stop-color="#f7edd3"/><stop offset=".7" stop-color="#e2cfa4"/><stop offset="1" stop-color="#b99c68"/></radialGradient>
      <radialGradient id="gGlass" cx=".32" cy=".22" r=".75"><stop offset="0" stop-color="#fff" stop-opacity=".38"/><stop offset=".35" stop-color="#fff" stop-opacity=".06"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
      <filter id="gRustF" x="0" y="0" width="1" height="1"><feTurbulence type="fractalNoise" baseFrequency=".09" numOctaves="3" seed="7"/><feColorMatrix values="0 0 0 0 .55  0 0 0 0 .2  0 0 0 0 .05  0 0 0 3.2 -1.55"/></filter>
      <filter id="gStainF" x="0" y="0" width="1" height="1"><feTurbulence type="fractalNoise" baseFrequency=".05" numOctaves="2" seed="3"/><feColorMatrix values="0 0 0 0 .45  0 0 0 0 .3  0 0 0 0 .12  0 0 0 2 -1.05"/></filter>
      <mask id="gRing"><circle cx="50" cy="50" r="49.5" fill="#fff"/><circle cx="50" cy="50" r="42" fill="#000"/></mask>
      <clipPath id="gFaceClip"><circle cx="50" cy="50" r="41"/></clipPath>
    </defs>

    <!-- Zahnräder hinter dem Gehäuse -->
    <g transform="translate(13 87)"><g class="gspin"><path fill-rule="evenodd" fill="url(#gBrass2)" stroke="#2a1a08" stroke-width=".5" d="${gearPath(0, 0, 11, 12.5, 9.8, 3.2)}"/><circle r="1.6" fill="#2a1a08"/></g></g>
    <g transform="translate(88.5 91)"><g class="gspin r"><path fill-rule="evenodd" fill="url(#gBrass2)" stroke="#2a1a08" stroke-width=".5" d="${gearPath(0, 0, 8, 9, 6.8, 2.4)}"/></g></g>

    <!-- Anschlussstutzen mit Sechskantmutter -->
    <rect x="45" y="-16" width="10" height="9" fill="url(#gCopper)"/>
    <path d="M41 -8h18l2 4-2 4H41l-2-4z" fill="url(#gBrass)" stroke="#3a250c" stroke-width=".5"/>
    <path d="M44.5 -8v8M55.5 -8v8" stroke="#3a250c" stroke-width=".4" opacity=".6"/>

    <!-- Rändelring, Lünette, Nieten, Rost -->
    <path fill="#5a3c14" d="${gearPath(50, 50, 72, 49.8, 48.6)}"/>
    <circle cx="50" cy="50" r="48" fill="url(#gBrass)" stroke="#3a250c" stroke-width=".6"/>
    <circle cx="50" cy="50" r="43.6" fill="none" stroke="url(#gBrass2)" stroke-width="1.6"/>
    <rect x="0" y="0" width="100" height="100" filter="url(#gRustF)" mask="url(#gRing)" opacity="${rust}"/>
    <circle cx="50" cy="50" r="49.5" fill="#1a0f05" opacity="${(0.32 * (1 - p)).toFixed(2)}" mask="url(#gRing)"/>
    <path d="M14 30 A40 40 0 0 1 40 7.5" fill="none" stroke="#fff6da" stroke-opacity="${shine}" stroke-width="1.6" stroke-linecap="round"/>
    ${rivets}
    <circle cx="50" cy="50" r="42.4" fill="#1d140b"/>

    <!-- Zifferblatt -->
    <circle cx="50" cy="50" r="41" fill="url(#gFace)"/>
    <rect x="9" y="9" width="82" height="82" filter="url(#gStainF)" clip-path="url(#gFaceClip)" opacity="${stain}"/>
    <circle cx="50" cy="50" r="39.4" fill="none" stroke="#2b2117" stroke-width=".35"/>
    <path d="${arc(0, 15, 34.3)}" fill="none" stroke="#9c2e1c" stroke-width="3.8"/>
    <path d="${arc(15, 80, 35.4)}" fill="none" stroke="#2b2117" stroke-width=".45"/>
    <path d="${arc(80, 100, 34.3)}" fill="none" stroke="${full ? '#3f8f6f' : '#2f6b55'}" stroke-width="3.8"/>
    ${full ? `<circle cx="50" cy="50" r="40.6" fill="none" stroke="#ffe3a0" stroke-opacity=".55" stroke-width=".8"/>` : ''}
    ${ticks}
    <g font-family="Baskerville Old Face, Palatino Linotype, Georgia, serif" font-size="7.4" fill="#211810">${nums}</g>
    <text x="50" y="35.5" text-anchor="middle" font-family="Copperplate Gothic Light, Georgia, serif" font-size="3.4" letter-spacing=".6" fill="#5a4630">WOCHENWERK</text>
    <text x="50" y="39.6" text-anchor="middle" font-family="Georgia, serif" font-size="2.6" font-style="italic" fill="#7a6447">Patent-Dampfmesser</text>

    <!-- Zählwerk -->
    <rect x="38.4" y="68.6" width="23.2" height="10.2" rx="1" fill="url(#gBrass)" stroke="#3a250c" stroke-width=".5"/>
    ${digits.map((d, i) => `<rect x="${39.6 + i * 7.2}" y="69.7" width="6.4" height="8" fill="${i === 2 ? '#e9dcc0' : '#120c06'}"/><text x="${42.8 + i * 7.2}" y="76.3" text-anchor="middle" font-family="Baskerville Old Face, Georgia, serif" font-size="7" fill="${i === 2 ? '#1a120a' : '#f3e8cf'}">${d}</text>`).join('')}
    <rect x="39.6" y="69.7" width="20.8" height="8" fill="none" stroke="#000" stroke-width=".3" opacity=".5"/>
    <text x="50" y="85.4" text-anchor="middle" font-family="Copperplate Gothic Light, Georgia, serif" font-size="4.4" letter-spacing=".5" fill="#4a3a28">DAMPF %</text>

    <!-- Zeiger, zittert leicht unter Druck -->
    <g transform="translate(50 50)"><g class="shiver"><g transform="rotate(${a})">
      <path d="M0 -36 L2.4 -26 L1 -26 L1.3 -15 A3 3 0 1 1 -1.3 -15 L-1 -26 L-2.4 -26 Z" fill="#1d140b"/>
      <circle cx="0" cy="-17.6" r="2.1" fill="none" stroke="#f3e8cf" stroke-width=".5"/>
      <path d="M-1.4 -12 L1.4 -12 L1.6 9 L-1.6 9 Z" fill="#1d140b"/>
      <circle cx="0" cy="11.5" r="4" fill="#1d140b"/><circle cx="0" cy="11.5" r="1.7" fill="url(#gFace)"/>
    </g></g></g>
    <circle cx="50" cy="50" r="5.2" fill="url(#gBrass)" stroke="#3a250c" stroke-width=".6"/>
    <circle cx="50" cy="50" r="1.6" fill="url(#gRivet)"/>

    <!-- Glas -->
    <circle cx="50" cy="50" r="41" fill="url(#gGlass)"/>
    <path d="M20 34 A33 33 0 0 1 46 15" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="1.8" stroke-linecap="round"/>
  </svg>`;
}

/** Eigenes Maskottchen: Rosie Kupferkessel, Bardame im Korsett mit Mini-Zylinder und Bierkrug */
/** lvl = erreichte Stufe der Woche (0/50/75/90/100) – kleine Extras kommen dazu */
const mascotSvg = (lvl = 0) => `<svg viewBox="0 0 140 140">
  <circle cx="50" cy="56" r="24" fill="#7e2a17"/><circle cx="90" cy="56" r="24" fill="#7e2a17"/>
  <circle cx="70" cy="42" r="27" fill="#7e2a17"/>
  <circle cx="44" cy="80" r="14" fill="#7e2a17"/><circle cx="96" cy="80" r="14" fill="#7e2a17"/>
  <path d="M16 140C18 112 38 98 70 98C102 98 122 112 124 140Z" fill="#eab892"/>
  <rect x="62" y="74" width="16" height="26" fill="#d9a07c"/>
  <path d="M45 124Q57 110 70 121Q83 110 95 124" stroke="#c48a66" stroke-width="1.6" fill="none" stroke-linecap="round"/>
  <path d="M70 121V127" stroke="#c48a66" stroke-width="1.2" stroke-linecap="round"/>
  <path d="M34 140L39 123Q57 112 70 125Q83 112 101 123L106 140Z" fill="#3a1f14" stroke="#c9973f" stroke-width="1.6"/>
  <path d="M66 129L74 133M74 129L66 133M66 135L74 139M74 135L66 139" stroke="#e2b862" stroke-width="1.2"/>
  <path d="M40 104L44 123M100 104L96 123" stroke="#3a1f14" stroke-width="3" stroke-linecap="round"/>
  <path d="M61 88Q70 93 79 88" stroke="#2a1d12" stroke-width="3.2" fill="none" stroke-linecap="round"/>
  <g transform="translate(70 95)" fill="#c9973f"><path d="${gearPath(0, 0, 8, 3.6, 2.6, 1)}" fill-rule="evenodd"/></g>
  <ellipse cx="70" cy="60" rx="17" ry="20" fill="#eab892"/>
  <path d="M52 56Q55 36 72 38Q89 38 89 58Q83 46 72 48Q61 46 52 56Z" fill="#7e2a17"/>
  <circle cx="53" cy="68" r="5" fill="#7e2a17"/><circle cx="87" cy="68" r="5" fill="#7e2a17"/>
  <path d="M59 53Q63 51 66 53M74 53Q78 51 82 53" stroke="#5a1f10" stroke-width="1.3" fill="none" stroke-linecap="round"/>
  <ellipse cx="63" cy="60" rx="2.6" ry="3" fill="#2a1d12"/><circle cx="62.2" cy="59" r=".8" fill="#fff"/>
  <path d="M59.5 56.8L58 55.2M61.5 56L60.8 54.2M63.6 55.8V54" stroke="#2a1d12" stroke-width=".9" stroke-linecap="round"/>
  <path d="M74 60Q78 63 82 60" stroke="#2a1d12" stroke-width="1.8" fill="none" stroke-linecap="round"/>
  <path d="M82 60L84 58.6M80.5 61.6L82 63" stroke="#2a1d12" stroke-width=".9" stroke-linecap="round"/>
  <circle cx="60" cy="67" r="3.6" fill="#e07a6a" opacity=".45"/><circle cx="82" cy="67" r="3.6" fill="#e07a6a" opacity=".45"/>
  <path d="M64 72Q67 70 70 71.4Q73 70 76 72Q70 77 64 72Z" fill="#b3243a"/>
  <circle cx="78.5" cy="70" r=".8" fill="#5a1f10"/>
  <g transform="rotate(-14 82 32)">
    <rect x="72" y="16" width="22" height="16" rx="2" fill="#2a1d12" stroke="#c9973f" stroke-width="1.2"/>
    <rect x="72" y="26" width="22" height="3.5" fill="#8a3a2a"/>
    <rect x="65" y="31" width="36" height="4" rx="2" fill="#2a1d12" stroke="#c9973f" stroke-width="1.2"/>
    <circle cx="78" cy="25.5" r="3.6" fill="#d9a441" stroke="#c9973f" stroke-width="1.4"/>
    <circle cx="87" cy="25.5" r="3.6" fill="#d9a441" stroke="#c9973f" stroke-width="1.4"/>
  </g>
  <g class="krug"${lvl >= 90 ? ' transform="translate(-4 -17) rotate(-16 111 121)"' : ''}>
    <rect x="101" y="108" width="20" height="26" rx="3" fill="#d9a441" stroke="#8d6424" stroke-width="1.4"/>
    <path d="M121 114Q129 114 129 121Q129 128 121 128" fill="none" stroke="#8d6424" stroke-width="3"/>
    <path d="M105 113V130M111 113V130M117 113V130" stroke="#f0cd84" stroke-width="1" opacity=".6"/>
    <circle cx="104" cy="107" r="4.5" fill="#fff3dc"/><circle cx="111" cy="105" r="5.5" fill="#fff3dc"/><circle cx="118" cy="107" r="4.5" fill="#fff3dc"/>
  </g>
  ${lvl >= 50 ? `<g transform="rotate(-14 82 32)" fill="#fffbe8"><circle cx="76.6" cy="24.2" r="1.1"/><circle cx="85.6" cy="24.2" r="1.1"/></g>` : ''}
  ${lvl >= 75 ? `<g transform="rotate(-14 82 32)"><path d="M66.6 31.8l-3.4 1.6 2.9.7z" fill="#3f6b3a"/><circle cx="70" cy="29.4" r="3.6" fill="#b3243a" stroke="#6e1020" stroke-width=".6"/><path d="M68.4 29.4a1.6 1.6 0 1 1 1.6 1.6" fill="none" stroke="#6e1020" stroke-width=".6"/></g>` : ''}
  ${lvl >= 100 ? `<path d="M49.5 119.5l2.5 6.5 2.5-6.5z" fill="#9c2e1c"/><circle cx="52" cy="128.6" r="3.5" fill="#e8b84a" stroke="#6b4a10" stroke-width=".7"/><circle cx="52" cy="128.6" r="1.6" fill="none" stroke="#fff0c0" stroke-width=".5"/>
  <g fill="#fff3c4" class="twinkle"><path transform="translate(123 90)" d="M0-4L1-1L4 0L1 1L0 4L-1 1L-4 0L-1-1Z"/><path transform="translate(99 93) scale(.7)" d="M0-4L1-1L4 0L1 1L0 4L-1 1L-4 0L-1-1Z"/></g>` : ''}
</svg>`;

/* ---------- Zustand ---------- */
let S = null;
const undoStack = [];
const ui = { filter: '', dayFilter: null, composer: null, hoverCard: null, archiveOpen: false, lastWeek: null, lastDay: null };
let drag = null;
let renderPending = false;
let modalState = null;
const API = 'api/state';
let serverMode = location.protocol.startsWith('http');
let saveTimer = null;

function freshState() {
  return {
    version: 1,
    settings: { lanes: ['Offen', 'Heute', 'Morgen', 'Erledigt'], rollover: true, skipRecurringRollover: true, planAhead: true, accent: 'brass', mascot: true, sort: 'custom' },
    boards: [], cards: {}, recurring: [], notes: [], activeBoard: null, dayLanes: 2,
  };
}

/* ---------- Laden & Speichern ---------- */
async function load() {
  let data = null;
  if (serverMode) {
    try {
      const r = await fetch(API, { cache: 'no-store' });
      if (r.ok) { const t = await r.text(); if (t.trim()) data = JSON.parse(t); } else serverMode = false;
    } catch { serverMode = false; }
  }
  let local = null;
  try { local = JSON.parse(localStorage.getItem('planner-state') || 'null'); } catch { local = null; }
  let pending = false;
  if (!data) data = local;
  else if (local && local.version && (local.savedAt || 0) > (data.savedAt || 0)) { data = local; pending = true; }
  if (data && data.version) { S = data; normalize(); if (pending) setTimeout(save, 0); return false; }
  seed();
  return true;
}

function normalize() {
  const f = freshState();
  S.settings = { ...f.settings, ...(S.settings || {}) };
  S.boards ||= []; S.cards ||= {}; S.recurring ||= []; S.notes ||= [];
  if (!backlog()) S.boards.unshift(createBoard('backlog', 'Backlog', {}, false));
  ensurePool();
  for (const c of Object.values(S.cards)) {
    let b = board(c.boardId);
    if (!b) { b = backlog(); c.boardId = b.id; }
    if (!b.lanes.some(l => l.id === c.laneId)) c.laneId = b.lanes[0].id;
    c.tags ||= []; c.checklist ||= [];
  }
  migrateDayLanes();
}

/** Einmalig: „In Arbeit“ wird zu „Heute“ + „Morgen“ (Vorgabe, laufende Sprints, Spalten der Regeln).
 *  Stand 1 hatte „Morgen“ vor „Heute“ – Stand 2 dreht das um */
function migrateDayLanes() {
  if (S.dayLanes === 2) return;
  const lc = n => n.trim().toLowerCase();
  if (!S.dayLanes) {
    const i = S.settings.lanes.findIndex(n => lc(n) === 'in arbeit');
    if (i >= 0) {
      S.settings.lanes.splice(i, 1, 'Heute', 'Morgen');
      for (const t of S.recurring) if ((t.lane || 0) > i) t.lane = (t.lane || 0) + 1;
    }
    for (const b of S.boards) {
      if (b.type !== 'sprint' || b.archived || dayLane(b, 'heute') || dayLane(b, 'morgen')) continue;
      const l = b.lanes.find(x => lc(x.name) === 'in arbeit');
      if (!l) continue;
      l.name = 'Heute';
      b.lanes.splice(b.lanes.indexOf(l) + 1, 0, { id: uid(), name: 'Morgen', done: false });
    }
  } else {
    const sl = S.settings.lanes, h = sl.findIndex(n => lc(n) === 'heute'), m = sl.findIndex(n => lc(n) === 'morgen');
    if (h >= 0 && m >= 0 && m < h) {
      [sl[m], sl[h]] = [sl[h], sl[m]];
      for (const t of S.recurring) { if (t.lane === m) t.lane = h; else if (t.lane === h) t.lane = m; }
    }
    for (const b of S.boards) {
      const hl = dayLane(b, 'heute'), ml = dayLane(b, 'morgen');
      if (b.archived || !hl || !ml) continue;
      const hi = b.lanes.indexOf(hl), mi = b.lanes.indexOf(ml);
      if (mi < hi) { b.lanes[mi] = hl; b.lanes[hi] = ml; }
    }
  }
  S.dayLanes = 2;
  // Fällige Karten heute schon einmal nach „Heute“ holen
  delete S.dayShifted;
}

function save() {
  setSaveState('saving');
  clearTimeout(saveTimer);
  saveTimer = setTimeout(flush, 350);
}
async function flush() {
  clearTimeout(saveTimer); saveTimer = null;
  S.savedAt = Date.now();
  const json = JSON.stringify(S);
  try { localStorage.setItem('planner-state', json); } catch { /* voll */ }
  if (!serverMode) { setSaveState('local'); return; }
  try {
    const r = await fetch(API, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: json });
    setSaveState(r.ok ? 'ok' : 'error');
  } catch { setSaveState('error'); }
}
// Ist der Server kurz weg, alle 10 s und beim Zurückkehren ins Fenster erneut versuchen
function retrySave() { if (serverMode && saveStateVal === 'error' && !saveTimer) flush(); }
setInterval(retrySave, 10 * 1000);
window.addEventListener('focus', retrySave);
document.addEventListener('visibilitychange', () => { if (!document.hidden) retrySave(); });
window.addEventListener('beforeunload', () => {
  if (saveTimer && serverMode) navigator.sendBeacon(API, new Blob([JSON.stringify(S)], { type: 'application/json' }));
});
let saveStateVal = 'ok';
function setSaveState(s) {
  saveStateVal = s;
  const el = $('#saveState'); if (!el) return;
  el.className = 'save-state ' + s;
  el.lastElementChild.textContent = { ok: 'Gespeichert', saving: 'Speichert…', error: 'Server weg – nur im Browser gesichert', local: 'Lokal (Browser)' }[s];
  el.title = s === 'error' ? 'Der Planner-Server läuft nicht. Starte Planner.vbs neu – deine Änderungen sind im Browser zwischengespeichert und werden dann automatisch übertragen.' : '';
}

function mutate(fn, msg, { undo = true } = {}) {
  const snap = JSON.stringify(S);
  const r = fn();
  undoStack.push(snap);
  if (undoStack.length > 60) undoStack.shift();
  save(); render();
  if (msg) toast(typeof msg === 'function' ? msg(r) : msg, { undo });
  return r;
}
function doUndo() {
  const s = undoStack.pop();
  if (!s) { toast('Nichts zum Rückgängigmachen'); return; }
  S = JSON.parse(s); save(); render(); toast('Rückgängig gemacht');
}

/* ---------- Boards ---------- */
const board = id => S.boards.find(b => b.id === id);
const backlog = () => S.boards.find(b => b.type === 'backlog');
const pool = () => S.boards.find(b => b.type === 'pool');
const isPool = b => b?.type === 'pool';
/** Zweiter Backlog: Karten sind Vorlagen und werden beim Verschieben kopiert */
function ensurePool() {
  if (pool()) return pool();
  const b = createBoard('pool', 'Wiederholbar');
  b.lanes = [{ id: uid(), name: 'Vorlagen', done: false }];
  return b;
}
const sprintFor = wk => S.boards.find(b => b.type === 'sprint' && b.week === wk);
/** Stichtag für die Sprint-Logik. Ist die laufende Woche vorzeitig abgeschlossen (S.closedWeek), gilt schon der nächste Montag */
const planDate = () => { const n = new Date(); return S.closedWeek === weekKey(n) ? addDays(mondayOf(n), 7) : n; };
const thisMonday = () => mondayOf(planDate());
const currentSprint = () => sprintFor(weekKey(planDate()));
const activeSprints = () => S.boards.filter(b => b.type === 'sprint' && !b.archived).sort((a, b) => a.start.localeCompare(b.start));
const makeLanes = names => names.map((n, i) => ({ id: uid(), name: n, done: i === names.length - 1 && names.length > 1 }));

function createBoard(type, name, extra = {}, push = true) {
  const names = S.settings.lanes?.length ? S.settings.lanes : freshState().settings.lanes;
  const b = { id: uid(), type, name, lanes: makeLanes(names), created: Date.now(), ...extra };
  if (push) S.boards.push(b);
  return b;
}
function ensureSprint(monday) {
  const wk = weekKey(monday);
  let b = sprintFor(wk);
  if (b) { if (b.archived && b.start >= ymd(thisMonday())) b.archived = false; return b; }
  b = createBoard('sprint', `KW ${isoWeek(monday).w}`, { week: wk, start: ymd(monday), goal: '' });
  generateRecurring(b);
  return b;
}
function nextFreeMonday() {
  let m = addDays(thisMonday(), 7);
  while (sprintFor(weekKey(m))) m = addDays(m, 7);
  return m;
}

/** Automatik: aktuellen Sprint anlegen, alte archivieren & Unerledigtes übernehmen */
function ensureSprints() {
  const mon = thisMonday();
  let started = null;
  let cur = currentSprint();
  if (!cur) { cur = ensureSprint(mon); started = cur; }
  let moved = 0;
  const rolled = [];
  for (const b of S.boards) {
    if (b.type !== 'sprint' || b.start >= cur.start || b.rolled) continue;
    if (!b.result) {
      const cs = cardsOf(b.id), dn = cs.filter(isDone);
      b.result = { done: dn.length, total: cs.length, pct: cs.length ? Math.round((dn.length / cs.length) * 100) : 0, best: bestDay(b, dn), carried: 0 };
    }
    if (S.settings.rollover) {
      for (const c of cardsOf(b.id)) {
        if (isDone(c)) continue;
        if (c.recurringId && S.settings.skipRecurringRollover) continue;
        moveCardTo(c, cur.id);
        c.carried = (c.carried || 0) + 1;
        moved++; b.result.carried++;
      }
    }
    b.rolled = true; b.archived = true;
    rolled.push(b);
  }
  if (S.settings.planAhead) ensureSprint(addDays(mon, 7));
  let generated = 0;
  for (const b of activeSprints()) generated += generateRecurring(b);
  return { started, moved, generated, rolled };
}

/* ---------- Karten ---------- */
const cardsOf = bid => Object.values(S.cards).filter(c => c.boardId === bid);
const laneCards = (bid, lid) => Object.values(S.cards).filter(c => c.boardId === bid && c.laneId === lid).sort((a, b) => a.order - b.order);
/** Sortierung „nach Fälligkeit“ – nur Anzeige, die eigene Reihenfolge (order) bleibt unangetastet */
const sortsByDue = (b, l) => S.settings.sort === 'due' && !l.done && !isPool(b);
const dueRank = c => c.due || '9999-99-99';
function laneView(b, l) {
  const list = laneCards(b.id, l.id);
  if (!sortsByDue(b, l)) return list;
  return list.sort((x, y) => dueRank(x).localeCompare(dueRank(y)) || (y.prio || 0) - (x.prio || 0) || x.order - y.order);
}
function setSort(mode) {
  if (S.settings.sort === mode) return;
  mutate(() => { S.settings.sort = mode; }, mode === 'due' ? 'Nach Fälligkeit sortiert – deine eigene Reihenfolge bleibt gespeichert' : 'Eigene Reihenfolge wiederhergestellt', { undo: false });
}
const sortHint = () => toast('Nach Fälligkeit sortiert – zum Umsortieren auf „Eigene“ umschalten');
const laneOf = c => board(c.boardId)?.lanes.find(l => l.id === c.laneId);
const isDone = c => !!laneOf(c)?.done;
const doneLane = b => b.lanes.find(l => l.done);
/** Spalten „Heute“/„Morgen“ werden am Namen erkannt, damit Umbenennen sie bewusst abschaltet */
const dayLane = (b, name) => b.lanes.find(l => !l.done && l.name.trim().toLowerCase() === name);

/** Neuer Tag (echtes Datum, nicht planDate): alles, was heute oder früher fällig ist, rückt nach „Heute“.
 *  „Morgen“ rückt bewusst nicht automatisch nach. Nur einmal pro Tag – wer eine Karte danach zurückschiebt, behält sie dort */
function shiftDayLanes() {
  const today = todayStr();
  if (S.dayShifted === today) return 0;
  S.dayShifted = today;
  let n = 0;
  for (const b of S.boards) {
    if (b.archived || isPool(b)) continue;
    const h = dayLane(b, 'heute');
    if (!h) continue;
    for (const l of b.lanes) {
      if (l === h || l.done) continue;
      for (const c of laneCards(b.id, l.id)) if (c.due && c.due <= today) { moveCardTo(c, b.id, h.id); n++; }
    }
  }
  return n;
}

function addCard(f, atTop = false) {
  const c = {
    id: uid(), boardId: f.boardId, laneId: f.laneId, title: f.title, desc: f.desc || '', tags: f.tags || [],
    prio: f.prio || 0, due: f.due || '', checklist: f.checklist || [], recurringId: f.recurringId || null,
    carried: 0, created: Date.now(), order: 0,
  };
  const list = laneCards(c.boardId, c.laneId);
  c.order = atTop ? (list.length ? list[0].order - 1 : 0) : (list.length ? list[list.length - 1].order + 1 : 0);
  S.cards[c.id] = c;
  return c;
}

function moveCardTo(c, boardId, laneId = null, index = null) {
  const tb = board(boardId); if (!tb) return;
  if (!laneId || !tb.lanes.some(l => l.id === laneId)) {
    const src = laneOf(c);
    const match = src && tb.lanes.find(l => l.name.toLowerCase() === src.name.toLowerCase());
    laneId = (match || tb.lanes[0]).id;
  }
  c.boardId = boardId; c.laneId = laneId;
  const list = laneCards(boardId, laneId).filter(x => x !== c);
  if (index == null || index > list.length) index = list.length;
  list.splice(index, 0, c);
  list.forEach((x, i) => { x.order = i; });
  const l = tb.lanes.find(x => x.id === laneId);
  if (l.done) { if (!c.doneAt) ui.justDone = c.id; c.doneAt ||= Date.now(); } else c.doneAt = null;
}

/** Kopie einer Vorlage aus „Wiederholbar“ anlegen – das Original bleibt */
function copyFromPool(c, boardId, laneId = null, index = null) {
  const n = { ...clone(c), id: uid(), created: Date.now(), carried: 0, doneAt: null, prevLaneId: null, recurringId: null, fromTemplate: c.id };
  delete n.uses; delete n.lastUsed;
  n.checklist = (n.checklist || []).map(x => ({ ...x, d: false }));
  S.cards[n.id] = n;
  moveCardTo(n, boardId, laneId, index);
  c.uses = (c.uses || 0) + 1;
  c.lastUsed = Date.now();
  return n;
}
/** Verschieben – oder kopieren, wenn die Karte aus „Wiederholbar“ kommt */
function sendCard(c, boardId, laneId = null, index = null) {
  if (isPool(board(c.boardId)) && c.boardId !== boardId) return copyFromPool(c, boardId, laneId, index);
  moveCardTo(c, boardId, laneId, index);
  return c;
}

function toggleDone(c) {
  const b = board(c.boardId);
  if (isPool(b)) return;
  const dl = doneLane(b) || b.lanes[b.lanes.length - 1];
  if (isDone(c)) {
    const back = b.lanes.find(l => l.id === c.prevLaneId && !l.done) || b.lanes.find(l => !l.done) || b.lanes[0];
    moveCardTo(c, b.id, back.id, 0);
  } else {
    c.prevLaneId = c.laneId;
    moveCardTo(c, b.id, dl.id, 0);
  }
}
function duplicateCard(c) {
  const list = laneCards(c.boardId, c.laneId);
  const n = { ...clone(c), id: uid(), created: Date.now(), recurringId: null, carried: 0 };
  S.cards[n.id] = n;
  list.splice(list.indexOf(c) + 1, 0, n);
  list.forEach((x, i) => { x.order = i; });
  return n;
}

function resolveTarget(t) {
  if (t === 'backlog') return backlog();
  if (t === 'current') return ensureSprint(thisMonday());
  if (t === 'next') return ensureSprint(addDays(thisMonday(), 7));
  return board(t);
}
function moveToTarget(id, target) {
  const c = S.cards[id]; if (!c) return;
  const copy = isPool(board(c.boardId));
  mutate(() => { const b = resolveTarget(target); if (b.id !== c.boardId) sendCard(c, b.id); return b; },
    b => `${copy ? 'Kopie von ' : ''}„${short(c.title)}“ → ${b.name}`);
}
function deleteCard(id) {
  const c = S.cards[id]; if (!c) return;
  mutate(() => { delete S.cards[id]; }, `„${short(c.title)}“ gelöscht`);
}
const short = (s, n = 32) => { s = s.replace(/\*\*|`/g, ''); return s.length > n ? s.slice(0, n - 1) + '…' : s; };

/* ---------- Schnelleingabe: #tag !! @fr ---------- */
function parseDueToken(tok, b) {
  tok = tok.toLowerCase().replace(/[.,]$/, (m) => (/\d\.$/.test(tok) ? m : ''));
  const now = new Date();
  if (tok === 'heute') return ymd(now);
  if (tok === 'morgen') return ymd(addDays(now, 1));
  if (tok === 'übermorgen') return ymd(addDays(now, 2));
  const wd = WD_LONG.findIndex(n => tok.length >= 2 && n.toLowerCase().startsWith(tok));
  if (wd >= 0) {
    const base = b.type === 'sprint' ? parseYmd(b.start) : thisMonday();
    let d = addDays(base, wd);
    if (b.type !== 'sprint' && ymd(d) < ymd(now)) d = addDays(d, 7);
    return ymd(d);
  }
  let m = tok.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (m) return tok;
  m = tok.match(/^(\d{1,2})\.(\d{1,2})\.?(\d{2,4})?$/);
  if (m) {
    let y = m[3] ? Number(m[3]) : now.getFullYear();
    if (y < 100) y += 2000;
    let d = new Date(y, Number(m[2]) - 1, Number(m[1]));
    if (!m[3] && ymd(d) < ymd(now)) d = new Date(y + 1, Number(m[2]) - 1, Number(m[1]));
    return ymd(d);
  }
  return null;
}
function parseQuick(text, b) {
  const tags = []; let prio = 0, due = '';
  let title = ' ' + text + ' ';
  title = title.replace(/\s#([\p{L}\p{N}_\-/]+)(?=\s)/gu, (m, t) => { tags.push(t); return ' '; });
  title = title.replace(/\s(!{1,3})(?=\s)/g, (m, e) => { prio = e.length; return ' '; });
  title = title.replace(/\s@(\S+)(?=\s)/g, (m, tok) => { const d = parseDueToken(tok, b); if (d) { due = d; return ' '; } return m; });
  return { title: title.replace(/\s+/g, ' ').trim(), tags, prio, due };
}

/* ---------- Wiederkehrende Tasks ---------- */
function occurrences(t, b) {
  const start = parseYmd(b.start), r = t.rule || {};
  switch (r.type) {
    case 'sprint': return [{ key: b.week, due: r.day ? ymd(addDays(start, r.day - 1)) : '' }];
    case 'weekly': return (r.days || []).map(d => ({ key: `${b.week}:${d}`, due: ymd(addDays(start, d - 1)) }));
    case 'nweeks': {
      const diff = Math.round((start - mondayOf(parseYmd(r.anchor))) / (7 * 864e5));
      if (diff < 0 || diff % (r.n || 1)) return [];
      return [{ key: b.week, due: ymd(addDays(start, (r.day || 1) - 1)) }];
    }
    case 'monthly': {
      const res = [];
      for (let i = 0; i < 7; i++) {
        const d = addDays(start, i);
        const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
        if (d.getDate() === Math.min(r.dom || 1, last)) res.push({ key: ymd(d), due: ymd(d) });
      }
      return res;
    }
  }
  return [];
}
function generateRecurring(b, { fromDate = null, only = null } = {}) {
  let n = 0;
  for (const t of S.recurring) {
    if (!t.active || (only && t.id !== only)) continue;
    t.gen ||= [];
    for (const o of occurrences(t, b)) {
      if (t.gen.includes(o.key)) continue;
      t.gen.push(o.key);
      if (fromDate && o.due && o.due < fromDate) continue;
      const lane = b.lanes[Math.min(t.lane || 0, b.lanes.length - 1)];
      addCard({
        boardId: b.id, laneId: lane.id, title: t.title, desc: t.desc, tags: [...(t.tags || [])], prio: t.prio,
        due: o.due, checklist: (t.checklist || []).map(x => ({ t: x, d: false })), recurringId: t.id,
      });
      n++;
    }
    if (t.gen.length > 400) t.gen = t.gen.slice(-400);
  }
  return n;
}
function ruleText(r) {
  switch (r.type) {
    case 'sprint': return 'Jeden Sprint' + (r.day ? ` · fällig ${WD_LONG[r.day - 1]}` : '');
    case 'weekly': return 'Jede Woche · ' + ([...(r.days || [])].sort().map(d => WD[d - 1]).join(', ') || '–');
    case 'nweeks': return `Alle ${r.n} Wochen · ${WD_LONG[(r.day || 1) - 1]}`;
    case 'monthly': return `Monatlich am ${r.dom}.`;
  }
  return '';
}

/* =====================================================================
   Rendering
   ===================================================================== */
function render() {
  if (drag) { renderPending = true; return; }
  document.documentElement.dataset.accent = S.settings.accent || 'brass';
  checkCheer();
  renderSidebar();
  renderMain();
  ui.justDone = null;
}

const boardIcon = b => ({ backlog: 'inbox', sprint: 'calendar', pool: 'copy' }[b.type] || 'board');

function stats(b) {
  const cs = cardsOf(b.id);
  const done = cs.filter(isDone).length;
  return { total: cs.length, done, open: cs.length - done };
}

/* ---------- Dezente Belohnungen ---------- */
const TIERS = [
  { at: 100, key: 'gold', name: 'Goldene Medaille', rosie: 'Volldampf! Alles erledigt –<br>die Runde geht auf mich.' },
  { at: 90, key: 'gear', name: 'Messing-Zahnrad', rosie: 'Fast geschafft, Schätzchen.<br>Ich zapf schon mal vor.' },
  { at: 75, key: 'brass', name: 'Messing-Niete', rosie: 'Drei Viertel! Der Kessel<br>pfeift schon fröhlich.' },
  { at: 50, key: 'copper', name: 'Kupfer-Niete', rosie: 'Halbzeit, Schätzchen.<br>Läuft wie geschmiert.' },
];
const tierOf = pct => TIERS.find(t => pct >= t.at) || null;
/** Ergebnis eines Sprints. Abgeschlossene Wochen: beim Wochenwechsel gemerkter Stand (danach fehlen die übernommenen Karten) */
function sprintResult(b) {
  if (b.result) return b.result;
  if (b.type !== 'sprint' || b.archived) return null;
  const st = stats(b);
  return st.total ? { done: st.done, total: st.total, pct: Math.round((st.done / st.total) * 100) } : null;
}
function medalSvg(key) {
  const body = {
    copper: '<circle cx="8" cy="8" r="4.6" fill="#b8693a" stroke="#4a2410" stroke-width=".8"/><circle cx="6.6" cy="6.5" r="1.4" fill="#f2b98e" opacity=".85"/>',
    brass: '<circle cx="8" cy="8" r="5" fill="#c9973f" stroke="#4f3410" stroke-width=".8"/><circle cx="6.5" cy="6.4" r="1.5" fill="#fff0c0" opacity=".85"/>',
    gear: `<path fill-rule="evenodd" d="${gearPath(8, 8, 8, 7.2, 5.5, 1.9)}" fill="#d9a441" stroke="#4f3410" stroke-width=".6"/>`,
    gold: '<path d="M5 0h6l-1.6 6.4H6.6z" fill="#9c2e1c"/><path d="M7.3 0h1.4l-.2 6.4h-1z" fill="#e2b862"/><circle cx="8" cy="10.4" r="4.9" fill="#e8b84a" stroke="#6b4a10" stroke-width=".8"/><circle cx="8" cy="10.4" r="2.8" fill="none" stroke="#fff0c0" stroke-width=".6"/>',
  }[key];
  return `<svg class="medal" viewBox="0 0 16 16" aria-hidden="true">${body}</svg>`;
}
function medalHtml(b) {
  const r = sprintResult(b), t = r && tierOf(r.pct);
  return t ? `<span class="medal-wrap" title="${t.name} · ${r.pct} % erledigt">${medalSvg(t.key)}</span>` : '';
}
/** Neue Stufe in der aktuellen Woche erreicht? Dann jubelt Rosie einmal kurz */
function checkCheer() {
  const cur = currentSprint(); if (!cur) return;
  const r = sprintResult(cur), at = (r && tierOf(r.pct)?.at) || 0;
  if (at > (cur.cheered || 0)) { cur.cheered = at; ui.cheer = true; save(); }
}
/** Fleißigster Tag einer Woche anhand der Abhak-Zeitpunkte */
function bestDay(b, doneCards) {
  const n = Array(7).fill(0), start = parseYmd(b.start).getTime();
  for (const c of doneCards) {
    if (!c.doneAt) continue;
    const i = Math.floor((c.doneAt - start) / 864e5);
    if (i >= 0 && i < 7) n[i]++;
  }
  const max = Math.max(...n);
  return max >= 2 ? { d: n.indexOf(max), n: max } : null;
}
function reviewHtml() {
  const b = board(S.review), r = b && b.result;
  if (!r) return '';
  const t = tierOf(r.pct);
  const bits = [
    `<b>${r.done} von ${r.total}</b> Zetteln erledigt (${r.pct} %)`,
    t ? `<span>${medalSvg(t.key)} ${t.name}</span>` : '',
    r.best ? `Fleißigster Tag: ${WD_LONG[r.best.d]} (${r.best.n})` : '',
    r.carried ? `${r.carried} in diese Woche übernommen` : '',
  ].filter(Boolean);
  return `<div class="review"><span class="review-k">Rückblick ${esc(b.name)}</span><span class="review-t">${bits.join('<i>·</i>')}</span>
    <button data-act="review-close" title="Rückblick wegklicken">Abheften</button></div>`;
}

/** Maskottchen mit Tagesstatus. Eigenes Bild: public/mascot.png (oder .gif/.jpg/.webp) */
function mascotHtml() {
  const today = todayStr();
  const live = Object.values(S.cards).filter(c => { const b = board(c.boardId); return b && !b.archived && !isPool(b) && !isDone(c); });
  const dueToday = live.filter(c => c.due === today).length;
  const overdue = live.filter(c => c.due && c.due < today).length;
  const cur = currentSprint(), res = cur && sprintResult(cur), tier = res && tierOf(res.pct);
  const msg = tier
    ? `${tier.rosie}${dueToday || overdue ? `<br>${[dueToday ? `Heute fällig: ${dueToday}` : '', overdue ? `<em>${overdue} überfällig</em>` : ''].filter(Boolean).join(' · ')}` : ''}`
    : dueToday || overdue
    ? `Heute fällig: ${dueToday}<br>${overdue ? `<em>${overdue} überfällig – angeschrieben!</em>` : 'Ran an die Arbeit, Schätzchen.'}`
    : 'Nix fällig, Schätzchen.<br>Noch ein Bier?';
  const cheer = ui.cheer; ui.cheer = false;
  return `<div class="mascot ${cheer ? 'cheer' : ''} ${tier ? 'lvl-' + tier.at : ''}" data-act="mascot" title="Heute fällige Aufgaben anzeigen">
    <div class="mascot-frame">${ui.mascotSrc ? `<img src="${esc(ui.mascotSrc)}" alt="">` : mascotSvg(tier ? tier.at : 0)}</div>
    <div class="mascot-plate"><b>${ui.mascotSrc ? 'Der Aufseher' : 'Rosie Kupferkessel'}</b><span>${msg}</span></div>
  </div>`;
}
async function findMascotImage() {
  for (const f of ['mascot.png', 'mascot.gif', 'mascot.webp', 'mascot.jpg']) {
    const ok = await new Promise(res => { const im = new Image(); im.onload = () => res(true); im.onerror = () => res(false); im.src = f + '?v=' + Date.now(); });
    if (ok) return f;
  }
  return null;
}

function renderSidebar() {
  const now = new Date();
  const curWk = weekKey(planDate());
  const sprints = activeSprints();
  const archived = S.boards.filter(b => b.type === 'sprint' && b.archived).sort((a, b) => b.start.localeCompare(a.start));
  const customs = S.boards.filter(b => b.type === 'custom');
  const item = b => {
    const st = stats(b);
    const icon = boardIcon(b);
    return `<div class="nav-item ${S.activeBoard === b.id && S.view !== 'notes' ? 'active' : ''}" data-open="${b.id}" data-drop="${b.id}">
      <span class="nav-ic">${ic(icon)}</span>
      <span class="nav-label">${esc(b.name)}${b.type === 'sprint' ? `<small>${rangeLabel(b.start, true)}</small>` : ''}</span>
      ${b.type === 'sprint' ? medalHtml(b) : ''}
      ${b.week === curWk ? '<span class="pill">jetzt</span>' : ''}
      <span class="nav-count">${b.type === 'sprint' ? `${st.done}/${st.total}` : st.open || ''}</span>
    </div>`;
  };
  const activeRec = S.recurring.filter(t => t.active).length;
  const stale = staleNotes();
  $('#sidebar').innerHTML = `
    <div class="brand">
      <div class="logo">${gearSvg('', 12)}</div>
      <div><b>Wochenwerk</b><small>KW ${isoWeek(now).w} · ${dateLabel(ymd(now))}</small></div>
    </div>
    <button class="search-btn" data-act="finder">${ic('search')} Suchen… <kbd>Strg K</kbd></button>
    <nav class="nav">
      <div class="nav-sec"><span class="sec-plate">Sprints</span></div>
      ${sprints.map(item).join('')}
      <button class="nav-add" data-act="plan-next">${ic('plus')} KW ${isoWeek(nextFreeMonday()).w} planen</button>
      <div class="nav-sec"><span class="sec-plate">Boards</span><button data-act="new-board" title="Neues Board">${ic('plus')}</button></div>
      ${item(backlog())}
      ${item(pool())}
      ${customs.map(item).join('')}
      <div class="nav-sec"><span class="sec-plate">Zettelkasten</span></div>
      <div class="nav-item ${S.view === 'notes' ? 'active' : ''}" data-act="notes"><span class="nav-ic">${ic('note')}</span><span class="nav-label">Notizen</span>
        ${stale.length ? `<span class="pill ask" title="${stale.length} Notiz${stale.length > 1 ? 'en' : ''} lange nicht bearbeitet – noch gebraucht?">?</span>` : ''}
        <span class="nav-count">${S.notes.length || ''}</span></div>
      <div class="nav-sec"><span class="sec-plate">Automatik</span></div>
      <div class="nav-item" data-act="recurring"><span class="nav-ic">${ic('repeat')}</span><span class="nav-label">Wiederkehrend</span><span class="nav-count">${activeRec || ''}</span></div>
      ${archived.length ? `<div class="nav-sec toggle ${ui.archiveOpen ? 'open' : ''}" data-act="toggle-archive"><span class="sec-plate">Archiv · ${archived.length}</span>${ic('chev', 'chev')}</div>
      ${ui.archiveOpen ? archived.map(item).join('') : ''}` : ''}
    </nav>
    ${S.settings.mascot !== false ? mascotHtml() : ''}
    <div class="side-foot">
      <div class="save-state ${saveStateVal}" id="saveState">${gearSvg('', 8)}<span></span></div>
      <button class="icon-btn" data-act="help" title="Tastenkürzel (?)">${ic('help')}</button>
      <button class="icon-btn" data-act="settings" title="Einstellungen">${ic('settings')}</button>
    </div>`;
  setSaveState(saveStateVal);
}

/** Sprint-Titel „KW 48“ als Messing-Zählwerk, sonst normaler Titel */
function titleHtml(b) {
  const m = b.type === 'sprint' && /^KW (\d{1,2})$/.exec(b.name);
  if (m) {
    const digits = m[1].padStart(2, '0').split('');
    return `<h1 class="board-title kw" data-rename-board title="Doppelklick zum Umbenennen" aria-label="${esc(b.name)}">
      <span class="kw-l">KW</span><span class="drums">${digits.map(d => `<i>${d}</i>`).join('')}</span></h1>`;
  }
  return `<h1 class="board-title" data-rename-board title="Doppelklick zum Umbenennen">${esc(b.name)}</h1>`;
}
function renameBoard(b) {
  const el = $('[data-rename-board]');
  if (el && !el.classList.contains('kw')) inlineEdit(el, v => mutate(() => { b.name = v; }));
  else promptBox('Board umbenennen', { value: b.name }, v => mutate(() => { b.name = v; }));
}

function renderMain() {
  if (S.view === 'notes') { renderNotes(); return; }
  let b = board(S.activeBoard);
  if (!b) { b = currentSprint() || backlog(); S.activeBoard = b.id; }
  const st = stats(b);
  const pct = st.total ? Math.round((st.done / st.total) * 100) : 0;
  const isSprint = b.type === 'sprint';
  const today = todayStr();
  const eyebrow = isSprint
    ? (b.archived ? 'Archivierter Sprint' : b.week === weekKey(planDate()) ? 'Aktueller Sprint' : b.start > today ? 'Kommender Sprint' : 'Sprint')
    : b.type === 'backlog' ? 'Backlog · einmalige Aufgaben' : b.type === 'pool' ? 'Backlog · Vorlagen' : 'Board';
  const pooled = isPool(b);
  const overdue = cardsOf(b.id).filter(c => c.due && c.due < today && !isDone(c)).length;

  const week = isSprint ? (() => {
    const s = parseYmd(b.start);
    return `<div class="week">${WD.map((w, i) => {
      const d = ymd(addDays(s, i));
      const n = cardsOf(b.id).filter(c => c.due === d && !isDone(c)).length;
      return `<button class="day ${d === today ? 'today' : ''} ${d < today ? 'past' : ''} ${ui.dayFilter === d ? 'on' : ''}" data-day="${d}" title="Fällig am ${dateLabel(d)}">
        <span>${w}</span><b>${addDays(s, i).getDate()}</b>${n ? `<i class="n ${d <= today ? 'hot' : ''}">${n}</i>` : ''}</button>`;
    }).join('')}</div>`;
  })() : '';

  $('#main').innerHTML = `
    <div class="gears">${gearSvg('g1', 16)}${gearSvg('g2', 10)}</div>
    <header class="board-head">
      <div class="title-wrap">
        <div class="eyebrow">${eyebrow}</div>
        ${titleHtml(b)}
        <div class="board-sub">
          ${pooled ? `<span>${ic('copy')}</span><span>${st.total} Vorlage${st.total === 1 ? '' : 'n'} · Beim Verschieben in einen Sprint entsteht eine Kopie, das Original bleibt hier.</span>` : `
          ${isSprint ? `<span>${rangeLabel(b.start)}</span><span class="dot"></span>` : ''}
          <span>${st.done} von ${st.total} erledigt</span>
          ${overdue ? `<span class="dot"></span><span style="color:var(--red)">${overdue} überfällig</span>` : ''}`}
        </div>
      </div>
      ${pooled ? '' : `<div class="stat" title="${pct}% erledigt" style="--steam:${pct < 25 ? 0 : (0.3 + 0.55 * Math.min(1, pct / 100)).toFixed(2)}">${gauge(pct)}<div class="stat-txt"><b>${st.done}/${st.total}</b><span>Zettel erledigt</span></div></div>`}
      <div class="head-actions">
        ${pooled ? '' : `<div class="sortsw" role="group" title="Reihenfolge der Zettel in den Spalten">
          <span>Ordnung</span>
          <button data-act="sort-custom" class="${S.settings.sort !== 'due' ? 'on' : ''}" title="Deine eigene Reihenfolge (ziehen, ↑/↓)">Eigene</button>
          <button data-act="sort-due" class="${S.settings.sort === 'due' ? 'on' : ''}" title="Überfällig & heute oben, ohne Datum unten. „Erledigt“ bleibt unverändert.">Fällig</button>
        </div>`}
        <label class="filter">${ic('search')}<input id="filterInput" placeholder="Filtern…  #tag" value="${esc(ui.filter)}"><kbd>/</kbd></label>
        <button class="btn sq" data-act="board-menu" title="Board-Aktionen">${ic('valve')}</button>
      </div>
    </header>
    ${S.review && b === currentSprint() ? reviewHtml() : ''}
    ${isSprint || ui.dayFilter ? `<div class="board-tools">
      ${isSprint ? `<label class="goal">${ic('target')}<input id="goalInput" placeholder="Sprint-Ziel für diese Woche…" value="${esc(b.goal || '')}"></label>` : ''}
      ${week}
    </div>` : ''}
    <div class="lanes" id="lanes"></div>`;
  renderLanes(b);
}

function matches(c) {
  if (ui.dayFilter && c.due !== ui.dayFilter) return false;
  const q = ui.filter.trim().toLowerCase();
  if (!q) return true;
  return q.split(/\s+/).every(tok => {
    if (tok.startsWith('#')) return c.tags.some(t => t.toLowerCase().startsWith(tok.slice(1)));
    return c.title.toLowerCase().includes(tok) || c.desc.toLowerCase().includes(tok) || c.tags.some(t => t.toLowerCase().includes(tok));
  });
}

function renderLanes(b) {
  $('#lanes').innerHTML = b.lanes.map(l => {
    const all = laneView(b, l);
    const vis = all.filter(matches);
    return `<section class="lane ${l.done ? 'lane-done' : ''}" data-lane="${l.id}">
      <header class="lane-head">
        <span class="lane-dot"></span>
        <h3 class="lane-name" data-rename-lane="${l.id}" title="Doppelklick zum Umbenennen">${esc(l.name)}</h3>
        <span class="lane-count">${vis.length !== all.length ? `${vis.length}/` : ''}${all.length}</span>
        <button class="icon-btn" data-lane-menu="${l.id}">${ic('more')}</button>
      </header>
      <div class="lane-body" data-lane="${l.id}">
        ${vis.map(renderCard).join('')}
        ${!all.length ? '<div class="lane-empty">Noch keine Zettel – hierher ziehen</div>' : ''}
      </div>
      ${ui.composer === l.id
        ? `<div class="composer"><textarea rows="2" data-composer="${l.id}" placeholder="Was steht an?  #tag  !!  @fr"></textarea>
            <div class="composer-hint"><span>Enter = speichern · Esc</span><span>${ui.dayFilter ? `fällig ${dateLabel(ui.dayFilter)}` : '#tag · !/!!/!!! · @mo @morgen @3.12.'}</span></div></div>`
        : `<button class="add-card" data-compose="${l.id}">${ic('plus')} Zettel anheften</button>`}
    </section>`;
  }).join('') + `<button class="lane-ghost" data-act="add-lane">${ic('plus')} Spalte anbauen</button>`;

  if (ui.composer) {
    const ta = $(`[data-composer="${ui.composer}"]`);
    if (ta) { ta.focus(); ta.closest('.lane').querySelector('.lane-body').scrollTop = 1e6; }
  }
}

const cardTilt = id => { let h = 0; for (const ch of id) h = (h * 33 + ch.charCodeAt(0)) % 997; return ((h % 9) - 4) * 0.16; };

function renderCard(c) {
  const done = isDone(c);
  const today = todayStr();
  let dueCls = '';
  if (c.due) {
    if (done) dueCls = 'ok';
    else if (c.due < today) dueCls = 'overdue';
    else if (c.due === today) dueCls = 'today';
    else if (c.due <= ymd(addDays(new Date(), 2))) dueCls = 'soon';
  }
  const ch = c.checklist || [];
  const chDone = ch.filter(x => x.d).length;
  const meta = [
    ...c.tags.map(t => `<span class="chip chip-tag" data-tag="${esc(t)}" style="--h:${tagHue(t)}">#${esc(t)}</span>`),
    c.due ? `<span class="chip due ${dueCls}">${dueLabel(c.due)}</span>` : '',
    ch.length ? `<span class="chip ${chDone === ch.length ? 'ok' : ''}">${ic('list')}${chDone}/${ch.length}</span>` : '',
    c.recurringId ? `<span class="chip rec" title="Wiederkehrend">${ic('repeat')}</span>` : '',
    c.carried ? `<span class="chip carry" title="${c.carried}× in neue Woche übernommen">${ic('carry')}${c.carried}</span>` : '',
    c.uses ? `<span class="chip rec" title="Zuletzt verwendet am ${new Date(c.lastUsed).toLocaleDateString('de-DE')}">${ic('copy')}${c.uses}×</span>` : '',
  ].filter(Boolean).join('');
  const tpl = c.boardId === pool()?.id;
  // Überfällige Zettel vergilben langsam (voll nach ~10 Tagen)
  const age = dueCls === 'overdue' && !done ? Math.min(1, 0.2 + 0.08 * Math.round((parseYmd(today) - parseYmd(c.due)) / 864e5)) : 0;
  const stamp = done ? `<span class="stamp ${c.id === ui.justDone ? 'slam' : ''}" style="--srot:${(-8 + cardTilt(c.id) * 4).toFixed(1)}deg">${c.doneAt ? new Date(c.doneAt).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: '2-digit' }) : 'Erledigt'}</span>` : '';
  return `<article class="card p${c.prio || 0} ${done ? 'is-done' : ''} ${dueCls && !done ? 'due-' + dueCls : ''} ${tpl ? 'is-tpl' : ''}" style="--rot:${cardTilt(c.id)}deg${age ? `;--age:${age.toFixed(2)}` : ''}" draggable="true" data-card="${c.id}">${stamp}
    ${tpl ? `<button class="chk use" data-use="${c.id}" title="Kopie in diese Woche (W)">${ic('plus')}</button>`
          : `<button class="chk" data-toggle="${c.id}" title="Erledigt (X)">${ic('check')}</button>`}
    <div class="card-body">
      <div class="card-title">${inlineMd(c.title)}</div>
      ${c.desc || meta ? `<div class="card-sub">
        ${c.desc ? `<div class="card-desc">${esc(c.desc.slice(0, 160))}</div>` : ''}
        ${meta ? `<div class="card-meta">${meta}</div>` : ''}
      </div>` : ''}
    </div>
    <button class="icon-btn card-more" data-card-menu="${c.id}">${ic('more')}</button>
  </article>`;
}

function openBoard(id, { keepFilter = false } = {}) {
  if (!board(id)) return;
  S.activeBoard = id; S.view = null;
  if (!keepFilter) { ui.filter = ''; ui.dayFilter = null; }
  ui.composer = null;
  save(); render();
}
function flashCard(id) {
  requestAnimationFrame(() => {
    const el = $(`.card[data-card="${id}"]`);
    if (el) { el.scrollIntoView({ block: 'nearest', inline: 'nearest' }); el.classList.add('flash'); }
  });
}

/* =====================================================================
   Menüs, Modals, Toasts
   ===================================================================== */
let menuEl = null;
function openMenu(x, y, items) {
  closeMenu();
  const m = document.createElement('div');
  m.className = 'menu';
  m.innerHTML = items.map((it, i) => it.sep ? '<div class="menu-sep"></div>'
    : it.head ? `<div class="menu-head">${esc(it.head)}</div>`
    : `<button class="menu-item ${it.danger ? 'danger' : ''} ${it.active ? 'active' : ''}" data-i="${i}" ${it.disabled ? 'disabled' : ''}>
        ${it.icon ? ic(it.icon) : '<span class="ic"></span>'}<span>${esc(it.label)}</span>${it.kbd ? `<kbd>${it.kbd}</kbd>` : ''}</button>`).join('');
  document.body.append(m);
  const r = m.getBoundingClientRect();
  m.style.left = Math.max(8, Math.min(x, innerWidth - r.width - 8)) + 'px';
  m.style.top = Math.max(8, Math.min(y, innerHeight - r.height - 8)) + 'px';
  m.addEventListener('click', e => {
    const b = e.target.closest('[data-i]'); if (!b) return;
    const it = items[+b.dataset.i];
    closeMenu(); it.run?.();
  });
  menuEl = m;
}
function closeMenu() { menuEl?.remove(); menuEl = null; }

function openModal(html, { cls = '', onClose } = {}) {
  closeModal();
  const ov = document.createElement('div');
  ov.className = 'overlay';
  ov.innerHTML = `<div class="modal ${cls}">${html}</div>`;
  document.body.append(ov);
  requestAnimationFrame(() => ov.classList.add('show'));
  ov.addEventListener('mousedown', e => { if (e.target === ov) closeModal(); });
  ov.addEventListener('click', e => { if (e.target.closest('[data-close]')) closeModal(); });
  modalState = { el: ov, onClose };
  return ov.firstElementChild;
}
function closeModal() {
  if (!modalState) return;
  const { el, onClose } = modalState;
  modalState = null;
  onClose?.();
  el.classList.remove('show');
  setTimeout(() => el.remove(), 160);
}

function toast(msg, { undo = false } = {}) {
  const t = document.createElement('div');
  t.className = 'toast';
  t.innerHTML = `<span>${esc(msg)}</span>${undo ? `<button>Rückgängig</button>` : ''}`;
  $('#toasts').append(t);
  requestAnimationFrame(() => t.classList.add('show'));
  t.querySelector('button')?.addEventListener('click', () => { doUndo(); t.remove(); });
  setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.remove(), 300); }, 4800);
  while ($('#toasts').children.length > 4) $('#toasts').firstElementChild.remove();
}

function promptBox(title, { value = '', placeholder = '', ok = 'Speichern' } = {}, cb) {
  const m = openModal(`<div class="modal-head"><div><h2>${esc(title)}</h2></div></div>
    <input class="inp" id="pbIn" value="${esc(value)}" placeholder="${esc(placeholder)}">
    <div class="modal-foot"><div class="info"></div><button class="btn" data-close>Abbrechen</button><button class="btn primary" id="pbOk">${esc(ok)}</button></div>`, { cls: 'small' });
  const inp = $('#pbIn', m);
  inp.focus(); inp.select();
  const go = () => { const v = inp.value.trim(); if (!v) return; closeModal(); cb(v); };
  $('#pbOk', m).onclick = go;
  inp.onkeydown = e => { if (e.key === 'Enter') go(); };
}
function confirmBox(title, text, ok, cb) {
  const m = openModal(`<div class="modal-head"><div><h2>${esc(title)}</h2></div></div><p class="muted">${esc(text)}</p>
    <div class="modal-foot"><div class="info"></div><button class="btn" data-close>Abbrechen</button><button class="btn primary" id="cbOk">${esc(ok)}</button></div>`, { cls: 'small' });
  $('#cbOk', m).onclick = () => { closeModal(); cb(); };
  $('#cbOk', m).focus();
}

/* ---------- Kontextmenüs ---------- */
function cardMenu(c, x, y) {
  const cur = currentSprint();
  const nextWk = weekKey(addDays(planDate(), 7));
  const nxt = sprintFor(nextWk);
  const b = board(c.boardId);
  const tpl = isPool(b);
  const targets = [
    { label: 'Backlog', icon: 'inbox', kbd: 'B', id: backlog().id, t: 'backlog' },
    ...(tpl ? [] : [{ label: 'Wiederholbar (als Vorlage)', icon: 'copy', id: pool().id, t: pool().id }]),
    { label: `Diese Woche · ${cur ? cur.name : 'KW ' + isoWeek(planDate()).w}`, icon: 'calendar', kbd: 'W', id: cur?.id, t: 'current' },
    { label: `Nächste Woche · ${nxt ? nxt.name : 'KW ' + isoWeek(addDays(planDate(), 7)).w}`, icon: 'next', kbd: 'N', id: nxt?.id, t: 'next' },
    ...activeSprints().filter(s => s !== cur && s !== nxt).map(s => ({ label: `${s.name} · ${rangeLabel(s.start, true)}`, icon: 'calendar', id: s.id, t: s.id })),
    ...S.boards.filter(x => x.type === 'custom').map(x => ({ label: x.name, icon: 'board', id: x.id, t: x.id })),
  ];
  openMenu(x, y, [
    { head: tpl ? 'Kopie erstellen in' : 'Verschieben nach' },
    ...targets.map(t => ({ label: t.label, icon: t.icon, kbd: t.kbd, disabled: t.id === c.boardId, run: () => moveToTarget(c.id, t.t) })),
    ...(b.lanes.length > 1 ? [{ head: 'Spalte' },
      ...b.lanes.map(l => ({ label: l.name, icon: l.done ? 'check' : 'arrow', active: l.id === c.laneId, disabled: l.id === c.laneId, run: () => mutate(() => moveCardTo(c, b.id, l.id, 0)) }))] : []),
    { sep: true },
    { label: 'Bearbeiten', icon: 'edit', kbd: 'E', run: () => openCard(c.id) },
    ...(tpl ? [] : [{ label: isDone(c) ? 'Wieder öffnen' : 'Erledigt', icon: 'check', kbd: 'X', run: () => mutate(() => toggleDone(c)) }]),
    { label: 'Duplizieren', icon: 'copy', kbd: 'D', run: () => mutate(() => duplicateCard(c), 'Karte dupliziert') },
    { label: 'Löschen', icon: 'trash', kbd: 'Entf', danger: true, run: () => deleteCard(c.id) },
  ]);
}

function moveAll(cards, target) {
  return mutate(() => {
    const tb = resolveTarget(target);
    let n = 0;
    for (const c of cards) if (c.boardId !== tb.id) { sendCard(c, tb.id); n++; }
    return { tb, n };
  }, r => `${r.n} Karte${r.n === 1 ? '' : 'n'} → ${r.tb.name}`);
}

function laneMenu(b, l, x, y) {
  const i = b.lanes.indexOf(l);
  const cards = () => laneCards(b.id, l.id);
  openMenu(x, y, [
    { label: 'Umbenennen', icon: 'edit', run: () => inlineEdit($(`[data-rename-lane="${l.id}"]`), v => mutate(() => { l.name = v; })) },
    { label: l.done ? 'Keine Erledigt-Spalte mehr' : 'Als „Erledigt“-Spalte markieren', icon: 'check', run: () => mutate(() => { const was = l.done; b.lanes.forEach(x => { x.done = false; }); l.done = !was; }) },
    { label: 'Nach links', icon: 'arrowL', disabled: i === 0, run: () => mutate(() => { b.lanes.splice(i, 1); b.lanes.splice(i - 1, 0, l); }) },
    { label: 'Nach rechts', icon: 'arrow', disabled: i === b.lanes.length - 1, run: () => mutate(() => { b.lanes.splice(i, 1); b.lanes.splice(i + 1, 0, l); }) },
    { head: 'Alle Karten verschieben' },
    { label: 'Nächste Woche', icon: 'next', disabled: !cards().length, run: () => moveAll(cards(), 'next') },
    { label: 'Backlog', icon: 'inbox', disabled: !cards().length || b.type === 'backlog', run: () => moveAll(cards(), 'backlog') },
    { sep: true },
    { label: 'Alle Karten löschen', icon: 'trash', danger: true, disabled: !cards().length, run: () => mutate(() => { cards().forEach(c => delete S.cards[c.id]); }, `Spalte „${l.name}“ geleert`) },
    { label: 'Spalte löschen', icon: 'x', danger: true, disabled: b.lanes.length < 2, run: () => mutate(() => {
      const target = b.lanes.find(x => x !== l);
      cards().forEach(c => moveCardTo(c, b.id, target.id));
      b.lanes.splice(b.lanes.indexOf(l), 1);
    }, `Spalte „${l.name}“ gelöscht`) },
  ]);
}

function boardMenu(b, x, y) {
  const open = () => cardsOf(b.id).filter(c => !isDone(c));
  const items = [
    { label: 'Spalte hinzufügen', icon: 'plus', run: addLane },
    { label: 'Umbenennen', icon: 'edit', run: () => renameBoard(b) },
    { head: 'Unerledigte verschieben' },
    { label: 'Nach nächster Woche', icon: 'next', disabled: !open().length || b.week === weekKey(addDays(planDate(), 7)), run: () => moveAll(open(), 'next') },
    { label: 'Ins Backlog', icon: 'inbox', disabled: !open().length || b.type === 'backlog', run: () => moveAll(open(), 'backlog') },
    { sep: true },
    { label: 'Erledigte Karten löschen', icon: 'check', disabled: !cardsOf(b.id).some(isDone), run: () => mutate(() => { cardsOf(b.id).filter(isDone).forEach(c => delete S.cards[c.id]); }, 'Erledigte Karten entfernt') },
  ];
  if (b.type === 'sprint') {
    if (b === currentSprint() && b.week === weekKey(new Date())) items.push({ label: 'Woche jetzt abschließen…', icon: 'next', run: () => closeWeekEarly(b) });
    items.push({ label: 'Woche zurücksetzen…', icon: 'undo', run: () => resetWeek(b) });
    items.push(b.archived
      ? { label: 'Aus Archiv holen', icon: 'archive', run: () => mutate(() => { b.archived = false; }) }
      : { label: 'Archivieren', icon: 'archive', disabled: b.week === weekKey(planDate()), run: () => mutate(() => { b.archived = true; }, `${b.name} archiviert`) });
  }
  if (b.type !== 'backlog' && b.type !== 'pool' && b.week !== weekKey(planDate())) {
    items.push({ label: 'Board löschen', icon: 'trash', danger: true, run: () => confirmBox(`„${b.name}“ löschen?`, 'Offene Karten wandern ins Backlog, erledigte werden gelöscht.', 'Löschen', () => mutate(() => {
      for (const c of cardsOf(b.id)) { if (isDone(c)) delete S.cards[c.id]; else moveCardTo(c, backlog().id); }
      S.boards.splice(S.boards.indexOf(b), 1);
      S.activeBoard = (currentSprint() || backlog()).id;
    }, `Board „${b.name}“ gelöscht`)) });
  }
  openMenu(x, y, items);
}

/** Woche zurücksetzen: Aufgaben löschen oder in den Backlog, Wiederkehrende frisch erzeugen */
function resetWeek(b) {
  const all = cardsOf(b.id);
  const isRec = c => c.recurringId && S.recurring.some(t => t.id === c.recurringId && t.active);
  const rec = all.filter(isRec);
  const copies = all.filter(c => !isRec(c) && c.fromTemplate);
  const rest = all.filter(c => !isRec(c) && !c.fromTemplate);
  const recNew = S.recurring.filter(t => t.active).reduce((n, t) => n + occurrences(t, b).length, 0);
  const opt = { mode: 'backlog', delDone: true, delCopies: true, goal: true };
  const sw = (id, on, title, sub) => `<div class="set-row"><div><b>${title}</b><small>${sub}</small></div>
    <label class="switch"><input type="checkbox" id="${id}" ${on ? 'checked' : ''}><i></i></label></div>`;
  const m = openModal(`
    <div class="modal-head"><div><div class="eyebrow">${esc(b.name)} · ${rangeLabel(b.start, true)}</div><h2>Woche zurücksetzen</h2></div><button class="icon-btn" data-close>${ic('x')}</button></div>
    <div class="field"><span>Aufgaben dieser Woche (${rest.length})</span>
      <div class="seg" id="rwMode"><button data-m="backlog" class="on">${ic('inbox')} In den Backlog</button><button data-m="delete">${ic('trash')} Löschen</button></div></div>
    ${sw('rwDone', opt.delDone, 'Erledigte trotzdem löschen', `${rest.filter(isDone).length} erledigte Aufgabe(n) nicht in den Backlog übernehmen`)}
    ${copies.length ? sw('rwCopies', opt.delCopies, 'Kopien aus „Wiederholbar“ löschen', `${copies.length} Kopie(n) – die Vorlagen bleiben ja erhalten`) : ''}
    ${sw('rwGoal', opt.goal, 'Sprint-Ziel leeren', b.goal ? `„${esc(short(b.goal, 40))}“` : 'aktuell leer')}
    <div class="preview" style="margin-top:14px">${ic('repeat')}<span style="flex:1">${rec.length} wiederkehrende Karte(n) werden gelöscht und ${recNew} frisch erzeugt – unerledigt, Checklisten leer.</span></div>
    <div class="modal-foot"><div class="info">Lässt sich mit Strg+Z rückgängig machen.</div><button class="btn" data-close>Abbrechen</button><button class="btn primary" id="rwOk">${ic('undo')} Zurücksetzen</button></div>`, { cls: 'small' });
  $('#rwMode', m).onclick = e => {
    const x = e.target.closest('[data-m]'); if (!x) return;
    opt.mode = x.dataset.m;
    $$('#rwMode button', m).forEach(y => y.classList.toggle('on', y === x));
    $('#rwDone', m).closest('.set-row').style.display = opt.mode === 'delete' ? 'none' : '';
  };
  $('#rwOk', m).onclick = () => {
    opt.delDone = $('#rwDone', m).checked;
    opt.delCopies = $('#rwCopies', m)?.checked ?? true;
    opt.goal = $('#rwGoal', m).checked;
    closeModal();
    mutate(() => {
      for (const c of rec) delete S.cards[c.id];
      const handle = [...rest, ...(opt.delCopies ? [] : copies)];
      for (const c of opt.delCopies ? copies : []) delete S.cards[c.id];
      let moved = 0;
      for (const c of handle) {
        if (opt.mode === 'delete' || (opt.delDone && isDone(c))) { delete S.cards[c.id]; continue; }
        moveCardTo(c, backlog().id);
        c.carried = 0;
        moved++;
      }
      if (opt.goal) b.goal = '';
      // Wiederkehrende für diese Woche „vergessen“ und neu erzeugen
      for (const t of S.recurring) {
        if (!t.active) continue;
        const keys = occurrences(t, b).map(o => o.key);
        t.gen = (t.gen || []).filter(k => !keys.includes(k));
      }
      return { n: generateRecurring(b), moved };
    }, r => `${b.name} zurückgesetzt · ${r.moved ? `${r.moved} → Backlog · ` : ''}${r.n} wiederkehrende neu`);
  };
}

function addLane() {
  const b = board(S.activeBoard);
  promptBox('Neue Spalte', { placeholder: 'z. B. Warten auf…', ok: 'Anlegen' }, name => mutate(() => {
    const dl = b.lanes.findIndex(l => l.done);
    const lane = { id: uid(), name, done: false };
    if (dl >= 0) b.lanes.splice(dl, 0, lane); else b.lanes.push(lane);
  }));
}

function inlineEdit(el, commit) {
  if (!el) return;
  const old = el.textContent;
  el.contentEditable = 'true';
  el.focus();
  document.getSelection().selectAllChildren(el);
  const finish = ok => {
    el.contentEditable = 'false';
    el.onblur = el.onkeydown = null;
    const v = el.textContent.trim();
    if (ok && v && v !== old) commit(v); else el.textContent = old;
  };
  el.onkeydown = e => {
    if (e.key === 'Enter') { e.preventDefault(); finish(true); }
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); finish(false); }
  };
  el.onblur = () => finish(true);
}

/* ---------- Karten-Editor ---------- */
function boardOptions(selected) {
  const opt = b => `<option value="${b.id}" ${b.id === selected ? 'selected' : ''}>${esc(b.name)}${b.type === 'sprint' ? ' · ' + rangeLabel(b.start, true) : ''}</option>`;
  const arch = S.boards.filter(b => b.type === 'sprint' && b.archived).sort((a, b) => b.start.localeCompare(a.start));
  return `<optgroup label="Boards">${opt(backlog())}${opt(pool())}${S.boards.filter(b => b.type === 'custom').map(opt).join('')}</optgroup>
    <optgroup label="Sprints">${activeSprints().map(opt).join('')}</optgroup>
    ${arch.length ? `<optgroup label="Archiv">${arch.map(opt).join('')}</optgroup>` : ''}`;
}

function openCard(id) {
  const c = S.cards[id]; if (!c) return;
  const d = clone(c);
  let discard = false;
  const tpl = c.recurringId && S.recurring.find(t => t.id === c.recurringId);
  const m = openModal(`
    <input class="cm-title" id="cmTitle" value="${esc(d.title)}" placeholder="Titel">
    <div class="grid2">
      <label class="field"><span>Board</span><select id="cmBoard">${boardOptions(d.boardId)}</select></label>
      <label class="field"><span>Spalte</span><select id="cmLane"></select></label>
      <label class="field"><span>Fällig</span><input type="date" id="cmDue" value="${d.due}"></label>
      <div class="field"><span>Priorität</span><div class="seg" id="cmPrio">${PRIO.map((p, i) => `<button class="p${i} ${d.prio === i ? 'on' : ''}" data-p="${i}">${p}</button>`).join('')}</div></div>
    </div>
    <label class="field"><span>Tags</span><input id="cmTags" value="${esc(d.tags.map(t => '#' + t).join(' '))}" placeholder="#arbeit #privat"></label>
    <label class="field"><span>Notizen</span><textarea id="cmDesc" rows="5" placeholder="Details, Links, Gedanken…">${esc(d.desc)}</textarea></label>
    <div class="field"><span>Checkliste <em id="cmChkCount"></em></span>
      <div class="progress"><i id="cmChkBar"></i></div>
      <div class="checks" id="cmChecks"></div>
      <input class="inp" id="cmAddCheck" placeholder="+ Punkt hinzufügen (Enter)">
    </div>
    <div class="modal-foot">
      <div class="info">
        <span>Erstellt ${new Date(c.created).toLocaleDateString('de-DE')}</span>
        ${c.recurringId ? `<span style="color:var(--accent)">↻ ${tpl ? esc(ruleText(tpl.rule)) : 'Wiederkehrend'}</span>` : ''}
        ${c.carried ? `<span style="color:#f0abfc">↪ ${c.carried}× übernommen</span>` : ''}
        ${isPool(board(c.boardId)) ? `<span style="color:var(--accent)">Vorlage · ${c.uses ? `${c.uses}× verwendet` : 'noch nicht verwendet'} · Board wechseln = Kopie</span>` : ''}
      </div>
      <button class="btn danger sq" id="cmDel" title="Löschen">${ic('trash')}</button>
      <button class="btn sq" id="cmDup" title="Duplizieren">${ic('copy')}</button>
      <button class="btn primary" data-close>Fertig</button>
    </div>`, {
    cls: 'card-modal',
    onClose: () => {
      if (discard || !S.cards[id]) return;
      d.title = d.title.trim() || c.title;
      d.tags = [...new Set($('#cmTags', m).value.split(/[\s,]+/).map(t => t.replace(/^#/, '').trim()).filter(Boolean))];
      d.checklist = d.checklist.filter(x => x.t.trim());
      if (JSON.stringify(d) === JSON.stringify(c)) return;
      mutate(() => {
        const moved = d.boardId !== c.boardId || d.laneId !== c.laneId;
        Object.assign(c, { title: d.title, desc: d.desc, tags: d.tags, prio: d.prio, due: d.due, checklist: d.checklist });
        if (moved) sendCard(c, d.boardId, d.laneId, 0);
      });
    },
  });

  const laneSel = $('#cmLane', m);
  const fillLanes = () => {
    const b = board(d.boardId);
    if (!b.lanes.some(l => l.id === d.laneId)) {
      const src = laneOf(c);
      d.laneId = (b.lanes.find(l => src && l.name === src.name) || b.lanes[0]).id;
    }
    laneSel.innerHTML = b.lanes.map(l => `<option value="${l.id}" ${l.id === d.laneId ? 'selected' : ''}>${esc(l.name)}</option>`).join('');
  };
  fillLanes();
  $('#cmBoard', m).onchange = e => { d.boardId = e.target.value; fillLanes(); };
  laneSel.onchange = e => { d.laneId = e.target.value; };
  $('#cmTitle', m).oninput = e => { d.title = e.target.value; };
  $('#cmTitle', m).onkeydown = e => { if (e.key === 'Enter') closeModal(); };
  $('#cmDue', m).onchange = e => { d.due = e.target.value; };
  $('#cmDesc', m).oninput = e => { d.desc = e.target.value; };
  $('#cmPrio', m).onclick = e => {
    const b = e.target.closest('[data-p]'); if (!b) return;
    d.prio = +b.dataset.p;
    $$('#cmPrio button', m).forEach(x => x.classList.toggle('on', x === b));
  };
  const drawChecks = () => {
    const done = d.checklist.filter(x => x.d).length;
    $('#cmChkCount', m).textContent = d.checklist.length ? `${done}/${d.checklist.length}` : '';
    $('#cmChkBar', m).style.width = d.checklist.length ? `${(done / d.checklist.length) * 100}%` : '0';
    $('#cmChecks', m).innerHTML = d.checklist.map((x, i) => `<div class="check-row ${x.d ? 'd' : ''}">
      <input type="checkbox" class="cbox" data-ci="${i}" ${x.d ? 'checked' : ''}>
      <input type="text" data-ct="${i}" value="${esc(x.t)}">
      <button class="icon-btn" data-cx="${i}">${ic('x')}</button></div>`).join('');
  };
  drawChecks();
  $('#cmChecks', m).addEventListener('change', e => {
    if (e.target.dataset.ci != null) { d.checklist[+e.target.dataset.ci].d = e.target.checked; drawChecks(); }
  });
  $('#cmChecks', m).addEventListener('input', e => {
    if (e.target.dataset.ct != null) d.checklist[+e.target.dataset.ct].t = e.target.value;
  });
  $('#cmChecks', m).addEventListener('click', e => {
    const x = e.target.closest('[data-cx]'); if (x) { d.checklist.splice(+x.dataset.cx, 1); drawChecks(); }
  });
  $('#cmAddCheck', m).onkeydown = e => {
    if (e.key !== 'Enter' || !e.target.value.trim()) return;
    d.checklist.push({ t: e.target.value.trim(), d: false });
    e.target.value = '';
    drawChecks();
  };
  $('#cmDel', m).onclick = () => { discard = true; closeModal(); deleteCard(id); };
  $('#cmDup', m).onclick = () => { closeModal(); mutate(() => duplicateCard(S.cards[id]), 'Karte dupliziert'); };
  m.addEventListener('keydown', e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) closeModal(); });
  if (!c.title || c.title === 'Neue Karte') $('#cmTitle', m).select();
}

/* ---------- Wiederkehrende Tasks (Modal) ---------- */
function openRecurring() {
  const m = openModal('<div id="rec"></div>', { cls: 'wide' });
  const root = $('#rec', m);
  const laneNames = S.settings.lanes;

  const showList = () => {
    root.innerHTML = `
      <div class="modal-head">
        <div><div class="eyebrow">Automatisierung</div><h2>Wiederkehrende Tasks</h2></div>
        <button class="btn primary" id="recNew">${ic('plus')} Neue Regel</button>
        <button class="icon-btn" data-close>${ic('x')}</button>
      </div>
      <p class="muted">Regeln erzeugen automatisch Karten in jedem passenden Wochen-Sprint – auch in vorausgeplanten.</p>
      <div class="rec-list">${S.recurring.length ? S.recurring.map(t => `
        <div class="rec-row ${t.active ? '' : 'off'}">
          <div class="rec-ic">${ic('repeat')}</div>
          <div class="rec-main"><b>${esc(t.title)}</b>
            <span>${esc(ruleText(t.rule))} · Spalte „${esc(laneNames[t.lane] || laneNames[0])}“${t.tags?.length ? ' · ' + t.tags.map(x => '#' + esc(x)).join(' ') : ''}${t.checklist?.length ? ` · ${t.checklist.length} Checklisten-Punkte` : ''}</span></div>
          <label class="switch" title="Aktiv"><input type="checkbox" data-rt="${t.id}" ${t.active ? 'checked' : ''}><i></i></label>
          <button class="icon-btn" data-re="${t.id}" title="Bearbeiten">${ic('edit')}</button>
          <button class="icon-btn" data-rd="${t.id}" title="Löschen">${ic('trash')}</button>
        </div>`).join('')
        : `<div class="empty"><div class="big">↻</div>Noch keine Regeln. Leg z. B. „Wochenreview jeden Freitag“ an.</div>`}
      </div>`;
    $('#recNew', root).onclick = () => showForm(null);
    root.onclick = e => {
      const ed = e.target.closest('[data-re]'); if (ed) return showForm(S.recurring.find(t => t.id === ed.dataset.re));
      const del = e.target.closest('[data-rd]');
      if (del) {
        const t = S.recurring.find(x => x.id === del.dataset.rd);
        mutate(() => { S.recurring.splice(S.recurring.indexOf(t), 1); }, `Regel „${short(t.title)}“ gelöscht`);
        showList();
      }
    };
    root.onchange = e => {
      const tg = e.target.closest('[data-rt]'); if (!tg) return;
      const t = S.recurring.find(x => x.id === tg.dataset.rt);
      mutate(() => {
        t.active = tg.checked;
        let n = 0;
        if (t.active) for (const b of activeSprints()) n += generateRecurring(b, { fromDate: todayStr(), only: t.id });
        return n;
      }, n => (t.active ? `Regel aktiviert${n ? ` · ${n} Karte${n > 1 ? 'n' : ''} erzeugt` : ''}` : 'Regel pausiert'));
      showList();
    };
  };

  const defaults = {
    sprint: () => ({ type: 'sprint', day: 0 }),
    weekly: () => ({ type: 'weekly', days: [1] }),
    nweeks: () => ({ type: 'nweeks', n: 2, day: 1, anchor: ymd(thisMonday()) }),
    monthly: () => ({ type: 'monthly', dom: 1 }),
  };

  const showForm = t => {
    const d = t ? clone(t) : { id: null, title: '', desc: '', tags: [], prio: 0, lane: 0, checklist: [], active: true, rule: defaults.weekly() };
    root.onclick = root.onchange = null;
    root.innerHTML = `
      <div class="modal-head"><div><div class="eyebrow">${t ? 'Regel bearbeiten' : 'Neue Regel'}</div><h2>Wiederkehrender Task</h2></div><button class="icon-btn" data-close>${ic('x')}</button></div>
      <label class="field"><span>Titel</span><input id="rTitle" value="${esc(d.title)}" placeholder="z. B. Wochenreview"></label>
      <div class="field"><span>Rhythmus</span><div class="seg" id="rType">
        ${[['weekly', 'Wochentage'], ['sprint', 'Jeden Sprint'], ['nweeks', 'Alle N Wochen'], ['monthly', 'Monatlich']].map(([k, l]) => `<button data-k="${k}" class="${d.rule.type === k ? 'on' : ''}">${l}</button>`).join('')}
      </div></div>
      <div id="rRule"></div>
      <div class="grid2">
        <label class="field"><span>Spalte</span><select id="rLane">${laneNames.map((n, i) => `<option value="${i}" ${d.lane === i ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></label>
        <div class="field"><span>Priorität</span><div class="seg" id="rPrio">${PRIO.map((p, i) => `<button class="p${i} ${d.prio === i ? 'on' : ''}" data-p="${i}">${p}</button>`).join('')}</div></div>
      </div>
      <label class="field"><span>Tags</span><input id="rTags" value="${esc((d.tags || []).map(x => '#' + x).join(' '))}" placeholder="#routine"></label>
      <label class="field"><span>Notizen</span><textarea id="rDesc" rows="2">${esc(d.desc || '')}</textarea></label>
      <label class="field"><span>Checkliste · ein Punkt pro Zeile</span><textarea id="rChecks" rows="3" placeholder="Mails sortieren&#10;Kalender checken">${esc((d.checklist || []).join('\n'))}</textarea></label>
      <div class="preview" id="rPrev"></div>
      <div class="modal-foot"><div class="info"></div><button class="btn" id="rBack">Zurück</button><button class="btn primary" id="rSave">${ic('check')} Speichern</button></div>`;

    const drawRule = () => {
      const r = d.rule;
      let h = '';
      if (r.type === 'weekly') h = `<div class="field"><span>An diesen Tagen</span><div class="daypick" id="rDays">${WD.map((w, i) => `<button data-d="${i + 1}" class="${r.days.includes(i + 1) ? 'on' : ''}">${w}</button>`).join('')}</div></div>`;
      if (r.type === 'sprint') h = `<label class="field"><span>Fällig am</span><select id="rDay"><option value="0">Kein Datum</option>${WD_LONG.map((w, i) => `<option value="${i + 1}" ${r.day === i + 1 ? 'selected' : ''}>${w}</option>`).join('')}</select></label>`;
      if (r.type === 'nweeks') h = `<div class="grid2">
          <label class="field"><span>Alle … Wochen</span><input type="number" id="rN" min="2" max="52" value="${r.n}"></label>
          <label class="field"><span>Am</span><select id="rDay">${WD_LONG.map((w, i) => `<option value="${i + 1}" ${r.day === i + 1 ? 'selected' : ''}>${w}</option>`).join('')}</select></label></div>
          <label class="field"><span>Erstes Mal in</span><select id="rAnchor">${[0, 1, 2, 3].map(k => { const mo = addDays(thisMonday(), 7 * k); return `<option value="${ymd(mo)}" ${r.anchor === ymd(mo) ? 'selected' : ''}>KW ${isoWeek(mo).w} · ${rangeLabel(ymd(mo), true)}</option>`; }).join('')}</select></label>`;
      if (r.type === 'monthly') h = `<label class="field"><span>Tag im Monat</span><input type="number" id="rDom" min="1" max="31" value="${r.dom}"></label>`;
      $('#rRule', root).innerHTML = h;
      drawPreview();
    };
    const drawPreview = () => {
      const res = [];
      const today = todayStr();
      for (let i = 0; i < 70 && res.length < 5; i++) {
        const mo = addDays(thisMonday(), 7 * i);
        const fake = { week: weekKey(mo), start: ymd(mo) };
        for (const o of occurrences({ rule: d.rule }, fake)) {
          if (o.due && o.due < today) continue;
          res.push(o.due ? dateLabel(o.due) : `KW ${isoWeek(mo).w}`);
        }
      }
      $('#rPrev', root).innerHTML = `${ic('calendar')} Nächste Termine: ${res.length ? res.slice(0, 5).map(x => `<span class="chip">${x}</span>`).join('') : '<span>keine</span>'}`;
    };
    drawRule();

    $('#rType', root).onclick = e => {
      const b = e.target.closest('[data-k]'); if (!b) return;
      if (d.rule.type !== b.dataset.k) d.rule = defaults[b.dataset.k]();
      $$('#rType button', root).forEach(x => x.classList.toggle('on', x === b));
      drawRule();
    };
    $('#rRule', root).addEventListener('click', e => {
      const b = e.target.closest('[data-d]'); if (!b) return;
      const n = +b.dataset.d;
      d.rule.days = d.rule.days.includes(n) ? d.rule.days.filter(x => x !== n) : [...d.rule.days, n].sort();
      b.classList.toggle('on');
      drawPreview();
    });
    $('#rRule', root).addEventListener('input', e => {
      const v = e.target.value;
      if (e.target.id === 'rDay') d.rule.day = +v;
      if (e.target.id === 'rN') d.rule.n = Math.max(2, +v || 2);
      if (e.target.id === 'rDom') d.rule.dom = Math.min(31, Math.max(1, +v || 1));
      if (e.target.id === 'rAnchor') d.rule.anchor = v;
      drawPreview();
    });
    $('#rPrio', root).onclick = e => {
      const b = e.target.closest('[data-p]'); if (!b) return;
      d.prio = +b.dataset.p;
      $$('#rPrio button', root).forEach(x => x.classList.toggle('on', x === b));
    };
    $('#rBack', root).onclick = showList;
    $('#rSave', root).onclick = () => {
      d.title = $('#rTitle', root).value.trim();
      if (!d.title) { $('#rTitle', root).focus(); return; }
      if (d.rule.type === 'weekly' && !d.rule.days.length) { toast('Bitte mindestens einen Wochentag wählen'); return; }
      d.lane = +$('#rLane', root).value;
      d.desc = $('#rDesc', root).value;
      d.tags = [...new Set($('#rTags', root).value.split(/[\s,]+/).map(x => x.replace(/^#/, '')).filter(Boolean))];
      d.checklist = $('#rChecks', root).value.split('\n').map(x => x.trim()).filter(Boolean);
      mutate(() => {
        let tpl;
        if (d.id) { tpl = S.recurring.find(x => x.id === d.id); Object.assign(tpl, d, { gen: tpl.gen }); }
        else { tpl = { ...d, id: uid(), gen: [], created: Date.now() }; S.recurring.push(tpl); }
        let n = 0;
        for (const b of activeSprints()) n += generateRecurring(b, { fromDate: todayStr(), only: tpl.id });
        return n;
      }, n => `Regel gespeichert${n ? ` · ${n} Karte${n > 1 ? 'n' : ''} erzeugt` : ''}`);
      showList();
    };
    $('#rTitle', root).focus();
  };

  showList();
}

/* ---------- Einstellungen ---------- */
function openSettings() {
  const st = S.settings;
  const accents = { brass: '#c9973f', copper: '#c0703f', verdigris: '#6fa58f', garnet: '#b5485a', steel: '#9aa6b0' };
  const m = openModal(`
    <div class="modal-head"><div><div class="eyebrow">Wochenwerk</div><h2>Einstellungen</h2></div><button class="icon-btn" data-close>${ic('x')}</button></div>
    <label class="field"><span>Spalten für neue Sprints &amp; Boards</span><input id="sLanes" value="${esc(st.lanes.join(', '))}"></label>
    <div class="set-row"><div><b>Unerledigtes automatisch übernehmen</b><small>Zum Wochenwechsel wandern offene Karten in den neuen Sprint.</small></div>
      <label class="switch"><input type="checkbox" id="sRoll" ${st.rollover ? 'checked' : ''}><i></i></label></div>
    <div class="set-row"><div><b>Wiederkehrende nicht übernehmen</b><small>Verpasste Routine-Tasks bleiben im alten Sprint (sie werden ohnehin neu erzeugt).</small></div>
      <label class="switch"><input type="checkbox" id="sSkip" ${st.skipRecurringRollover ? 'checked' : ''}><i></i></label></div>
    <div class="set-row"><div><b>Nächste Woche vorbereiten</b><small>Der Sprint für nächste Woche wird automatisch angelegt.</small></div>
      <label class="switch"><input type="checkbox" id="sAhead" ${st.planAhead ? 'checked' : ''}><i></i></label></div>
    <div class="set-row"><div><b>Maskottchen anzeigen</b><small>Eigenes Bild? Als <code>public/mascot.png</code> ablegen (auch .gif/.jpg/.webp).</small></div>
      <label class="switch"><input type="checkbox" id="sMascot" ${st.mascot !== false ? 'checked' : ''}><i></i></label></div>
    <div class="set-row"><div><b>Akzentfarbe</b></div>
      <div class="swatches" id="sAcc">${Object.entries(accents).map(([k, v]) => `<button data-a="${k}" class="${st.accent === k ? 'on' : ''}" style="background:${v}" title="${k}"></button>`).join('')}</div></div>
    <div class="set-row"><div><b>Daten</b><small>${serverMode ? 'Gespeichert in <code>data/planner.json</code>, tägliche Backups in <code>data/backups</code>.' : 'Gespeichert im Browser (localStorage).'}</small></div>
      <button class="btn" id="sExp">${ic('download')} Export</button><button class="btn" id="sImp">${ic('upload')} Import</button></div>
    <input type="file" id="sFile" accept=".json,application/json" hidden>`);
  $('#sLanes', m).onchange = e => {
    const lanes = e.target.value.split(',').map(x => x.trim()).filter(Boolean);
    if (lanes.length) mutate(() => { st.lanes = lanes; }, 'Gilt für neu angelegte Sprints', { undo: false });
  };
  $('#sRoll', m).onchange = e => mutate(() => { st.rollover = e.target.checked; });
  $('#sSkip', m).onchange = e => mutate(() => { st.skipRecurringRollover = e.target.checked; });
  $('#sAhead', m).onchange = e => mutate(() => { st.planAhead = e.target.checked; if (st.planAhead) ensureSprints(); });
  $('#sMascot', m).onchange = e => mutate(() => { st.mascot = e.target.checked; });
  $('#sAcc', m).onclick = e => {
    const b = e.target.closest('[data-a]'); if (!b) return;
    mutate(() => { st.accent = b.dataset.a; });
    $$('#sAcc button', m).forEach(x => x.classList.toggle('on', x === b));
  };
  $('#sExp', m).onclick = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(S, null, 2)], { type: 'application/json' }));
    a.download = `planner-backup-${todayStr()}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  $('#sImp', m).onclick = () => $('#sFile', m).click();
  $('#sFile', m).onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    try {
      const data = JSON.parse(await f.text());
      if (!data.version || !data.boards) throw new Error('Kein Planner-Backup');
      closeModal();
      confirmBox('Backup importieren?', 'Der aktuelle Stand wird ersetzt (kann mit Strg+Z rückgängig gemacht werden).', 'Importieren', () =>
        mutate(() => { S = data; normalize(); ensureSprints(); }, 'Backup importiert'));
    } catch (err) { toast('Import fehlgeschlagen: ' + err.message); }
  };
}

/* ---------- Hilfe ---------- */
function openHelp() {
  const k = (label, ...keys) => `<div><span>${label}</span><span>${keys.map(x => `<kbd>${x}</kbd>`).join(' ')}</span></div>`;
  openModal(`
    <div class="modal-head"><div><div class="eyebrow">Schneller arbeiten</div><h2>Tastenkürzel &amp; Tricks</h2></div><button class="icon-btn" data-close>${ic('x')}</button></div>
    <div class="keys">
      <h4>Karte unter der Maus</h4>
      ${k('In den Backlog', 'B')}${k('In diese Woche', 'W')}
      ${k('In nächste Woche', 'N')}${k('Erledigt umschalten', 'X')}
      ${k('Spalte wechseln', '←', '→')}${k('Hoch / runter', '↑', '↓')}
      ${k('Bearbeiten', 'E')}${k('Duplizieren', 'D')}
      ${k('Löschen', 'Entf')}${k('Alle Aktionen', 'Rechtsklick')}
      <h4>Überall</h4>
      ${k('Neue Karte', 'C')}${k('Suchen &amp; springen', 'Strg', 'K')}
      ${k('Filtern', '/')}${k('Rückgängig', 'Strg', 'Z')}
      ${k('Wiederkehrende Tasks', 'R')}${k('Neue Notiz (im Reiter Notizen)', 'C')}${k('Board wechseln', 'Alt', '1–9')}
      <h4>Schnelleingabe beim Anlegen</h4>
      ${k('Tag setzen', '#arbeit')}${k('Priorität', '!', '!!', '!!!')}
      ${k('Fällig an Wochentag', '@fr')}${k('Fällig an Datum', '@3.12.')}
      ${k('Heute / morgen', '@heute', '@morgen')}${k('Mehrere Karten', 'Zeilen einfügen')}
    </div>
    <p class="muted" style="margin-top:16px"><b>Zwei Backlogs:</b> Aus dem <b>Backlog</b> wandern Karten in den Sprint (einmalige Aufgaben). Aus <b>Wiederholbar</b> wird nur eine Kopie erstellt, die Vorlage bleibt und lässt sich beliebig oft verwenden (+ auf der Karte = Kopie in diese Woche).</p>
    <p class="muted">Ziehst du eine Karte, erscheint unten ein Dock: einfach auf „Nächste Woche“, „Backlog“, „Erledigt“ oder in den Papierkorb fallen lassen – oder auf ein Board in der Seitenleiste.</p>`, { cls: 'wide' });
}

/* ---------- Finder (Strg+K) ---------- */
function openFinder() {
  const m = openModal(`<div class="finder-in">${ic('search')}<input id="fIn" placeholder="Karten, #tags, Boards oder Notizen suchen…"></div>
    <div class="finder-list" id="fList"></div>
    <div class="finder-foot">↑ ↓ auswählen · Enter öffnen · Esc schließen</div>`, { cls: 'finder-modal' });
  const inp = $('#fIn', m), list = $('#fList', m);
  let sel = 0, res = [];
  const run = () => {
    const q = inp.value.trim().toLowerCase();
    const bs = S.boards.filter(b => !b.archived || q).filter(b => !q || b.name.toLowerCase().includes(q) || (b.week || '').toLowerCase().includes(q));
    const cs = q ? Object.values(S.cards).filter(c => q.split(/\s+/).every(tok => tok.startsWith('#')
      ? c.tags.some(t => t.toLowerCase().startsWith(tok.slice(1)))
      : (c.title + ' ' + c.desc + ' ' + c.tags.join(' ')).toLowerCase().includes(tok))).sort((a, b) => isDone(a) - isDone(b)).slice(0, 40) : [];
    const ns = q ? S.notes.filter(n => q.split(/\s+/).every(tok => (n.title + ' ' + n.text).toLowerCase().includes(tok))).slice(0, 20) : [];
    res = [...bs.slice(0, 8).map(b => ({ kind: 'b', b })), ...cs.map(c => ({ kind: 'c', c })), ...ns.map(n => ({ kind: 'n', n }))];
    sel = Math.min(sel, Math.max(0, res.length - 1));
    list.innerHTML = res.length ? res.map((r, i) => r.kind === 'n'
      ? `<div class="f-item ${i === sel ? 'sel' : ''}" data-fi="${i}">${ic('note')}<span>${esc(noteTitle(r.n))}</span><small>Notiz · bearbeitet ${agoLabel(noteAge(r.n))}</small></div>`
      : r.kind === 'b'
      ? `<div class="f-item ${i === sel ? 'sel' : ''}" data-fi="${i}">${ic(boardIcon(r.b))}<span>${esc(r.b.name)}</span><small>${r.b.type === 'sprint' ? rangeLabel(r.b.start, true) : 'Board'}</small></div>`
      : `<div class="f-item ${i === sel ? 'sel' : ''}" data-fi="${i}">${ic(isDone(r.c) ? 'check' : 'list')}<span>${esc(r.c.title)}</span><small>${esc(board(r.c.boardId).name)} · ${esc(laneOf(r.c).name)}</small></div>`).join('')
      : '<div class="f-item"><span class="muted">Nichts gefunden</span></div>';
    list.querySelector('.sel')?.scrollIntoView({ block: 'nearest' });
  };
  const go = i => {
    const r = res[i]; if (!r) return;
    closeModal();
    if (r.kind === 'n') { openNotes(); openNote(r.n.id); }
    else if (r.kind === 'b') openBoard(r.b.id);
    else { openBoard(r.c.boardId); flashCard(r.c.id); }
  };
  inp.oninput = () => { sel = 0; run(); };
  inp.onkeydown = e => {
    if (e.key === 'ArrowDown') { e.preventDefault(); sel = Math.min(sel + 1, res.length - 1); run(); }
    if (e.key === 'ArrowUp') { e.preventDefault(); sel = Math.max(sel - 1, 0); run(); }
    if (e.key === 'Enter') go(sel);
  };
  list.onclick = e => { const it = e.target.closest('[data-fi]'); if (it) go(+it.dataset.fi); };
  run();
  inp.focus();
}

/* =====================================================================
   Notizzettel
   ===================================================================== */
/** Nach so vielen Tagen ohne Bearbeitung fragt die App nach, ob die Notiz noch gebraucht wird */
const NOTE_ASK = [10, 30, 60, 180, 365, 730];
const NOTE_ASK_LABEL = ['10 Tagen', '30 Tagen', '60 Tagen', '180 Tagen', 'einem Jahr', 'zwei Jahren'];
const noteAge = n => Math.max(0, Math.round((parseYmd(todayStr()) - parseYmd(ymd(new Date(n.edited)))) / 864e5));
const noteStage = n => NOTE_ASK.filter(d => noteAge(n) >= d).length;
/** n.kept = bis zu welcher Stufe schon „Behalten“ geklickt wurde; Bearbeiten setzt es zurück */
const noteDue = n => noteStage(n) > (n.kept || 0);
const staleNotes = () => (S.notes || []).filter(noteDue);
const noteTitle = n => n.title.trim() || n.text.trim().split('\n')[0] || 'Leerer Zettel';
function agoLabel(days) {
  if (days <= 0) return 'heute';
  if (days === 1) return 'gestern';
  if (days < 45) return `vor ${days} Tagen`;
  if (days < 365) return `vor ${Math.round(days / 30)} Monaten`;
  const y = Math.floor(days / 365);
  return y === 1 ? 'vor einem Jahr' : `vor ${y} Jahren`;
}
const noteAskText = n => `Seit ${NOTE_ASK_LABEL[noteStage(n) - 1]} nicht bearbeitet – noch gebraucht?`;

function openNotes() {
  S.view = 'notes';
  ui.filter = ''; ui.dayFilter = null; ui.composer = null;
  save(); render();
}
function keepNote(id) {
  const n = S.notes.find(x => x.id === id); if (!n) return;
  mutate(() => { n.kept = noteStage(n); }, `„${short(noteTitle(n))}“ bleibt hängen`, { undo: false });
}
function deleteNote(id) {
  const n = S.notes.find(x => x.id === id); if (!n) return;
  mutate(() => { S.notes = S.notes.filter(x => x.id !== id); }, `„${short(noteTitle(n))}“ weggeworfen`);
}
const noteMatches = n => {
  const q = ui.filter.trim().toLowerCase();
  return !q || q.split(/\s+/).every(tok => (n.title + ' ' + n.text).toLowerCase().includes(tok));
};

function renderNotes() {
  const stale = staleNotes();
  $('#main').innerHTML = `
    <div class="gears">${gearSvg('g1', 16)}${gearSvg('g2', 10)}</div>
    <header class="board-head">
      <div class="title-wrap">
        <div class="eyebrow">Zettelkasten</div>
        <h1 class="board-title">Notizen</h1>
        <div class="board-sub"><span>${S.notes.length} Zettel</span>
          ${stale.length ? `<span class="dot"></span><span>${stale.length} lange nicht bearbeitet</span>` : ''}</div>
      </div>
      <div class="head-actions">
        <label class="filter">${ic('search')}<input id="filterInput" placeholder="Notizen filtern…" value="${esc(ui.filter)}"><kbd>/</kbd></label>
        <button class="btn primary" data-act="note-new" title="Neue Notiz (C)">${ic('plus')} Zettel schreiben</button>
      </div>
    </header>
    ${stale.length ? `<div class="review"><span class="review-k">Noch gebraucht?</span>
      <span class="review-t">${stale.length === 1 ? 'Ein Zettel wurde' : `${stale.length} Zettel wurden`} lange nicht angefasst.</span>
      <button data-act="note-review">Durchsehen</button></div>` : ''}
    <div class="notes-grid" id="notesGrid"></div>`;
  renderNoteGrid();
}
function renderNoteGrid() {
  const el = $('#notesGrid'); if (!el) return;
  const vis = S.notes.filter(noteMatches);
  el.innerHTML = vis.map(n => {
    const due = noteDue(n), age = noteAge(n);
    const yellow = Math.min(1, noteStage(n) / NOTE_ASK.length);
    return `<article class="note ${due ? 'is-stale' : ''}" data-note="${n.id}" style="--rot:${cardTilt(n.id)}deg${yellow ? `;--age:${yellow.toFixed(2)}` : ''}" title="Klicken zum Bearbeiten">
      ${n.title.trim() ? `<h3 class="note-title">${esc(n.title)}</h3>` : ''}
      ${n.text.trim() ? `<div class="note-text">${esc(n.text)}</div>` : ''}
      <div class="note-meta">bearbeitet ${agoLabel(age)}</div>
      ${due ? `<div class="note-ask"><span>${noteAskText(n)}</span>
        <button data-note-keep="${n.id}">Behalten</button><button class="toss" data-note-toss="${n.id}">Wegwerfen</button></div>` : ''}
    </article>`;
  }).join('') || `<div class="lane-empty notes-empty">${S.notes.length ? 'Keine Notiz passt zum Filter' : 'Noch keine Notizen – „Zettel schreiben“ oder C drücken'}</div>`;
}

/** Notiz bearbeiten; id = null legt eine neue an (nur wenn etwas drinsteht) */
function openNote(id) {
  const n = id ? S.notes.find(x => x.id === id) : null;
  if (id && !n) return;
  let discard = false;
  const m = openModal(`
    <input class="cm-title" id="nmTitle" value="${esc(n?.title || '')}" placeholder="Überschrift (optional)">
    <label class="field"><span>Notiz</span><textarea id="nmText" rows="12" placeholder="Gedanken, Listen, Nummern, Ideen…">${esc(n?.text || '')}</textarea></label>
    <div class="modal-foot">
      <div class="info">${n ? `<span>Angelegt ${new Date(n.created).toLocaleDateString('de-DE')}</span><span>Bearbeitet ${agoLabel(noteAge(n))}</span>` : '<span>Strg+Enter = fertig</span>'}</div>
      ${n ? `<button class="btn danger sq" id="nmDel" title="Wegwerfen">${ic('trash')}</button>` : ''}
      <button class="btn primary" data-close>Fertig</button>
    </div>`, {
    cls: 'note-modal',
    onClose: () => {
      if (discard) return;
      const title = $('#nmTitle', m).value, text = $('#nmText', m).value.replace(/\s+$/, '');
      if (!n) {
        if (title.trim() || text.trim()) mutate(() => { S.notes.unshift({ id: uid(), title: title.trim(), text, created: Date.now(), edited: Date.now(), kept: 0 }); });
        return;
      }
      if (!S.notes.includes(n) || (title.trim() === n.title && text === n.text)) return;
      mutate(() => { n.title = title.trim(); n.text = text; n.edited = Date.now(); n.kept = 0; });
    },
  });
  if (n) $('#nmDel', m).onclick = () => { discard = true; closeModal(); deleteNote(n.id); };
  m.addEventListener('keydown', e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) closeModal(); });
  $('#nmTitle', m).onkeydown = e => { if (e.key === 'Enter' && !e.ctrlKey) { e.preventDefault(); $('#nmText', m).focus(); } };
  (n ? $('#nmText', m) : $('#nmTitle', m)).focus();
}

/** Liste aller fälligen Notizen: Behalten oder Wegwerfen */
function openNoteReview() {
  const m = openModal(`<div class="modal-head"><div><div class="eyebrow">Zettelkasten</div><h2>Noch gebraucht?</h2></div><button class="icon-btn" data-close>${ic('x')}</button></div>
    <p class="muted">Diese Notizen wurden länger nicht bearbeitet. Behalten fragt erst zur nächsten Frist wieder nach.</p>
    <div class="rec-list" id="nrList"></div>
    <div class="modal-foot"><div class="info"></div><button class="btn" data-close>Später fragen</button></div>`, { cls: 'wide' });
  const draw = () => {
    const list = staleNotes();
    if (!list.length) { closeModal(); toast('Zettelkasten aufgeräumt'); return; }
    $('#nrList', m).innerHTML = list.map(n => `<div class="rec-row">
      <span class="rec-ic">${ic('note')}</span>
      <div class="rec-main"><b>${esc(noteTitle(n))}</b><span>${noteAskText(n)}${n.text.trim() && n.title.trim() ? ` · ${esc(short(n.text.replace(/\s+/g, ' '), 70))}` : ''}</span></div>
      <button class="btn sq" data-nr-open="${n.id}" title="Öffnen">${ic('edit')}</button>
      <button class="btn" data-nr-keep="${n.id}">Behalten</button>
      <button class="btn danger" data-nr-toss="${n.id}">${ic('trash')} Wegwerfen</button></div>`).join('');
  };
  $('#nrList', m).onclick = e => {
    let el;
    if ((el = e.target.closest('[data-nr-keep]'))) { keepNote(el.dataset.nrKeep); draw(); }
    else if ((el = e.target.closest('[data-nr-toss]'))) { deleteNote(el.dataset.nrToss); draw(); }
    else if ((el = e.target.closest('[data-nr-open]'))) { closeModal(); openNotes(); openNote(el.dataset.nrOpen); }
  };
  draw();
}
/** Einmal pro Tag von selbst nachfragen, wenn Notizen fällig sind */
function askNotes() {
  const today = todayStr();
  if (!staleNotes().length || S.notesAsked === today) return;
  setTimeout(() => {
    if (modalState || drag || S.notesAsked === today || !staleNotes().length) return;
    S.notesAsked = today; save();
    openNoteReview();
  }, 1200);
}

/* =====================================================================
   Events
   ===================================================================== */
const actions = {
  'plan-next': () => {
    const b = mutate(() => ensureSprint(nextFreeMonday()), b => `${b.name} angelegt`, { undo: true });
    openBoard(b.id);
  },
  'new-board': () => promptBox('Neues Board', { placeholder: 'z. B. Ideen, Projekt X, Einkauf…', ok: 'Anlegen' }, name => {
    const b = mutate(() => createBoard('custom', name));
    openBoard(b.id);
  }),
  recurring: openRecurring,
  notes: () => openNotes(),
  'note-new': () => openNote(null),
  'note-review': () => openNoteReview(),
  settings: openSettings,
  help: openHelp,
  finder: openFinder,
  'toggle-archive': () => { ui.archiveOpen = !ui.archiveOpen; renderSidebar(); },
  'sort-custom': () => setSort('custom'),
  'sort-due': () => setSort('due'),
  'board-menu': (el) => { const r = el.getBoundingClientRect(); boardMenu(board(S.activeBoard), r.right - 240, r.bottom + 6); },
  'add-lane': addLane,
  'review-close': () => { S.review = null; save(); render(); },
  mascot: () => {
    const cur = currentSprint();
    openBoard(cur.id);
    ui.dayFilter = todayStr();
    render();
  },
};

document.addEventListener('click', e => {
  const t = e.target;
  if (t.closest('.overlay, .menu')) return;
  let el;
  if ((el = t.closest('[data-use]'))) { e.stopPropagation(); moveToTarget(el.dataset.use, 'current'); return; }
  if ((el = t.closest('[data-toggle]'))) { e.stopPropagation(); const c = S.cards[el.dataset.toggle]; mutate(() => toggleDone(c)); return; }
  if ((el = t.closest('[data-card-menu]'))) { const r = el.getBoundingClientRect(); cardMenu(S.cards[el.dataset.cardMenu], r.left, r.bottom + 4); return; }
  if ((el = t.closest('.chip-tag'))) { ui.filter = '#' + el.dataset.tag; render(); return; }
  if ((el = t.closest('[data-note-keep]'))) { keepNote(el.dataset.noteKeep); return; }
  if ((el = t.closest('[data-note-toss]'))) { deleteNote(el.dataset.noteToss); return; }
  if ((el = t.closest('.note'))) { openNote(el.dataset.note); return; }
  if ((el = t.closest('.card'))) { openCard(el.dataset.card); return; }
  if ((el = t.closest('[data-open]'))) { openBoard(el.dataset.open); return; }
  if ((el = t.closest('[data-compose]'))) { ui.composer = el.dataset.compose; renderLanes(board(S.activeBoard)); return; }
  if ((el = t.closest('[data-lane-menu]'))) {
    const b = board(S.activeBoard); const r = el.getBoundingClientRect();
    laneMenu(b, b.lanes.find(l => l.id === el.dataset.laneMenu), r.left, r.bottom + 4); return;
  }
  if ((el = t.closest('[data-day]'))) { ui.dayFilter = ui.dayFilter === el.dataset.day ? null : el.dataset.day; render(); return; }
  if ((el = t.closest('[data-act]'))) { actions[el.dataset.act]?.(el, e); }
});

document.addEventListener('mousedown', e => { if (menuEl && !e.target.closest('.menu')) closeMenu(); });

document.addEventListener('contextmenu', e => {
  const el = e.target.closest('.card');
  if (el) { e.preventDefault(); cardMenu(S.cards[el.dataset.card], e.clientX, e.clientY); return; }
  const lane = e.target.closest('.lane-head');
  if (lane) { e.preventDefault(); const b = board(S.activeBoard); laneMenu(b, b.lanes.find(l => l.id === lane.parentElement.dataset.lane), e.clientX, e.clientY); }
});

document.addEventListener('dblclick', e => {
  let el;
  if ((el = e.target.closest('[data-rename-lane]'))) {
    const b = board(S.activeBoard); const l = b.lanes.find(x => x.id === el.dataset.renameLane);
    inlineEdit(el, v => mutate(() => { l.name = v; }));
  } else if ((el = e.target.closest('[data-rename-board]'))) {
    renameBoard(board(S.activeBoard));
  } else if (e.target.classList.contains('lane-body')) {
    ui.composer = e.target.dataset.lane; renderLanes(board(S.activeBoard));
  }
});

document.addEventListener('input', e => {
  if (e.target.id === 'filterInput') { ui.filter = e.target.value; if (S.view === 'notes') renderNoteGrid(); else renderLanes(board(S.activeBoard)); }
});
document.addEventListener('change', e => {
  if (e.target.id === 'goalInput') { board(S.activeBoard).goal = e.target.value; save(); }
});

// Composer: Enter speichert, mehrere Zeilen = mehrere Karten
document.addEventListener('keydown', e => {
  const ta = e.target.closest?.('[data-composer]');
  if (!ta) return;
  if (e.key === 'Escape') { e.stopPropagation(); ui.composer = null; renderLanes(board(S.activeBoard)); return; }
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    const lines = ta.value.split('\n').map(x => x.trim()).filter(Boolean);
    if (!lines.length) return;
    const b = board(S.activeBoard);
    // Ist ein Tag in der Wochenleiste gewählt, wird er zur Fälligkeit (ein @datum in der Eingabe hat Vorrang)
    mutate(() => lines.forEach(line => { const p = parseQuick(line, b); addCard({ ...p, due: p.due || ui.dayFilter || '', title: p.title || line, boardId: b.id, laneId: ta.dataset.composer }); }),
      lines.length > 1 ? `${lines.length} Karten angelegt` : null);
  }
}, true);
document.addEventListener('focusout', e => {
  const ta = e.target.closest?.('[data-composer]');
  if (ta && !ta.value.trim()) setTimeout(() => {
    if (ui.composer === ta.dataset.composer && !document.activeElement?.closest('[data-composer]')) { ui.composer = null; if (!drag) renderLanes(board(S.activeBoard)); }
  }, 150);
});

document.addEventListener('mouseover', e => { const c = e.target.closest?.('.card'); ui.hoverCard = c ? c.dataset.card : null; });

document.addEventListener('keydown', e => {
  const k = e.key;
  const mod = e.ctrlKey || e.metaKey;
  if (mod && k.toLowerCase() === 'k') { e.preventDefault(); openFinder(); return; }
  if (k === 'Escape') {
    if (menuEl) closeMenu();
    else if (modalState) closeModal();
    else if (ui.filter || ui.dayFilter) { ui.filter = ''; ui.dayFilter = null; render(); }
    return;
  }
  if (e.target.closest('input, textarea, select, [contenteditable="true"]') || modalState) return;
  if (mod && k.toLowerCase() === 'z') { e.preventDefault(); doUndo(); return; }
  if (e.altKey && /^[1-9]$/.test(k)) {
    e.preventDefault();
    const items = $$('#sidebar [data-open]');
    const it = items[+k - 1]; if (it) openBoard(it.dataset.open);
    return;
  }
  if (mod || e.altKey) return;

  const c = ui.hoverCard && S.cards[ui.hoverCard];
  if (c) {
    const b = board(c.boardId);
    const handled = (() => {
      switch (k.toLowerCase()) {
        case 'e': case 'enter': openCard(c.id); return true;
        case 'b': ui.hoverCard = null; moveToTarget(c.id, 'backlog'); return true;
        case 'w': ui.hoverCard = null; moveToTarget(c.id, 'current'); return true;
        case 'n': ui.hoverCard = null; moveToTarget(c.id, 'next'); return true;
        case 'x': case ' ': mutate(() => toggleDone(c)); flashCard(c.id); return true;
        case 'd': mutate(() => duplicateCard(c), 'Karte dupliziert'); return true;
        case 'delete': case 'backspace': ui.hoverCard = null; deleteCard(c.id); return true;
        case 'arrowleft': case 'arrowright': {
          const i = b.lanes.findIndex(l => l.id === c.laneId) + (k === 'ArrowRight' ? 1 : -1);
          if (i >= 0 && i < b.lanes.length) { mutate(() => moveCardTo(c, b.id, b.lanes[i].id, 0)); flashCard(c.id); }
          return true;
        }
        case 'arrowup': case 'arrowdown': {
          if (sortsByDue(b, laneOf(c))) { sortHint(); return true; }
          const list = laneCards(b.id, c.laneId); const i = list.indexOf(c) + (k === 'ArrowDown' ? 1 : -1);
          if (i >= 0 && i < list.length) { mutate(() => moveCardTo(c, b.id, c.laneId, i)); flashCard(c.id); }
          return true;
        }
      }
      return false;
    })();
    if (handled) { e.preventDefault(); return; }
  }
  switch (k) {
    case '/': e.preventDefault(); $('#filterInput')?.focus(); break;
    case 'c': case 'C': e.preventDefault(); if (S.view === 'notes') { openNote(null); break; } ui.composer = board(S.activeBoard).lanes[0].id; renderLanes(board(S.activeBoard)); break;
    case '?': openHelp(); break;
    case 'r': case 'R': openRecurring(); break;
  }
});

/* ---------- Drag & Drop ---------- */
const ph = document.createElement('div');
ph.className = 'ph';

function showDock() {
  const cur = currentSprint();
  const nextWk = weekKey(addDays(planDate(), 7));
  const items = [
    { t: 'backlog', label: 'Backlog', icon: 'inbox', skip: backlog().id === S.activeBoard },
    { t: 'current', label: 'Diese Woche', small: cur?.name, icon: 'calendar', skip: cur?.id === S.activeBoard },
    { t: 'next', label: 'Nächste Woche', small: `KW ${isoWeek(addDays(planDate(), 7)).w}`, icon: 'next', skip: sprintFor(nextWk)?.id === S.activeBoard },
    ...S.boards.filter(b => b.type === 'custom' && b.id !== S.activeBoard).slice(0, 4).map(b => ({ t: b.id, label: b.name, icon: 'board' })),
  ].filter(x => !x.skip);
  const fromPool = isPool(board(S.cards[drag.id]?.boardId));
  const tube = (cls, drop, icon, label, small = '') =>
    `<div class="dock-item ${cls}" data-drop="${drop}"><span class="tube">${ic(icon)}</span><span>${esc(label)}${small ? `<small>${esc(small)}</small>` : ''}</span></div>`;
  $('#dock').innerHTML = `<div class="dock-plate">Rohr-<br>post</div>`
    + (fromPool ? `<div class="dock-hint">Kopie nach …</div>` : '')
    + items.map(x => tube('', x.t, x.icon, x.label, x.small)).join('')
    + `<div class="dock-sep"></div>${fromPool ? '' : tube('done', '@done', 'check', 'Erledigt')}${tube('trash', '@trash', 'trash', 'Löschen')}`;
  $('#dock').classList.add('show');
}
function endDrag() {
  if (!drag) return;
  $('.card.dragging')?.classList.remove('dragging');
  document.body.classList.remove('is-dragging');
  $$('.drop-hover').forEach(x => x.classList.remove('drop-hover'));
  ph.parentElement?.classList.remove('has-ph');
  ph.remove();
  $('#dock').classList.remove('show');
  drag = null;
  if (renderPending) { renderPending = false; render(); }
}

document.addEventListener('dragstart', e => {
  const el = e.target.closest?.('.card');
  if (!el) return;
  drag = { id: el.dataset.card };
  closeMenu();
  e.dataTransfer.effectAllowed = 'move';
  e.dataTransfer.setData('text/plain', drag.id);
  ph.style.height = el.offsetHeight + 'px';
  setTimeout(() => { el.classList.add('dragging'); document.body.classList.add('is-dragging'); showDock(); }, 0);
});

document.addEventListener('dragover', e => {
  if (!drag) return;
  const tgt = e.target.closest('[data-drop]');
  $$('.drop-hover').forEach(x => { if (x !== tgt) x.classList.remove('drop-hover'); });
  if (tgt) {
    e.preventDefault();
    tgt.classList.add('drop-hover');
    ph.parentElement?.classList.remove('has-ph');
    ph.remove();
    return;
  }
  const lane = e.target.closest('.lane');
  if (!lane) return;
  e.preventDefault();
  const body = $('.lane-body', lane);
  const cards = $$('.card:not(.dragging)', body);
  const before = cards.find(c => { const r = c.getBoundingClientRect(); return e.clientY < r.top + r.height / 2; });
  if (ph.parentElement !== body) { ph.parentElement?.classList.remove('has-ph'); body.classList.add('has-ph'); }
  if (before) { if (ph.nextElementSibling !== before) body.insertBefore(ph, before); }
  else if (ph !== body.lastElementChild || ph.parentElement !== body) {
    const empty = $('.lane-empty', body);
    body.insertBefore(ph, empty || null);
  }
  // Auto-Scroll in langen Spalten
  const r = body.getBoundingClientRect();
  if (e.clientY < r.top + 40) body.scrollTop -= 12;
  else if (e.clientY > r.bottom - 40) body.scrollTop += 12;
});

document.addEventListener('drop', e => {
  if (!drag) return;
  e.preventDefault();
  const c = S.cards[drag.id];
  const tgt = e.target.closest('[data-drop]');
  if (tgt) {
    const t = tgt.dataset.drop;
    endDrag();
    if (t === '@trash') deleteCard(c.id);
    else if (t === '@done') { if (!isDone(c) && !isPool(board(c.boardId))) mutate(() => toggleDone(c), `„${short(c.title)}“ erledigt ✓`); }
    else moveToTarget(c.id, t);
    return;
  }
  const lane = e.target.closest('.lane');
  if (lane && ph.parentElement) {
    // Position: Karte direkt nach dem Platzhalter bestimmt den Index
    let next = ph.nextElementSibling;
    while (next && (!next.classList.contains('card') || next.dataset.card === c.id)) next = next.nextElementSibling;
    const laneId = lane.dataset.lane;
    const tb = board(S.activeBoard);
    if (c.boardId === tb.id && c.laneId === laneId && sortsByDue(tb, tb.lanes.find(l => l.id === laneId))) { endDrag(); sortHint(); return; }
    const list = laneCards(S.activeBoard, laneId).filter(x => x !== c);
    const idx = next ? list.findIndex(x => x.id === next.dataset.card) : list.length;
    endDrag();
    mutate(() => moveCardTo(c, S.activeBoard, laneId, idx < 0 ? list.length : idx));
    return;
  }
  endDrag();
});
document.addEventListener('dragend', endDrag);

/* =====================================================================
   Start & Automatik-Takt
   ===================================================================== */
function seed() {
  S = freshState();
  S.boards.push(createBoard('backlog', 'Backlog', {}, false));
  ensurePool();
  ensureSprints();
  S.recurring.push({
    id: uid(), title: 'Wochenplanung', desc: 'Kurz die Woche aufsetzen.', tags: ['routine'], prio: 2, lane: 0, active: true, gen: [], created: Date.now(),
    checklist: ['Backlog durchgehen', 'Sprint-Ziel festlegen', 'Termine checken'], rule: { type: 'sprint', day: 1 },
  });
  for (const b of activeSprints()) generateRecurring(b, { fromDate: todayStr() });
  const cur = currentSprint(), bl = backlog();
  const l0 = cur.lanes[0].id;
  addCard({ boardId: cur.id, laneId: l0, title: 'Willkommen! Klick mich an ✨', tags: ['tipp'], desc: 'Karten öffnen sich per Klick. Drück ? für alle Tastenkürzel.' });
  addCard({ boardId: cur.id, laneId: l0, title: 'Maus auf eine Karte + N → nächste Woche', tags: ['tipp'], prio: 1 });
  addCard({ boardId: cur.id, laneId: cur.lanes[1].id, title: 'Karte ziehen → unten erscheint das Drop-Dock', tags: ['tipp'], prio: 2 });
  addCard({ boardId: cur.id, laneId: l0, title: 'Wiederkehrende Tasks unter **Automatisierung** einrichten', tags: ['tipp'], due: ymd(addDays(thisMonday(), 4)) });
  addCard({ boardId: bl.id, laneId: bl.lanes[0].id, title: 'Einmalige Aufgaben ohne feste Woche landen hier', tags: ['tipp'] });
  const pl = pool();
  addCard({ boardId: pl.id, laneId: pl.lanes[0].id, title: 'Wohnung putzen', tags: ['haushalt'], checklist: [{ t: 'Staubsaugen', d: false }, { t: 'Bad', d: false }, { t: 'Küche', d: false }] });
  addCard({ boardId: pl.id, laneId: pl.lanes[0].id, title: 'Wäsche waschen', tags: ['haushalt'] });
  addCard({ boardId: pl.id, laneId: pl.lanes[0].id, title: 'Vorlage in einen Sprint ziehen → Kopie, Original bleibt', tags: ['tipp'] });
  S.activeBoard = cur.id;
}

/** Wochenwechsel ausführen; bei abgeschlossenen Wochen zum neuen Sprint springen und den Rückblick zeigen */
function rollWeek() {
  const prevActive = board(S.activeBoard);
  const r = ensureSprints();
  if (r.rolled.length) {
    if (!prevActive || prevActive.archived) S.activeBoard = currentSprint().id;
    const last = r.rolled.filter(x => x.result?.total).sort((a, b) => b.start.localeCompare(a.start))[0];
    if (last) S.review = last.id;
  }
  return r;
}
const rollMsg = r => `Neue Woche! ${currentSprint().name} läuft${r.moved ? ` · ${r.moved} offene Karte${r.moved > 1 ? 'n' : ''} übernommen` : ''}`;

/** Laufende Woche vor Sonntagabend beenden, damit die nächste schon geplant werden kann */
function closeWeekEarly(b) {
  const open = cardsOf(b.id).filter(c => !isDone(c) && !(c.recurringId && S.settings.skipRecurringRollover)).length;
  const next = `KW ${isoWeek(addDays(mondayOf(new Date()), 7)).w}`;
  const carry = S.settings.rollover ? (open ? `${open} offene Karte${open > 1 ? 'n wandern' : ' wandert'} in die ${next}.` : 'Es gibt keine offenen Karten.') : 'Offene Karten bleiben im alten Sprint.';
  confirmBox(`${b.name} jetzt abschließen?`, `Der Sprint wird ausgewertet und archiviert, ${next} wird zur aktuellen Woche. ${carry}`, 'Abschließen',
    () => mutate(() => { S.closedWeek = b.week; return rollWeek(); }, rollMsg));
}

function tick(initial = false) {
  const wk = weekKey(planDate()), day = todayStr();
  askNotes();
  if (!initial && wk === ui.lastWeek && day === ui.lastDay) return;
  ui.lastWeek = wk; ui.lastDay = day;
  if (S.closedWeek && S.closedWeek < weekKey(new Date())) delete S.closedWeek;
  const r = rollWeek();
  const shifted = shiftDayLanes();
  if (r.rolled.length) toast(rollMsg(r));
  else if (shifted) toast(`${shifted} fällige Karte${shifted > 1 ? 'n' : ''} nach „Heute“ gerückt`);
  save();
  render();
}

(async function init() {
  const fresh = await load();
  ui.mascotSrc = await findMascotImage();
  tick(true);
  if (fresh) save();
  setInterval(() => tick(), 30 * 1000);
  if (serverMode) setInterval(() => fetch('api/ping').catch(() => {}), 30 * 1000);
})();
