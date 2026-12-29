// Draws every profile card twice (light and dark) into profile/cards/ and writes README.md.
// Every card is a standalone SVG with its own CSS animation. No JavaScript, no outside files.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import subsetFont from 'subset-font';
import * as simpleIcons from 'simple-icons';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const cfg = JSON.parse(fs.readFileSync(path.join(here, 'config.json'), 'utf8'));
const outDir = process.env.CARDS_DIR ? path.resolve(process.env.CARDS_DIR) : path.join(here, 'cards');
fs.mkdirSync(outDir, { recursive: true });
const T = cfg.loopSeconds || 14;

// ---------- colours ----------
const PAL = {
  light: { card: '#FBF3EC', border: '#EAD3CC', text: '#1E0B0C', text2: '#7A5E5A', sq: ['#F1E2DD', '#F7C6BF', '#F08A80', '#E1141A', '#9A0B10'] },
  dark: { card: '#140A0B', border: '#2E1A1C', text: '#FBF3EC', text2: '#A98F8B', sq: ['#24100F', '#5A0D12', '#9A1218', '#E1141A', '#FF5A5E'] }
};
if (cfg.theme === 'navy') {
  const NAVY = { card: '#0F1A2B', border: '#1E3A4F', text: '#E6EDF3', text2: '#7B8CA3', sq: ['#13263A', '#134E4A', '#0F766E', '#2DD4BF', '#99F6E4'] };
  PAL.light = NAVY; PAL.dark = NAVY;
}
const ACCENT = process.env.ACCENT || cfg.accent || null;
const hex2rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const rgb2hex = (r) => '#' + r.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
const mix = (a, b, t) => { const x = hex2rgb(a), y = hex2rgb(b); return rgb2hex(x.map((v, i) => v + (y[i] - v) * t)); };
if (ACCENT) {
  const W = '#FFFFFF', K = '#000000';
  PAL.light = { card: mix(ACCENT, W, 0.95), border: mix(ACCENT, W, 0.82), text: mix(ACCENT, K, 0.88), text2: mix(mix(ACCENT, K, 0.55), '#808080', 0.5), sq: [mix(ACCENT, W, 0.88), mix(ACCENT, W, 0.7), mix(ACCENT, W, 0.38), ACCENT, mix(ACCENT, K, 0.38)] };
  PAL.dark = { card: mix(ACCENT, K, 0.93), border: mix(ACCENT, K, 0.8), text: mix(ACCENT, W, 0.93), text2: mix(mix(ACCENT, W, 0.5), '#808080', 0.5), sq: [mix(ACCENT, K, 0.86), mix(ACCENT, K, 0.65), mix(ACCENT, K, 0.35), ACCENT, mix(ACCENT, W, 0.38)] };
}
const ramp7 = (th) => { const s = PAL[th].sq; return Array.from({ length: 7 }, (_, i) => mix(s[1], s[4], i / 6)); };

// ---------- helpers ----------
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const fmt = (n) => Number(n).toLocaleString('en-US');
const fmtDate = (s) => new Date(s + 'T00:00:00Z').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function hash7(s) { let h = 2166136261; for (const ch of s) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return (h >>> 0).toString(16).padStart(8, '0').slice(0, 7); }
function wrap(text, max) { const words = text.split(' '); const lines = []; let cur = ''; for (const w of words) { if ((cur + ' ' + w).trim().length > max) { lines.push(cur); cur = w; } else cur = (cur + ' ' + w).trim(); } if (cur) lines.push(cur); return lines; }

// ---------- 5x7 pixel font ----------
const GLYPHS = {
  A: [' ### ', '#   #', '#   #', '#####', '#   #', '#   #', '#   #'], B: ['#### ', '#   #', '#   #', '#### ', '#   #', '#   #', '#### '],
  C: [' ####', '#    ', '#    ', '#    ', '#    ', '#    ', ' ####'], D: ['#### ', '#   #', '#   #', '#   #', '#   #', '#   #', '#### '],
  E: ['#####', '#    ', '#    ', '#### ', '#    ', '#    ', '#####'], F: ['#####', '#    ', '#    ', '#### ', '#    ', '#    ', '#    '],
  G: [' ####', '#    ', '#    ', '#  ##', '#   #', '#   #', ' ####'], H: ['#   #', '#   #', '#   #', '#####', '#   #', '#   #', '#   #'],
  I: ['#####', '  #  ', '  #  ', '  #  ', '  #  ', '  #  ', '#####'], J: ['    #', '    #', '    #', '    #', '    #', '#   #', ' ### '],
  K: ['#   #', '#  # ', '# #  ', '##   ', '# #  ', '#  # ', '#   #'], L: ['#    ', '#    ', '#    ', '#    ', '#    ', '#    ', '#####'],
  M: ['#   #', '## ##', '# # #', '# # #', '#   #', '#   #', '#   #'], N: ['#   #', '##  #', '# # #', '#  ##', '#   #', '#   #', '#   #'],
  O: [' ### ', '#   #', '#   #', '#   #', '#   #', '#   #', ' ### '], P: ['#### ', '#   #', '#   #', '#### ', '#    ', '#    ', '#    '],
  Q: [' ### ', '#   #', '#   #', '#   #', '# # #', '#  # ', ' ## #'], R: ['#### ', '#   #', '#   #', '#### ', '# #  ', '#  # ', '#   #'],
  S: [' ####', '#    ', '#    ', ' ### ', '    #', '    #', '#### '], T: ['#####', '  #  ', '  #  ', '  #  ', '  #  ', '  #  ', '  #  '],
  U: ['#   #', '#   #', '#   #', '#   #', '#   #', '#   #', ' ### '], V: ['#   #', '#   #', '#   #', '#   #', '#   #', ' # # ', '  #  '],
  W: ['#   #', '#   #', '#   #', '# # #', '# # #', '## ##', '#   #'], X: ['#   #', '#   #', ' # # ', '  #  ', ' # # ', '#   #', '#   #'],
  Y: ['#   #', '#   #', ' # # ', '  #  ', '  #  ', '  #  ', '  #  '], Z: ['#####', '    #', '   # ', '  #  ', ' #   ', '#    ', '#####'],
  ' ': ['     ', '     ', '     ', '     ', '     ', '     ', '     ']
};
function nameCells(name) {
  const cells = []; let x = 0;
  for (const ch of name.toUpperCase()) {
    const g = GLYPHS[ch] || GLYPHS[' '];
    for (let r = 0; r < 7; r++) for (let c = 0; c < 5; c++) if (g[r][c] === '#') cells.push([x + c, r]);
    x += 6;
  }
  return { cells, cols: x - 1 };
}

// ---------- data (real or sample) ----------
function sampleData() {
  const r = rng(20261228);
  const end = new Date(); end.setUTCHours(0, 0, 0, 0);
  const start = new Date(end); start.setUTCDate(start.getUTCDate() - 52 * 7 - end.getUTCDay());
  const calendar = [];
  let streak = 0;
  for (let d = new Date(start); d <= end; d.setUTCDate(d.getUTCDate() + 1)) {
    const wd = d.getUTCDay();
    const active = streak > 0 ? r() < 0.86 : r() < 0.5;
    streak = active ? streak + 1 : 0;
    const base = wd === 0 || wd === 6 ? 0.35 : 1;
    const count = active ? Math.max(1, Math.round(base * (1 + r() * 11) * (r() < 0.12 ? 2 : 1))) : 0;
    calendar.push({ date: d.toISOString().slice(0, 10), count, weekday: wd });
  }
  const total = calendar.reduce((a, b) => a + b.count, 0);
  return {
    sample: true, login: cfg.username, followers: 0,
    totals: { commits: Math.round(total * 0.8), prs: 64, issues: 18, stars: 23, repos: 17 },
    contributions: total, calendar,
    languages: [{ name: 'Python', size: 62 }, { name: 'TypeScript', size: 14 }, { name: 'JavaScript', size: 9 }, { name: 'Shell', size: 6 }, { name: 'HTML', size: 5 }, { name: 'Other', size: 4 }]
  };
}
const dataFile = path.join(here, 'data', 'github.json');
const DATA = fs.existsSync(dataFile) ? JSON.parse(fs.readFileSync(dataFile, 'utf8')) : sampleData();
const SAMPLE = !!DATA.sample;

function streaks(cal) {
  let longest = { len: 0, start: 0, end: -1 }, run = 0, runStart = 0;
  cal.forEach((d, i) => {
    if (d.count > 0) { if (run === 0) runStart = i; run++; if (run > longest.len) longest = { len: run, start: runStart, end: i }; } else run = 0;
  });
  let i = cal.length - 1;
  if (i >= 0 && cal[i].count === 0) i--;
  let cur = 0, curEnd = i;
  while (i >= 0 && cal[i].count > 0) { cur++; i--; }
  return { longest, current: { len: cur, start: i + 1, end: curEnd } };
}
function percents(langs) {
  const total = langs.reduce((a, b) => a + b.size, 0) || 1;
  let top = langs.slice(0, 5); const rest = langs.slice(5).reduce((a, b) => a + b.size, 0);
  const other = langs.find((l) => l.name === 'Other');
  if (other && top.indexOf(other) < 0) top.push(other);
  if (rest > 0 && !top.find((l) => l.name === 'Other')) top.push({ name: 'Other', size: rest });
  const raw = top.map((l) => (l.size / total) * 100);
  const base = raw.map(Math.floor);
  let left = 100 - base.reduce((a, b) => a + b, 0);
  const order = raw.map((v, i) => [v - Math.floor(v), i]).sort((a, b) => b[0] - a[0]);
  for (let k = 0; left > 0 && k < order.length; k++, left--) base[order[k][1]]++;
  return top.map((l, i) => ({ name: l.name, pct: base[i] })).filter((l) => l.pct > 0);
}

// ---------- photo to squares ----------
async function photoGrid() {
  const th0 = -1;
  const { crop, file } = cfg.photo;
  const img = sharp(path.join(here, file));
  const src = crop ? img.extract(crop) : img.extract({ left: 0, top: 0, width: 285, height: 285 });
  const buf = await src.modulate({ saturation: 0.5 }).sharpen({ sigma: 1.0, m1: 1.2, m2: 2 }).resize(40, 40, { fit: 'fill', kernel: 'lanczos3' }).removeAlpha().raw().toBuffer();
  const lum = [];
  for (let i = 0; i < 1600; i++) lum.push(0.299 * buf[i * 3] + 0.587 * buf[i * 3 + 1] + 0.114 * buf[i * 3 + 2]);
  const inside = lum.map((_, i) => Math.hypot((i % 40) - 19.5, Math.floor(i / 40) - 19.5) < 19.2);
  const sorted = lum.filter((_, i) => inside[i]).sort((a, b) => a - b);
  const lo = sorted[Math.floor(sorted.length * 0.02)], hi = sorted[Math.floor(sorted.length * 0.98)];
  const norm = lum.map((v, i) => (inside[i] ? Math.pow(Math.min(1, Math.max(0, (v - lo) / Math.max(1, hi - lo))), 1.0) : th0));
  return { full: true, norm };
}

// ---------- fonts ----------
const fontFile = (w) => fs.readFileSync(path.join(root, 'node_modules/@fontsource/jetbrains-mono/files', `jetbrains-mono-latin-${w}-normal.woff2`));
const FONTS = { 400: fontFile(400), 700: fontFile(700) };

// ---------- logos ----------
function logo(item, x, y, size, fill, th) {
  const icon = simpleIcons[item.icon];
  if (icon) return `<g transform="translate(${x} ${y}) scale(${size / 24})"><path d="${icon.path}" fill="${fill}"/></g>`;
  const s = size;
  return `<g transform="translate(${x} ${y})"><rect x="1.5" y="1.5" width="${s - 3}" height="${s - 3}" rx="${s * 0.2}" fill="none" stroke="${fill}" stroke-width="2.4"/><text x="${s / 2}" y="${s * 0.66}" text-anchor="middle" font-size="${s * 0.46}" font-weight="700" fill="${fill}">${esc(item.fallback || '?')}</text></g>`;
}

// ---------- card builder ----------
class Card {
  constructor(name, w, h, th, alt) { this.name = name; this.w = w; this.h = h; this.th = th; this.p = PAL[th]; this.alt = alt; this.parts = []; this.chars = new Set(); this.bold = false; this.delays = new Set(); }
  d(sec) { const n = Math.round(sec * 50); this.delays.add(n); return 'd' + n; }
  add(s) { this.parts.push(s); return this; }
  text(x, y, str, o = {}) {
    const { size = 18, fill = this.p.text, weight = 400, anchor = 'start', cls = '', extra = '' } = o;
    for (const ch of String(str)) this.chars.add(ch);
    if (weight === 700) this.bold = true;
    this.parts.push(`<text x="${x}" y="${y}" font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}"${cls ? ` class="${cls}"` : ''} ${extra}>${esc(str)}</text>`);
  }
  sq(x, y, s, fill, cls = '', rx = 2) { this.parts.push(`<rect x="${x}" y="${y}" width="${s}" height="${s}" rx="${rx}" fill="${fill}"${cls ? ` class="${cls}"` : ''}/>`); }
  shell() { if (process.env.FLAT) return ''; return `<rect x="0.5" y="0.5" width="${this.w - 1}" height="${this.h - 1}" rx="14" fill="${this.p.card}" stroke="${this.p.border}"/>`; }
  async finish() {
    const text = [...this.chars].join('') + ' ';
    const faces = [];
    for (const w of this.bold ? [400, 700] : [400]) {
      const sub = await subsetFont(FONTS[w], text, { targetFormat: 'woff2' });
      faces.push(`@font-face{font-family:'JB_${this.name}';font-weight:${w};src:url(data:font/woff2;base64,${sub.toString('base64')}) format('woff2')}`);
    }
    const dcss = [...this.delays].sort((a, b) => a - b).map((n) => `.d${n}{animation-delay:${(n / 50).toFixed(2)}s}`).join('');
    const css = `${faces.join('')}
svg.c-${this.name} text,.c-${this.name} text{font-family:'JB_${this.name}',ui-monospace,Menlo,Consolas,monospace}
.s,.fl,.dr,.tx,.gr,.lit{animation-duration:${T}s;animation-iteration-count:infinite;animation-fill-mode:both;animation-timing-function:ease-out}
.s,.fl,.dr{transform-box:fill-box;transform-origin:center}
.s{animation-name:pop}.fl{animation-name:flip}.dr{animation-name:drop}.tx{animation-name:fade}.lit{animation-name:lit}
.gr{animation-name:grow;transform-box:fill-box;transform-origin:50% 0}
.sw{animation:sweep ${T}s linear infinite both}
.cv{transform-box:fill-box;transform-origin:100% 50%;animation:type ${T}s steps(22,end) infinite both}
@keyframes pop{0%{opacity:0;transform:scale(.2)}3%{opacity:1;transform:scale(1.15)}5%{transform:scale(1)}90%{opacity:1;transform:scale(1)}95%,100%{opacity:0;transform:scale(.2)}}
@keyframes flip{0%{opacity:0;transform:scaleX(0)}4%{opacity:1;transform:scaleX(1.06)}6%{transform:scaleX(1)}90%{opacity:1;transform:scaleX(1)}95%,100%{opacity:0;transform:scaleX(0)}}
@keyframes drop{0%{opacity:0;transform:translateY(-70px)}5%{opacity:1;transform:translateY(4px)}7%{transform:translateY(0)}90%{opacity:1;transform:translateY(0)}95%,100%{opacity:0;transform:translateY(0)}}
@keyframes fade{0%{opacity:0;transform:translateX(-14px)}5%{opacity:1;transform:translateX(0)}90%{opacity:1;transform:translateX(0)}95%,100%{opacity:0}}
@keyframes lit{0%,4%{opacity:0}8%{opacity:1}90%{opacity:1}95%,100%{opacity:0}}
@keyframes grow{0%{transform:scaleY(0)}14%{transform:scaleY(1)}90%{transform:scaleY(1)}95%,100%{transform:scaleY(0)}}
@keyframes sweep{0%,22%{transform:translateX(-170px);opacity:0}26%{opacity:1}42%{opacity:1}46%,100%{transform:translateX(900px);opacity:0}}
@keyframes type{0%,3%{transform:scaleX(1)}20%,90%{transform:scaleX(0)}95%,100%{transform:scaleX(1)}}
${dcss}${this.extraCss || ''}
@media (prefers-reduced-motion:reduce){.s,.fl,.dr,.tx,.gr,.lit,.sw,.cv{animation:none!important}.sw,.cv{display:none}}`;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" class="c-${this.name}" width="${this.w}" height="${this.h}" viewBox="0 0 ${this.w} ${this.h}" role="img" aria-label="${esc(this.alt)}"><title>${esc(this.alt)}</title><style>${css.replace(/\n/g, '')}</style>${this.shell()}${this.parts.join('')}</svg>`;
    fs.writeFileSync(path.join(outDir, `${this.name}-${this.th}.svg`), svg);
    return svg.length;
  }
}
const sampleTag = (c, x, y) => { if (SAMPLE) c.text(x, y, 'Sample data', { size: 13, fill: c.p.text2, anchor: 'end' }); };

// ---------- 1. header ----------
async function cardHeader(th, photo) {
  const c = new Card('header', 1280, 420, th, `${cfg.name}, ${cfg.role}, ${cfg.location}`);
  const P = c.p, R = ramp7(th);
  const px0 = 30, py0 = 10, pitch = 10;
  for (let i = 0; i < 1600; i++) {
    const gx = i % 40, gy = Math.floor(i / 40);
    let fill = P.sq[0], cls = '';
    { if (photo.norm[i] >= 0) { const n = th === 'dark' ? photo.norm[i] : 1 - photo.norm[i]; fill = n < 0.04 ? P.sq[0] : R[Math.round(n * 6)]; } }
    const dist = Math.hypot(gx - 20, gy - 20);
    cls = 's ' + c.d(Math.min(2.6, dist * 0.09));
    c.sq(px0 + gx * pitch, py0 + gy * pitch, 8, fill, cls, 2);
  }
  // name grid
  const { cells, cols } = nameCells(cfg.name);
  const gx0 = 470, gy0 = 96, gp = 16;
  const r = rng(7);
  const lit = new Set(cells.map(([x, y]) => x + ',' + y));
  const totalCols = Math.max(cols, 49);
  for (let x = 0; x < totalCols; x++) for (let y = 0; y < 7; y++) {
    const roll = r(); const lvl = roll < 0.78 ? 0 : roll < 0.95 ? 1 : 2;
    c.sq(gx0 + x * gp, gy0 + y * gp, 13, P.sq[lvl], '', 3);
  }
  for (const [x, y] of cells) c.sq(gx0 + x * gp, gy0 + y * gp, 13, P.sq[4], 's ' + c.d(0.3 + x * 0.06), 3);
  const gw = totalCols * gp;
  c.add(`<defs><clipPath id="gclip"><rect x="${gx0}" y="${gy0 - 4}" width="${gw}" height="${7 * gp + 8}"/></clipPath><linearGradient id="sw" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity="${th === 'dark' ? 0.28 : 0.5}"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>`);
  c.add(`<g clip-path="url(#gclip)"><rect class="sw" opacity="0" x="${gx0}" y="${gy0 - 4}" width="150" height="${7 * gp + 8}" fill="url(#sw)"/></g>`);
  c.text(gx0, 258, cfg.role, { size: 24, weight: 700, cls: 'tx ' + c.d(1.4) });
  c.text(gx0, 292, cfg.location, { size: 18, fill: P.text2, cls: 'tx ' + c.d(1.7) });
  let bx = gx0;
  cfg.badges.forEach((b, i) => {
    const w = b.length * 9.1 + 28;
    c.add(`<g class="tx ${c.d(2 + i * 0.25)}"><rect x="${bx}" y="318" width="${w}" height="34" rx="8" fill="none" stroke="${P.sq[3]}" stroke-width="1.5"/></g>`);
    c.text(bx + 14, 341, b, { size: 15, fill: P.text, cls: 'tx ' + c.d(2 + i * 0.25) });
    bx += w + 12;
  });
  c.text(gx0, 392, `github.com/${cfg.username}`, { size: 15, fill: P.text2, cls: 'tx ' + c.d(2.9) });
  return c.finish();
}

// ---------- 2. about ----------
async function cardAbout(th) {
  const items = cfg.about;
  const rowH = 58, top = 96, h = top + items.length * rowH + 22;
  const c = new Card('about', 1280, h, th, 'About me as a git log: ' + items.map((i) => i.message).join('; '));
  const P = c.p;
  [0, 1, 2].forEach((i) => c.sq(24 + i * 22, 20, 12, [P.sq[3], P.sq[2], P.sq[1]][i], '', 3));
  c.text(110, 32, '$ git log --graph --oneline', { size: 18, fill: P.text2 });
  const gx = 62;
  c.add(`<rect class="gr" x="${gx - 1}" y="${top - 10}" width="2" height="${(items.length - 1) * rowH + 4}" fill="${P.sq[2]}"/>`);
  items.forEach((it, i) => {
    const y = top + i * rowH + 12, dl = 0.4 + i * 0.55;
    const hash = hash7(it.message + it.date);
    c.add(`<g class="s ${c.d(dl)}"><rect x="${gx - 8}" y="${y - 20}" width="16" height="16" rx="3" fill="${i === 0 ? P.sq[4] : P.sq[3]}"/></g>`);
    c.text(gx + 30, y - 6, hash, { size: 20, fill: P.sq[3], cls: 'tx ' + c.d(dl + 0.1) });
    let x = gx + 30 + 7 * 12 + 16;
    if (i === 0) { const ref = '(HEAD -> main)'; c.text(x, y - 6, ref, { size: 20, fill: P.sq[4], weight: 700, cls: 'tx ' + c.d(dl + 0.15) }); x += ref.length * 12 + 14; }
    c.text(x, y - 6, it.message, { size: 20, fill: P.text, cls: 'tx ' + c.d(dl + 0.2) });
    c.text(1256, y - 6, it.date, { size: 17, fill: P.text2, anchor: 'end', cls: 'tx ' + c.d(dl + 0.25) });
  });
  return c.finish();
}

// ---------- 3. stack ----------
async function cardStack(th) {
  const items = cfg.stack, perRow = 8, tw = 143, th2 = 112, gap = 12;
  const rows = Math.ceil(items.length / perRow), h = 66 + rows * (th2 + gap) + 12;
  const c = new Card('stack', 1280, h, th, 'Tools I work with: ' + items.map((i) => i.name).join(', '));
  const P = c.p;
  c.text(24, 38, '$ ls stack/', { size: 18, fill: P.text2 });
  items.forEach((it, i) => {
    const col = i % perRow, row = Math.floor(i / perRow);
    const x = 24 + col * (tw + gap), y = 56 + row * (th2 + gap);
    const dl = 0.2 + i * 0.16;
    c.add(`<g class="fl ${c.d(dl)}"><rect x="${x}" y="${y}" width="${tw}" height="${th2}" rx="10" fill="${P.sq[0]}" stroke="${P.border}"/>${logo(it, x + tw / 2 - 20, y + 18, 40, P.text, th)}</g>`);
    c.text(x + tw / 2, y + th2 - 20, it.name, { size: 16, anchor: 'middle', cls: 'tx ' + c.d(dl + 0.15) });
  });
  return c.finish();
}

// ---------- 4. stats ----------
async function cardStats(th) {
  const t = DATA.totals;
  const metrics = [['commits', t.commits], ['PRs', t.prs], ['issues', t.issues], ['stars', t.stars], ['repos', t.repos]];
  const c = new Card('stats', 630, 340, th, 'GitHub stats: ' + metrics.map(([k, v]) => `${fmt(v)} ${k}`).join(', '));
  const P = c.p;
  c.text(24, 38, '$ gh stats', { size: 18, fill: P.text2 });
  sampleTag(c, 606, 38);
  const maxN = Math.max(...metrics.map((m) => m[1]), 1);
  const colW = (630 - 48) / 5, base = 280, bh = 16, bg = 4;
  metrics.forEach(([label, n], i) => {
    const blocks = n <= 0 ? 0 : Math.max(1, Math.round((Math.log10(n + 1) / Math.log10(maxN + 1)) * 10));
    const cx = 24 + i * colW + colW / 2;
    for (let b = 0; b < blocks; b++) {
      const y = base - (b + 1) * (bh + bg) + bg;
      const fill = P.sq[Math.min(4, 1 + Math.floor((b / Math.max(1, blocks - 1)) * 3.99))];
      c.add(`<rect class="dr ${c.d(i * 0.2 + b * 0.09)}" x="${cx - 26}" y="${y}" width="52" height="${bh}" rx="3" fill="${fill}"/>`);
    }
    const topY = base - blocks * (bh + bg) - 8;
    c.text(cx, topY, fmt(n), { size: 22, weight: 700, anchor: 'middle', cls: 'tx ' + c.d(i * 0.2 + blocks * 0.09 + 0.1) });
    c.text(cx, base + 28, label, { size: 15, fill: P.text2, anchor: 'middle' });
  });
  return c.finish();
}

// ---------- 5. languages ----------
async function cardLanguages(th) {
  const langs = percents(DATA.languages);
  const c = new Card('languages', 630, 340, th, 'Languages: ' + langs.map((l) => `${l.name} ${l.pct}%`).join(', '));
  const P = c.p;
  c.text(24, 38, '$ gh languages', { size: 18, fill: P.text2 });
  sampleTag(c, 606, 38);
  const shades = [P.sq[4], P.sq[3], P.sq[2], P.sq[1], mix(P.sq[1], P.text2, 0.4), P.text2];
  const assign = [];
  langs.forEach((l, i) => { for (let k = 0; k < l.pct; k++) assign.push(i); });
  while (assign.length < 100) assign.push(langs.length - 1);
  const gx = 24, gy = 56, pitch = 27;
  assign.slice(0, 100).forEach((li, i) => {
    const col = i % 10, row = Math.floor(i / 10);
    c.sq(gx + col * pitch, gy + row * pitch, 23, shades[Math.min(li, shades.length - 1)], 's ' + c.d(Math.min(3, i * 0.03)), 4);
  });
  langs.forEach((l, i) => {
    const y = 84 + i * 40;
    c.add(`<g class="tx ${c.d(0.4 + i * 0.25)}"><rect x="330" y="${y - 15}" width="18" height="18" rx="4" fill="${shades[Math.min(i, shades.length - 1)]}"/></g>`);
    c.text(360, y, l.name, { size: 19, cls: 'tx ' + c.d(0.4 + i * 0.25) });
    c.text(606, y, l.pct + '%', { size: 19, weight: 700, anchor: 'end', cls: 'tx ' + c.d(0.4 + i * 0.25) });
  });
  return c.finish();
}

// ---------- 6. streak ----------
async function cardStreak(th) {
  const cal = DATA.calendar;
  const st = streaks(cal);
  const c = new Card('streak', 1280, 300, th, `Contribution streak: ${fmt(DATA.contributions)} contributions this year, current streak ${st.current.len} days, longest streak ${st.longest.len} days`);
  const P = c.p;
  c.text(24, 38, '$ gh contributions --year', { size: 18, fill: P.text2 });
  sampleTag(c, 1256, 38);
  const max = Math.max(...cal.map((d) => d.count), 1);
  const lvl = (n) => (n <= 0 ? 0 : Math.min(4, Math.max(1, Math.ceil((n / max) * 4))));
  const gx = 24, gy = 84, pitch = 17;
  const first = cal[0];
  const offset = first ? first.weekday : 0;
  let lastMonth = -1, lastLabelCol = -9;
  cal.forEach((d, i) => {
    const idx = i + offset, col = Math.floor(idx / 7), row = idx % 7;
    const x = gx + col * pitch, y = gy + row * pitch;
    const m = new Date(d.date + 'T00:00:00Z').getUTCMonth();
    if (row === 0 && m !== lastMonth && col - lastLabelCol >= 3) { lastLabelCol = col; c.text(x, 72, new Date(d.date + 'T00:00:00Z').toLocaleDateString('en-US', { month: 'short', timeZone: 'UTC' }), { size: 12, fill: P.text2 }); lastMonth = m; } else if (row === 0 && m !== lastMonth) lastMonth = m;
    c.sq(x, y, 14, P.sq[lvl(d.count)], 's ' + c.d(Math.min(2.6, col * 0.05)), 3);
  });
  const span = st.longest.len > 0 ? st.longest.end - st.longest.start + 1 : 0;
  const step = span > 0 ? Math.min(0.12, 2.2 / span) : 0;
  for (let i = st.longest.start, k = 0; span > 0 && i <= st.longest.end; i++, k++) {
    const idx = i + offset, col = Math.floor(idx / 7), row = idx % 7;
    c.add(`<rect class="lit ${c.d(3 + k * step)}" x="${gx + col * pitch - 1}" y="${gy + row * pitch - 1}" width="16" height="16" rx="3" fill="${P.sq[4]}" stroke="${P.text}" stroke-width="1.5"/>`);
  }
  const px = 990;
  const stat = (y, big, label, sub, dl) => {
    c.text(px, y, big, { size: 40, weight: 700, cls: 'tx ' + c.d(dl) });
    c.text(px, y + 24, label, { size: 16, cls: 'tx ' + c.d(dl) });
    if (sub) c.text(px, y + 44, sub, { size: 13, fill: P.text2, cls: 'tx ' + c.d(dl) });
  };
  const dr = (s, e) => (s <= e && cal[s] ? `${fmtDate(cal[s].date)} - ${fmtDate(cal[e].date)}` : 'no streak yet');
  stat(80, fmt(DATA.contributions), 'contributions', 'in the last year', 0.6);
  stat(160, st.current.len + (st.current.len === 1 ? ' day' : ' days'), 'current streak', dr(st.current.start, st.current.end), 1.0);
  stat(240, st.longest.len + (st.longest.len === 1 ? ' day' : ' days'), 'longest streak', dr(st.longest.start, st.longest.end), 1.4);
  return c.finish();
}

// ---------- 7. projects ----------
async function cardProjectsHead(th) {
  const c = new Card('projects-head', 1280, 84, th, 'Projects');
  const P = c.p;
  c.text(24, 50, '$ ls projects/', { size: 24, weight: 700 });
  c.text(1256, 50, 'four public repos, each with tests', { size: 15, fill: P.text2, anchor: 'end' });
  [0, 1, 2, 3, 4].forEach((i) => c.sq(330 + i * 18, 34, 12, P.sq[i], 's ' + c.d(0.2 + i * 0.15), 3));
  return c.finish();
}
async function cardProject(th, i) {
  const pr = cfg.projects[i];
  const c = new Card('project-' + (i + 1), 630, 210, th, `${pr.name}: ${pr.description}`);
  const P = c.p;
  c.shell = () => `<rect x="1" y="1" width="628" height="208" rx="14" fill="${P.sq[0]}" stroke="${P.sq[3]}" stroke-opacity=".55" stroke-width="1.5"/>`;
  c.text(24, 46, pr.name, { size: 24, weight: 700, fill: P.sq[3], cls: 'tx ' + c.d(0.2 + i * 0.1) });
  wrap(pr.description, 50).slice(0, 3).forEach((ln, k) => c.text(24, 84 + k * 26, ln, { size: 17, cls: 'tx ' + c.d(0.4 + i * 0.1 + k * 0.15) }));
  c.sq(24, 150, 14, P.sq[3], 's ' + c.d(0.9 + i * 0.1), 3);
  c.text(46, 163, pr.language, { size: 16, fill: P.text2 });
  let x = 24;
  pr.tags.slice(0, 3).forEach((tg, k) => {
    const w = tg.length * 9 + 24;
    c.add(`<rect x="${x}" y="172" width="${w}" height="26" rx="13" fill="none" stroke="${P.border}" stroke-width="1.5" class="tx ${c.d(1.1 + i * 0.1 + k * 0.1)}"/>`);
    c.text(x + w / 2, 190, tg, { size: 14, fill: P.text2, anchor: 'middle', cls: 'tx ' + c.d(1.1 + i * 0.1 + k * 0.1) });
    x += w + 8;
  });
  return c.finish();
}

// ---------- 8. links ----------
async function cardLink(th, i) {
  const l = cfg.links[i];
  const c = new Card('link-' + (i + 1), 410, 90, th, l.label);
  const P = c.p;
  c.add(`<g class="fl ${c.d(0.2 + i * 0.2)}"><rect x="1" y="1" width="408" height="88" rx="14" fill="${P.sq[0]}" stroke="${P.sq[3]}" stroke-width="2"/>${logo(l, 40, 27, 36, P.text, th)}</g>`);
  c.text(100, 55, l.label, { size: 24, weight: 700, cls: 'tx ' + c.d(0.4 + i * 0.2) });
  c.text(385, 55, '->', { size: 24, weight: 700, fill: P.sq[3], anchor: 'end', cls: 'tx ' + c.d(0.5 + i * 0.2) });
  return c.finish();
}

// ---------- 9. footer ----------
async function cardFooter(th) {
  const c = new Card('footer', 1280, 130, th, 'git push origin main, Everything up-to-date');
  const P = c.p;
  const cmd = '$ git push origin main';
  c.text(24, 44, cmd, { size: 22, weight: 700 });
  c.add(`<rect class="cv" x="20" y="20" width="${cmd.length * 13.4 + 8}" height="34" fill="${P.card}"/>`);
  const n = 48, pitch = 24;
  for (let i = 0; i < n; i++) c.sq(24 + i * pitch, 68, 18, P.sq[Math.min(4, 1 + Math.floor((i / n) * 4))], 's ' + c.d(1.6 + i * 0.045), 3);
  c.text(24, 114, 'Everything up-to-date', { size: 18, fill: P.sq[3], weight: 700, cls: 'tx ' + c.d(4.2) });
  c.text(1256, 114, new Date().getUTCFullYear().toString(), { size: 14, fill: P.text2, anchor: 'end' });
  return c.finish();
}

// ---------- navy theme cards ----------
async function cardWorkflow(th) {
  const nodes = cfg.workflow, nw = 150, gap = 46, x0 = Math.round((1280 - (nodes.length * nw + (nodes.length - 1) * gap)) / 2), y = 28, nh = 72;
  const c = new Card('workflow', 1280, 170, th, 'Workflow: ' + nodes.map((n) => n[0]).join(', '));
  const P = c.p;
  c.extraCss = `.flow{stroke-dasharray:${gap};stroke-dashoffset:${gap};animation:flowk ${T}s infinite both}@keyframes flowk{0%{stroke-dashoffset:${gap}}6%,92%{stroke-dashoffset:0}98%,100%{stroke-dashoffset:${gap}}}.nglow{opacity:0;animation:nglowk ${T}s infinite both}@keyframes nglowk{0%{opacity:0}2%{opacity:1}9%{opacity:.9}14%,100%{opacity:0}}`;
  nodes.forEach(([t, s], i) => {
    const x = x0 + i * (nw + gap), col = i === nodes.length - 2 ? '#F59E0B' : i === nodes.length - 1 ? '#4ADE80' : P.sq[3];
    const dl = (i * 1.0).toFixed(1);
    if (i < nodes.length - 1) c.add(`<line x1="${x + nw}" y1="${y + nh / 2}" x2="${x + nw + gap}" y2="${y + nh / 2}" stroke="${P.border}" stroke-width="2"/><line class="flow" style="animation-delay:${dl}s" x1="${x + nw}" y1="${y + nh / 2}" x2="${x + nw + gap}" y2="${y + nh / 2}" stroke="${col}" stroke-width="3"/>`);
    c.add(`<rect x="${x}" y="${y}" width="${nw}" height="${nh}" rx="12" fill="${P.card}" stroke="${P.border}" stroke-width="1.5"/><rect class="nglow" style="animation-delay:${dl}s" x="${x}" y="${y}" width="${nw}" height="${nh}" rx="12" fill="none" stroke="${col}" stroke-width="2.5"/>`);
    c.text(x + nw / 2, y + 30, t, { size: 18, weight: 700, fill: col, anchor: 'middle' });
    c.text(x + nw / 2, y + 53, s, { size: 13, fill: P.text2, anchor: 'middle' });
  });
  c.text(x0, 146, 'every run ends with a human decision and a trace', { size: 14, fill: P.text2 });
  c.text(1280 - x0, 146, `github.com/${cfg.username}`, { size: 14, fill: P.text2, anchor: 'end' });
  return c.finish();
}
async function cardVitals(th) {
  const c = new Card('vitals', 1280, 200, th, 'Impact: ' + cfg.vitals.map((v) => `${v[0]} ${v[1]}`).join(', '));
  const P = c.p, green = '#34D399';
  for (let x = 40; x < 1280; x += 40) c.add(`<line x1="${x}" y1="0" x2="${x}" y2="200" stroke="#122338"/>`);
  for (let y = 40; y < 200; y += 40) c.add(`<line x1="0" y1="${y}" x2="1280" y2="${y}" stroke="#122338"/>`);
  const b = 64; let d = `M0 ${b} H120 l14-6 14 6 H210 l8-44 10 80 9-54 7 18 H330 l12-12 14 12`;
  const beat = (x) => `H${x} l8-44 10 80 9-54 7 18 H${x + 120} l12-12 14 12`;
  d = `M0 ${b} H120 l14-6 14 6` + beat(210).replace('H210', ' H210') + beat(520) + beat(830) + ' H1280';
  c.extraCss = `.pulse{stroke-dasharray:260 2000;animation:pulsek ${T / 2}s linear infinite}@keyframes pulsek{from{stroke-dashoffset:2260}to{stroke-dashoffset:0}}`;
  c.add(`<path d="${d}" fill="none" stroke="#12453A" stroke-width="3"/><path class="pulse" d="${d}" fill="none" stroke="${green}" stroke-width="3" stroke-linecap="round"/>`);
  cfg.vitals.forEach(([n, l], i) => { const x = 48 + i * 410; c.text(x, 152, n, { size: 42, weight: 700, fill: green }); c.text(x, 180, l, { size: 15, fill: '#6EE7B7' }); });
  return c.finish();
}
async function cardRadar(th) {
  const c = new Card('radar', 1280, 300, th, 'Radar: ' + cfg.radar.headline);
  const P = c.p, cx = 930, cy = 150, g = '#4ADE80';
  [120, 90, 60, 30].forEach((r) => c.add(`<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#14452E" stroke-width="1.5"/>`));
  c.add(`<line x1="${cx - 130}" y1="${cy}" x2="${cx + 130}" y2="${cy}" stroke="#14452E"/><line x1="${cx}" y1="${cy - 130}" x2="${cx}" y2="${cy + 130}" stroke="#14452E"/>`);
  c.extraCss = `.rsw{transform-box:view-box;transform-origin:${cx}px ${cy}px;animation:rsk 6s linear infinite}@keyframes rsk{to{transform:rotate(360deg)}}.blip{animation:blk 6s infinite}@keyframes blk{0%,55%{opacity:1}100%{opacity:.15}}`;
  c.add(`<g class="rsw"><path d="M${cx} ${cy} L${cx + 120} ${cy} A120 120 0 0 0 ${cx + 120 * Math.cos(-0.7)} ${cy + 120 * Math.sin(-0.7)} Z" fill="${g}" opacity=".22"/><line x1="${cx}" y1="${cy}" x2="${cx + 120}" y2="${cy}" stroke="${g}" stroke-width="2"/></g>`);
  const pos = [[40, -60], [88, 30], [-58, 60], [-88, -34], [24, 98]];
  cfg.radar.blips.forEach((n, i) => { const [dx, dy] = pos[i % pos.length]; c.add(`<circle class="blip" style="animation-delay:${(i * 0.6).toFixed(1)}s" cx="${cx + dx}" cy="${cy + dy}" r="6" fill="#86EFAC"/>`); c.text(cx + dx + 12, cy + dy + 5, n, { size: 13, fill: '#86EFAC' }); });
  c.text(48, 60, '$ radar --scan', { size: 18, fill: P.text2 });
  c.text(48, 118, 'Always scanning', { size: 40, weight: 700, fill: '#DCFCE7' });
  c.text(50, 152, cfg.radar.headline, { size: 17, fill: g });
  c.text(50, 214, 'AI engineer · agentic AI · healthcare', { size: 18, fill: '#86EFAC' });
  c.text(50, 268, cfg.radar.footer, { size: 14, fill: g });
  return c.finish();
}

async function cardExperience(th) {
  const ex = cfg.experience, rows = ex.roles;
  const c = new Card('experience', 1280, 250, th, `${ex.years} ${ex.label}: ` + rows.map((r) => `${r[1]} at ${r[0]}`).join(', '));
  const P = c.p;
  c.text(24, 38, '$ git shortlog --career', { size: 18, fill: P.text2 });
  c.text(60, 168, ex.years, { size: 150, weight: 700, fill: P.sq[4], cls: 'tx ' + c.d(0.2) });
  c.text(64, 208, 'yrs', { size: 30, weight: 700, fill: P.sq[3], cls: 'tx ' + c.d(0.4) });
  c.text(150, 208, ex.label, { size: 17, fill: P.text2, cls: 'tx ' + c.d(0.5) });
  c.add(`<rect x="470" y="64" width="2" height="150" fill="${P.border}"/>`);
  rows.forEach(([co, role, what], i) => {
    const y = 84 + i * 56, dl = 0.5 + i * 0.5;
    c.add(`<g class="s ${c.d(dl)}"><rect x="463" y="${y - 12}" width="16" height="16" rx="3" fill="${i === 0 ? P.sq[4] : P.sq[3]}"/></g>`);
    c.text(500, y, co, { size: 22, weight: 700, cls: 'tx ' + c.d(dl + 0.1) });
    c.text(500 + co.length * 13.2 + 16, y, role, { size: 17, fill: P.sq[3], cls: 'tx ' + c.d(dl + 0.15) });
    if (what) c.text(500, y + 24, what, { size: 15, fill: P.text2, cls: 'tx ' + c.d(dl + 0.2) });
  });
  return c.finish();
}
// ---------- README + preview ----------
const LAYOUT_NAVY = [
  { kind: 'gif', cards: [['header', `${cfg.name}, ${cfg.role}`]] },
  { kind: 'full', cards: [['workflow', 'Workflow: intake, plan, tools, verify, human review, done']] },
  { kind: 'full', cards: [['vitals', 'Impact numbers']] },
  { kind: 'gif', cards: [['radar', 'Radar: scanning for manual work that should be automated']] },
  { kind: 'full', cards: [['stack', 'My tech stack']] },
  { kind: 'full', cards: [['about', 'About me as a git log']] },
  { kind: 'full', cards: [['experience', '6 years of software engineering']] },
  { kind: 'trio', cards: cfg.links.map((l, i) => [`link-${i + 1}`, l.label, l.url]) },
  { kind: 'full', cards: [['footer', 'git push origin main, Everything up-to-date']] }
];
const LAYOUT_OLD = [
  { kind: 'full', cards: [['header', `${cfg.name}, ${cfg.role}`]] },
  { kind: 'full', cards: [['about', 'About me as a git log']] },
  { kind: 'full', cards: [['stack', 'My tech stack']] },
  { kind: 'pair', cards: [['stats', 'GitHub stats'], ['languages', 'Top languages']] },
  { kind: 'full', cards: [['streak', 'Contribution streak']] },
  { kind: 'full', cards: [['projects-head', 'Projects']] },
  { kind: 'pair', cards: [['project-1', cfg.projects[0].name, `https://github.com/${cfg.username}/${cfg.projects[0].name}`], ['project-2', cfg.projects[1].name, `https://github.com/${cfg.username}/${cfg.projects[1].name}`]] },
  { kind: 'pair', cards: [['project-3', cfg.projects[2].name, `https://github.com/${cfg.username}/${cfg.projects[2].name}`], ['project-4', cfg.projects[3].name, `https://github.com/${cfg.username}/${cfg.projects[3].name}`]] },
  { kind: 'trio', cards: cfg.links.map((l, i) => [`link-${i + 1}`, l.label, l.url]) },
  { kind: 'full', cards: [['footer', 'git push origin main, Everything up-to-date']] }
];
const LAYOUT = cfg.theme === 'navy' ? LAYOUT_NAVY : LAYOUT_OLD;
const WIDTH = { full: '100%', gif: '100%', pair: '49%', trio: '32%' };
function readme() {
  const base = `https://github.com/${cfg.username}`;
  const proj = [0, 1, 2, 3].map((i) => `<a href="${base}/${cfg.projects[i].name}"><img alt="${esc(cfg.projects[i].name)}" src="profile/projects/project-${i + 1}.svg" width="49%"></a>`);
  const btn = cfg.links.map((x, i) => `<a href="${esc(x.url)}"><img alt="${esc(x.label)}" src="profile/links/link-${i + 1}.svg" width="32%"></a>`).join('\n');
  return `<p align="center">\n<img alt="${esc(cfg.name)}, ${esc(cfg.role)}" src="profile/page.svg" width="100%">\n</p>\n\n<p align="center">\n${proj[0]}\n${proj[1]}\n<br>\n${proj[2]}\n${proj[3]}\n</p>\n\n<p align="center">\n${btn}\n</p>\n`;
}
function preview() {
  const col = (th) => {
    const rows = LAYOUT.map((row) => `<div class="row ${row.kind}">${row.cards.map(([name, alt]) => `<img alt="${esc(alt)}" src="../cards/${name}${row.kind === 'gif' ? '.gif' : '-' + th + '.svg'}">`).join('')}</div>`).join('');
    return `<section class="${th}"><h2>${th} mode</h2><div class="readme">${rows}</div></section>`;
  };
  return `<!doctype html><meta charset="utf-8"><title>Profile preview</title><style>
body{margin:0;font:14px system-ui,sans-serif;display:flex;flex-wrap:wrap;gap:0}
section{padding:24px;box-sizing:border-box;flex:1 1 960px}
section.light{background:#ffffff;color:#1f2328}section.dark{background:#0d1117;color:#e6edf3}
h2{margin:0 0 12px;font-weight:600;font-size:14px;opacity:.7}
.readme{width:888px;max-width:100%;margin:0 auto}
.row{display:flex;gap:2%;margin-bottom:12px;justify-content:center}
.row img{display:block;height:auto}
.full img{width:100%}.pair img{width:49%}.trio img{width:32%}
</style><body>${col('light')}${col('dark')}</body>`;
}

// ---------- run ----------
const photo = cfg.theme === 'navy' ? null : await photoGrid();
let total = 0;
for (const th of ['light', 'dark']) {
  const sizes = await Promise.all([
    ...(cfg.theme === 'navy' ? [cardWorkflow(th), cardVitals(th)] : [cardHeader(th, photo)]), cardAbout(th), cardStack(th), ...(cfg.theme === 'navy' ? [cardExperience(th)] : [cardStats(th), cardLanguages(th)]), ...(cfg.theme === 'navy' ? [] : [cardStreak(th)]), cardProjectsHead(th), ...[0, 1, 2, 3].map((i) => cardProject(th, i)), ...cfg.links.map((_, i) => cardLink(th, i)), cardFooter(th)
  ]);
  total += sizes.reduce((a, b) => a + b, 0);
}
if (!process.env.CARDS_DIR) {
  fs.writeFileSync(path.join(root, 'README.md'), readme());
  fs.mkdirSync(path.join(here, 'preview'), { recursive: true });
  fs.writeFileSync(path.join(here, 'preview', 'index.html'), preview());
}
console.log(`Rendered ${fs.readdirSync(outDir).length} cards (${Math.round(total / 1024)} KB), ${SAMPLE ? 'with sample data' : 'with data for ' + DATA.login}.`);
