// Builds profile/page.svg: the whole profile as ONE image (flat cards + header/radar GIFs nested, one border, thin dividers).
import fs from 'node:fs'; import path from 'node:path';
const dir = process.env.FLAT_DIR || '/tmp/flat', cards = 'profile/cards';
const b64 = (f, mime) => `data:${mime};base64,${fs.readFileSync(f).toString('base64')}`;
const dims = (f) => { const m = fs.readFileSync(f, 'utf8').match(/viewBox="0 0 (\d+) (\d+)"/); return [+m[1], +m[2]]; };
const inline = (f, x, y) => fs.readFileSync(f, 'utf8').replace(/^<svg /, `<svg x="${x}" y="${y}" `).replace(/ role="img" aria-label="[^"]*"><title>[^<]*<\/title>/, '>');
const W = 1280, PAD = 0, GAP = 0;
const rows = [
  { gif: `${cards}/header.gif`, h: 360 }, { svg: 'workflow' }, { svg: 'vitals' }, { gif: `${cards}/radar.gif`, h: 300 },
  { svg: 'stack' }, { svg: 'about' }, { svg: 'experience' }, { svg: 'projects-head' }, { proj: [1, 2] }, { proj: [3, 4] }, { svg: 'footer' }
];
let y = 0, body = '', lines = '';
for (const r of rows) {
  let h;
  if (r.gif) { h = r.h; body += `<image x="0" y="${y}" width="${W}" height="${h}" href="${b64(r.gif, 'image/gif')}"/>`; }
  else if (r.proj) { h = 226; r.proj.forEach((n, i) => { body += inline(`${dir}/project-${n}-dark.svg`, 12 + i * 638, y + 8); }); }
  else if (r.svg) { const f = `${dir}/${r.svg}-dark.svg`; const [w, hh] = dims(f); h = hh; body += inline(f, 0, y); }
  else { h = 110; r.links.forEach((n, i) => { const f = `${dir}/link-${n}-dark.svg`; body += inline(f, 24 + i * 416, y + 10).replace('width="410" height="90"', 'width="400" height="88"'); }); }
  y += h;
  lines += `<line x1="32" y1="${y}" x2="${W - 32}" y2="${y}" stroke="#1E3A4F"/>`;
}
const H = y;
const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Sai Keerthan Medavarapu, AI engineer: profile"><title>Sai Keerthan Medavarapu, AI engineer</title><defs><clipPath id="c"><rect width="${W}" height="${H}" rx="18"/></clipPath></defs><g clip-path="url(#c)"><rect width="${W}" height="${H}" fill="#0F1A2B"/>${body}${lines}</g><rect x=".5" y=".5" width="${W - 1}" height="${H - 1}" rx="18" fill="none" stroke="#1E3A4F"/></svg>`;
fs.writeFileSync('profile/page.svg', svg);
console.log('page.svg', Math.round(svg.length / 1024) + ' KB', W + 'x' + H);
