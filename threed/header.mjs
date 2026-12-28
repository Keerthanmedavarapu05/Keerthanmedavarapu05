// Builds profile/cards/header.gif: the 3D globe frames with your photo and name composited on the left.
import sharp from 'sharp'; import fs from 'node:fs'; import { execSync } from 'node:child_process';
const src = process.argv[2] || '/tmp/s3d', out = 'profile/cards/header.gif';
fs.mkdirSync('/tmp/hdr', { recursive: true });
const R = 104, cx = 150, cy = 180;
const photoImg = await sharp('profile/avatar.jpg').resize(2 * R, 2 * R, { fit: 'cover' }).png().toBuffer();
const mask = Buffer.from(`<svg width="${2 * R}" height="${2 * R}"><circle cx="${R}" cy="${R}" r="${R}" fill="#fff"/></svg>`);
const round = await sharp(photoImg).composite([{ input: mask, blend: 'dest-in' }]).png().toBuffer();
const ov = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="360"><style>text{font-family:'DejaVu Sans Mono',monospace;font-weight:bold}</style>
<circle cx="${cx}" cy="${cy}" r="${R + 8}" fill="none" stroke="#2DD4BF" stroke-width="3"/><circle cx="${cx}" cy="${cy}" r="${R + 18}" fill="none" stroke="#2DD4BF" stroke-opacity=".25" stroke-width="2"/>
<text x="300" y="150" font-size="46" fill="#F1F5F9">Sai Keerthan</text><text x="300" y="204" font-size="46" fill="#F1F5F9">Medavarapu</text>
<text x="302" y="244" font-size="17" fill="#2DD4BF" style="font-weight:normal">AI engineer · agentic AI for healthcare</text>
<text x="302" y="272" font-size="14" fill="#7B8CA3" style="font-weight:normal">LangGraph · MCP · RAG · evals</text></svg>`);
for (let i = 0; i < 72; i++) {
  const f = `04_${String(i).padStart(2, '0')}.png`;
  await sharp(`${src}/${f}`).composite([{ input: round, left: cx - R, top: cy - R }, { input: ov }]).toFile(`/tmp/hdr/${String(i).padStart(2, '0')}.png`);
}
execSync(`ffmpeg -y -loglevel error -framerate 12 -i /tmp/hdr/%02d.png -vf "scale=1000:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=96[p];[b][p]paletteuse=dither=bayer:bayer_scale=4" ${out}`);
fs.copyFileSync('/tmp/hdr/07.png', '/tmp/hdr-still.png'); console.log('header gif ok');
