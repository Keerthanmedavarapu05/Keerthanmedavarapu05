// Builds profile/cards/radar.gif from the 3D radar frames (scene 11) with the card text on the left.
import sharp from 'sharp'; import fs from 'node:fs'; import { execSync } from 'node:child_process';
fs.mkdirSync('/tmp/rdr', { recursive: true });
const ov = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="300"><style>text{font-family:'DejaVu Sans Mono',monospace}</style>
<rect x=".5" y=".5" width="1279" height="299" rx="14" fill="none" stroke="#1E3A4F"/>
<text x="48" y="60" font-size="18" fill="#7B8CA3">$ radar --scan</text>
<text x="48" y="118" font-size="40" font-weight="bold" fill="#DCFCE7">Always scanning</text>
<text x="50" y="152" font-size="17" fill="#4ADE80">scanning for: manual work that should be automated</text>
<text x="50" y="204" font-size="18" fill="#86EFAC">AI engineer · agentic AI · healthcare</text>
<text x="50" y="236" font-size="14" fill="#7B8CA3">tracking: conversational · monitoring · OCR · extraction API · guardrails</text>
<text x="50" y="270" font-size="14" fill="#4ADE80">targets cleared: 65% manual effort, 80% monitoring effort</text></svg>`);
for (let i = 0; i < 72; i++) await sharp(`/tmp/s3d/11_${String(i).padStart(2, '0')}.png`).extract({ left: 0, top: 30, width: 1280, height: 300 }).composite([{ input: ov }]).toFile(`/tmp/rdr/${String(i).padStart(2, '0')}.png`);
execSync(`ffmpeg -y -loglevel error -framerate 12 -i /tmp/rdr/%02d.png -vf "scale=1000:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=96[p];[b][p]paletteuse=dither=bayer:bayer_scale=4" profile/cards/radar.gif`);
console.log('radar gif ok');
