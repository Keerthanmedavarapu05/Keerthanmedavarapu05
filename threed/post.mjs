import sharp from 'sharp'; import fs from 'node:fs';
const ov = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="360"><style>text{font-family:'DejaVu Sans Mono',monospace}</style><text x="640" y="322" font-size="20" fill="#2DD4BF" text-anchor="middle">Sai Keerthan Medavarapu  ·  AI engineer  ·  agentic AI for healthcare</text></svg>`);
fs.mkdirSync('/tmp/f3o',{recursive:true});
for (const f of fs.readdirSync('/tmp/f3d')) await sharp('/tmp/f3d/'+f).composite([{input:ov}]).toFile('/tmp/f3o/'+f);
