const fs = require('fs');
const path = require('path');

const OUT = path.join(__dirname, 'media/sprites/doodle');
fs.mkdirSync(OUT, { recursive: true });

function crc32(buf) {
  let crc = ~0;
  for (let i = 0; i < buf.length; i++) {
    crc ^= buf[i];
    for (let j = 0; j < 8; j++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  return ~crc >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const t = Buffer.from(type);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(Buffer.concat([t, data])));
  return Buffer.concat([len, t, data, crc]);
}

function makePNG(width, height, pixels) {
  const IHDR = Buffer.alloc(13);
  IHDR.writeUInt32BE(width, 0);
  IHDR.writeUInt32BE(height, 4);
  IHDR[8] = 8; IHDR[9] = 6; IHDR[10] = IHDR[11] = IHDR[12] = 0;

  const raw = Buffer.alloc(height * (width * 4 + 1));
  for (let y = 0; y < height; y++) {
    raw[y * (width * 4 + 1)] = 0;
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      const off = y * (width * 4 + 1) + 1 + x * 4;
      raw[off] = pixels[idx * 4];
      raw[off + 1] = pixels[idx * 4 + 1];
      raw[off + 2] = pixels[idx * 4 + 2];
      raw[off + 3] = pixels[idx * 4 + 3];
    }
  }

  const IDAT = require('zlib').deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk('IHDR', IHDR),
    pngChunk('IDAT', IDAT),
    pngChunk('IEND', Buffer.alloc(0))
  ]);
}

function drawHead(ctx, cx, cy, frame) {
  // soft off-white fill + black outline (Notion doodle)
  ctx.fillStyle = '#fff8f0';
  ctx.strokeStyle = '#222';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(cx, cy - 8, 32, 30, 0, 0, Math.PI * 2);
  ctx.fill(); ctx.stroke();

  // hair (messy)
  ctx.strokeStyle = '#3a2f1f';
  ctx.lineWidth = 3;
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(cx + i * 10 - 8, cy - 32);
    ctx.quadraticCurveTo(cx + i * 8, cy - 42 + (frame % 2) * 3, cx + i * 12 + 6, cy - 30);
    ctx.stroke();
  }

  // eyes
  ctx.fillStyle = '#222';
  const blink = frame === 1 || frame === 3;
  if (!blink) {
    ctx.beginPath(); ctx.arc(cx - 12, cy - 10, 5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(cx + 12, cy - 10, 5, 0, Math.PI * 2); ctx.fill();
    // pupils
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(cx - 10, cy - 9, 2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(cx + 14, cy - 9, 2, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.strokeStyle = '#222'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(cx - 17, cy - 10); ctx.lineTo(cx - 7, cy - 10); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx + 7, cy - 10); ctx.lineTo(cx + 17, cy - 10); ctx.stroke();
  }

  // mouth
  ctx.strokeStyle = '#222'; ctx.lineWidth = 3;
  ctx.beginPath();
  if (frame === 0) ctx.arc(cx, cy + 8, 7, 0.3, Math.PI - 0.3);
  else if (frame === 2) ctx.arc(cx, cy + 10, 5, 0.4, Math.PI - 0.4);
  else ctx.arc(cx, cy + 9, 6, 0.2, Math.PI - 0.2);
  ctx.stroke();

  // freckles
  ctx.fillStyle = '#c98a6b';
  ctx.fillRect(cx - 18, cy - 4, 2, 2);
  ctx.fillRect(cx + 16, cy - 3, 2, 2);
}

function drawBody(ctx, cx, cy) {
  ctx.strokeStyle = '#222'; ctx.lineWidth = 4; ctx.fillStyle = '#f4d9c8';
  ctx.beginPath();
  ctx.roundRect(cx - 22, cy + 18, 44, 38, 8);
  ctx.fill(); ctx.stroke();
  // hoodie string
  ctx.beginPath(); ctx.moveTo(cx - 6, cy + 20); ctx.lineTo(cx - 3, cy + 32); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx + 6, cy + 20); ctx.lineTo(cx + 3, cy + 32); ctx.stroke();
}

function drawArms(ctx, cx, cy, state, frame) {
  ctx.strokeStyle = '#222'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  if (state === 'coding') {
    const off = Math.sin(frame) * 3;
    ctx.beginPath(); ctx.moveTo(cx - 18, cy + 26); ctx.lineTo(cx - 32, cy + 42 + off); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx + 18, cy + 26); ctx.lineTo(cx + 34, cy + 40 - off); ctx.stroke();
  } else if (state === 'thinking') {
    ctx.beginPath(); ctx.moveTo(cx - 18, cy + 26); ctx.lineTo(cx - 8, cy + 18); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx + 18, cy + 26); ctx.quadraticCurveTo(cx + 30, cy + 10, cx + 22, cy - 2); ctx.stroke();
  } else {
    ctx.beginPath(); ctx.moveTo(cx - 18, cy + 26); ctx.lineTo(cx - 28, cy + 48); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx + 18, cy + 26); ctx.lineTo(cx + 28, cy + 48); ctx.stroke();
  }
}

function drawAccessory(ctx, cx, cy, state) {
  if (state === 'thinking') {
    ctx.strokeStyle = '#666'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(cx + 28, cy - 18, 10, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx + 22, cy - 12); ctx.lineTo(cx + 18, cy - 4); ctx.stroke();
  }
  if (state === 'coding') {
    ctx.fillRect(cx + 24, cy + 32, 22, 14);
    ctx.strokeRect = ctx.strokeRect || function(x,y,w,h){ ctx.beginPath(); ctx.rect(x,y,w,h); ctx.stroke(); };
    ctx.strokeRect(cx + 24, cy + 32, 22, 14);
    ctx.fillStyle = '#222'; ctx.fillRect(cx + 28, cy + 35, 14, 2);
  }
}

function renderState(state, frames, w, h) {
  const all = Buffer.alloc(w * frames * h * 4);
  for (let f = 0; f < frames; f++) {
    const canvas = { width: w, height: h, data: Buffer.alloc(w * h * 4, 0xff) };
    const ctx = {
      fillStyle: '#fff8f0', strokeStyle: '#222', lineWidth: 4,
      beginPath() { this._p = []; }, moveTo(x,y){this._p.push(['M',x,y]);}, lineTo(x,y){this._p.push(['L',x,y]);},
      quadraticCurveTo(x1,y1,x,y){this._p.push(['Q',x1,y1,x,y]);}, arc(x,y,r,a1,a2){this._p.push(['A',x,y,r,a1,a2]);},
      ellipse(x,y,rx,ry,a,s,e){this._p.push(['E',x,y,rx,ry]);}, roundRect(x,y,w,h,r){this._p.push(['R',x,y,w,h,r]);},
      fill() { this._fill = true; }, stroke() { this._stroke = true; },
      fillRect(x,y,w,h){ for(let yy=y;yy<y+h;yy++)for(let xx=x;xx<x+w;xx++) this.setPixel(xx,yy,0xf4,0xd9,0xc8,255); },
      rect(x,y,w,h){ this._p.push(['R',x,y,w,h]); },
      strokeRect(x,y,w,h){ this.beginPath(); this.rect(x,y,w,h); this.stroke(); },
      setPixel(x,y,r,g,b,a){ if(x<0||x>=w||y<0||y>=h)return; const i=(y*w+x)*4; canvas.data[i]=r;canvas.data[i+1]=g;canvas.data[i+2]=b;canvas.data[i+3]=a; }
    };
    // background
    for (let i = 0; i < w*h; i++) { const o = i*4; canvas.data[o]=0xff; canvas.data[o+1]=0xf8; canvas.data[o+2]=0xf0; canvas.data[o+3]=0xff; }
    const cx = w/2, cy = h/2 + 4;
    drawHead(ctx, cx, cy, f);
    drawBody(ctx, cx, cy);
    drawArms(ctx, cx, cy, state, f);
    drawAccessory(ctx, cx, cy, state);
    // copy frame
    const start = f * w * h * 4;
    all.set(canvas.data, start);
  }
  return makePNG(w * frames, h, all);
}

const states = {
  idle: { frames: 4, w: 128, h: 128 },
  thinking: { frames: 3, w: 128, h: 128 },
  coding: { frames: 4, w: 128, h: 128 },
  success: { frames: 3, w: 128, h: 128 },
  error: { frames: 2, w: 128, h: 128 }
};

for (const [name, cfg] of Object.entries(states)) {
  const png = renderState(name, cfg.frames, cfg.w, cfg.h);
  fs.writeFileSync(path.join(OUT, `${name}.png`), png);
  console.log(`Created ${name}.png (${cfg.frames} frames)`);
}
console.log('All doodle sprites generated!');
