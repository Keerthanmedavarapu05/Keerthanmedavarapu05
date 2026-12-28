import sharp from 'sharp'; import fs from 'node:fs'; import {execSync} from 'node:child_process';
const NAME='Sai Keerthan Medavarapu', TAG='AI engineer  ·  agentic AI for healthcare';
const left=(fg,acc,lines)=>`<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="360"><style>text{font-family:'DejaVu Sans Mono',monospace;font-weight:bold}</style><text x="60" y="128" font-size="44" fill="${fg}">Sai Keerthan</text><text x="60" y="180" font-size="44" fill="${fg}">Medavarapu</text><text x="62" y="222" font-size="19" fill="${acc}" style="font-weight:normal">AI engineer · agentic AI for healthcare</text>${lines}</svg>`;
const cap=(acc,x=640,a='middle')=>`<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="360"><style>text{font-family:'DejaVu Sans Mono',monospace}</style><text x="${x}" y="338" font-size="19" fill="${acc}" text-anchor="${a}">${NAME}  ·  ${TAG}</text></svg>`;
const O={1:cap('#2DD4BF'),2:cap('#F5D78A',640),3:left('#F5F5F5','#F87171',''),4:left('#E0F2FE','#38BDF8',''),5:left('#0F172A','#DC2626',''),6:cap('#94A3B8'),7:cap('#94A3B8'),8:left('#F1F5F9','#60A5FA',''),9:cap('#A78BFA'),10:cap('#34D399')};
const names={1:'orbit-rings',2:'circuit-chip',3:'rx-pill',4:'network-globe',5:'dna-helix',6:'stat-towers',7:'card-cube',8:'neural-net',9:'card-carousel',10:'heartbeat-3d'};
fs.mkdirSync('/tmp/o3d',{recursive:true});fs.mkdirSync('out',{recursive:true});
for(let s=1;s<=10;s++){const ov=Buffer.from(O[s]);for(let i=0;i<30;i++){const f=`${String(s).padStart(2,'0')}_${String(i).padStart(2,'0')}.png`;await sharp('/tmp/s3d/'+f).composite([{input:ov}]).toFile('/tmp/o3d/'+f)}
 execSync(`ffmpeg -y -loglevel error -framerate 15 -i /tmp/o3d/${String(s).padStart(2,'0')}_%02d.png -vf "scale=900:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=96[p];[b][p]paletteuse=dither=bayer:bayer_scale=4" out/${String(s).padStart(2,'0')}-${names[s]}.gif`);}
const th=[];for(let s=1;s<=10;s++)th.push(await sharp(`/tmp/o3d/${String(s).padStart(2,'0')}_07.png`).resize(640).toBuffer());
for(const [k,lo,hi] of [['a',0,5],['b',5,10]]){await sharp({create:{width:1280,height:182*3,channels:3,background:'#fff'}}).composite(th.slice(lo,hi).map((b,i)=>({input:b,left:(i%2)*640,top:Math.floor(i/2)*182}))).png().toFile(`out/sheet-${k}.png`)}
console.log('ok');
