// Builds profile/cards/header.gif: the 3D globe frames with your name composited on the left.
import sharp from 'sharp'; import fs from 'node:fs'; import { execSync } from 'node:child_process';
const src = process.argv[2] || '/tmp/s3d', out = 'profile/cards/header.gif';
fs.mkdirSync('/tmp/hdr', { recursive: true });

const ov = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="360"><style>text{font-family:'DejaVu Sans Mono',monospace;font-weight:bold}</style>
<text x="70" y="150" font-size="52" fill="#F1F5F9">Sai Keerthan</text><text x="70" y="212" font-size="52" fill="#F1F5F9">Medavarapu</text>
<text x="72" y="256" font-size="17" fill="#2DD4BF" style="font-weight:normal">AI engineer · agentic AI for healthcare</text>
<text x="72" y="288" font-size="14" fill="#7B8CA3" style="font-weight:normal">LangGraph · MCP · RAG · evals</text></svg>`);
for (let i = 0; i < 72; i++) {
  const f = `04_${String(i).padStart(2, '0')}.png`;
  await sharp(`${src}/${f}`).composite([{ input: ov }]).toFile(`/tmp/hdr/${String(i).padStart(2, '0')}.png`);
}
execSync(`ffmpeg -y -loglevel error -framerate 12 -i /tmp/hdr/%02d.png -vf "scale=1000:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=96[p];[b][p]paletteuse=dither=bayer:bayer_scale=4" ${out}`);
fs.copyFileSync('/tmp/hdr/07.png', '/tmp/hdr-still.png'); console.log('header gif ok');
