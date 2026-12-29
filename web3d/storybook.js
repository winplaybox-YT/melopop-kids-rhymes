// Animated 4K 2.5D Pixar-Storybook renderer for MeloPop Kids & MeloPop Hindi.
// Uses pixel-perfect illustrated scenes matching the official MeloPop mascot + puppy,
// with beat-synced camera motion, twinkling stars, glowing fireflies, floating music notes,
// confetti, white-sticker MeloPop logo, and crisp Baloo 2 karaoke captions.

const qs = new URLSearchParams(location.search);
const W = Math.max(640, parseInt(qs.get('w') || '1280', 10));
const H = Math.max(360, parseInt(qs.get('h') || '720', 10));
const S = W / 1280;
const FPS = 30;
const PI = Math.PI;

let out, ctx, story, bgImg;
let particles = [];
let notes = [];
let confetti = [];

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ease = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const backOut = x => { x = clamp(x) - 1; return 1 + x * x * (2.7 * x + 1.7); };
function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function pickSceneAsset(story) {
  const id = (story.rhyme || '').replace(/-y[2-5]$/, '');
  if (story.theme === 'night' || id.startsWith('twinkle') || id.startsWith('lull-') || id.includes('diwali') || id.includes('eid')) {
    return '../assets/illustrated/melopop_night_twinkle.jpg';
  }
  return '../assets/illustrated/melopop_day_scene.jpg';
}

window.init = async data => {
  story = data;
  const face = new FontFace('Baloo', 'url(../assets/fonts/Baloo2.ttf)', { weight: '400 800' });
  await face.load();
  document.fonts.add(face);

  out = document.getElementById('o');
  out.width = W;
  out.height = H;
  ctx = out.getContext('2d');

  bgImg = await loadImage(pickSceneAsset(story));

  const r = rng(42);
  particles = Array.from({ length: 42 }, () => ({
    x: r() * 1280,
    y: r() * 620,
    size: 2.5 + r() * 5.5,
    speed: 0.4 + r() * 1.1,
    phase: r() * PI * 2,
    amp: 10 + r() * 24,
    kind: r() > 0.65 ? 'star' : 'glow',
  }));
  const noteColors = ['#ff5c8a', '#ffd23f', '#4dd2ff', '#7ce65c', '#c38bff'];
  // Keep music notes cleanly in left & right side margins so Melo & puppy's faces stay 100% clear!
  notes = Array.from({ length: 10 }, (_, i) => {
    const leftSide = i % 2 === 0;
    return {
      x: leftSide ? (70 + r() * 240) : (960 + r() * 240),
      baseY: 500 + r() * 140,
      speed: 22 + r() * 26,
      phase: r() * PI * 2,
      size: 24 + r() * 18,
      color: noteColors[i % noteColors.length],
      glyph: i % 2 === 0 ? '♪' : '♫',
    };
  });
  confetti = Array.from({ length: 48 }, (_, i) => {
    const leftSide = i % 2 === 0;
    return {
      x: leftSide ? (30 + r() * 280) : (960 + r() * 280),
      y: r() * 720,
      w: 7 + r() * 8,
      h: 4 + r() * 6,
      speed: 55 + r() * 65,
      phase: r() * PI * 2,
      color: noteColors[i % noteColors.length],
    };
  });
};

function drawStar(cx, cy, rOuter, rInner, color, alpha) {
  ctx.save();
  ctx.translate(cx * S, cy * S);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const rad = (i % 2 === 0 ? rOuter : rInner) * S;
    const a = (i * PI) / 4;
    if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
    else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** Exact brand logo style from user reference: yellow 'Melo' + pink 'Pop' with thick white sticker outline! */
function drawMeloPopLogo(cx, cy, scale = 1, alpha = 1, tilt = 0) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(cx * S, cy * S);
  ctx.rotate(tilt);
  ctx.scale(scale, scale);

  const fontSize = 112 * S;
  ctx.font = `800 ${fontSize}px Baloo`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  const part1 = 'Melo';
  const part2 = story.brand && story.brand.includes('Hindi') ? 'Pop' : 'Pop';
  const w1 = ctx.measureText(part1).width;
  const w2 = ctx.measureText(part2).width;
  const total = w1 + w2;
  const x0 = -total / 2;

  // Soft drop shadow
  ctx.shadowColor = 'rgba(26, 16, 62, 0.32)';
  ctx.shadowBlur = 18 * S;
  ctx.shadowOffsetY = 8 * S;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 28 * S;
  ctx.strokeText(part1, x0, 0);
  ctx.strokeText(part2, x0 + w1, 0);

  // Crisp inner colored fills
  ctx.shadowColor = 'transparent';
  const g1 = ctx.createLinearGradient(0, -fontSize * 0.45, 0, fontSize * 0.45);
  g1.addColorStop(0, '#ffe959');
  g1.addColorStop(1, '#ffb81c');
  ctx.fillStyle = g1;
  ctx.fillText(part1, x0, 0);

  const g2 = ctx.createLinearGradient(0, -fontSize * 0.45, 0, fontSize * 0.45);
  g2.addColorStop(0, '#ff7396');
  g2.addColorStop(1, '#ff3a6e');
  ctx.fillStyle = g2;
  ctx.fillText(part2, x0 + w1, 0);

  if (story.brand && story.brand.includes('Hindi')) {
    ctx.font = `800 ${32 * S}px Baloo`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 10 * S;
    ctx.strokeStyle = '#ffffff';
    ctx.strokeText('HINDI', 0, fontSize * 0.56);
    ctx.fillStyle = '#5f37d6';
    ctx.fillText('HINDI', 0, fontSize * 0.56);
  }
  ctx.restore();
}

function sleekPill(x, y, w, h, border = '#ffca3a') {
  ctx.save();
  ctx.shadowColor = 'rgba(18, 12, 48, 0.30)';
  ctx.shadowBlur = 16 * S;
  ctx.shadowOffsetY = 5 * S;
  ctx.beginPath();
  ctx.roundRect(x * S, y * S, w * S, h * S, (h / 2) * S);
  ctx.fillStyle = 'rgba(255, 252, 245, 0.93)';
  ctx.fill();
  ctx.restore();
  ctx.beginPath();
  ctx.roundRect(x * S, y * S, w * S, h * S, (h / 2) * S);
  ctx.lineWidth = 4.5 * S;
  ctx.strokeStyle = border;
  ctx.stroke();
}

function outlined(text, x, y, size, fill, stroke = '#ffffff', width = 5) {
  ctx.font = `800 ${size * S}px Baloo`;
  ctx.lineJoin = 'round';
  ctx.lineWidth = width * S;
  ctx.strokeStyle = stroke;
  ctx.strokeText(text, x * S, y * S);
  ctx.fillStyle = fill;
  ctx.fillText(text, x * S, y * S);
}

function wordAt(line, t) {
  const words = story.timeline[line];
  let i = 0;
  while (i < words.length - 1 && t >= words[i][2]) i++;
  return i;
}

function drawLyrics(line, t) {
  const words = story.timeline[line];
  let size = 48;
  const gap = 16;
  const measure = () => {
    ctx.font = `800 ${size * S}px Baloo`;
    return words.reduce((n, w) => n + ctx.measureText(w[0]).width / S, 0) + gap * (words.length - 1);
  };
  let total = measure();
  while (total > 1060 && size > 26) {
    size -= 2;
    total = measure();
  }
  const barH = 72;
  const barY = 632;
  sleekPill((1280 - total) / 2 - 44, barY, total + 88, barH, '#ffca3a');
  let x = (1280 - total) / 2;
  const now = wordAt(line, t);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  words.forEach(([text, start, end], i) => {
    ctx.font = `800 ${size * S}px Baloo`;
    const active = i === now && t >= start && t < end;
    const lift = active ? 9 * Math.sin(PI * clamp((t - start) / Math.max(0.01, end - start))) : 0;
    outlined(text, x, barY + barH / 2 + 2 - lift, size, active ? '#ff2e7e' : t >= end ? '#6c3dd9' : '#3a3466', '#ffffff', 5);
    x += ctx.measureText(text).width / S + gap;
  });
}

window.renderFrame = f => {
  const t = f / FPS;
  const { beat, total, starts } = story;
  const count = story.timeline.length;
  const line = starts.filter(s => t >= s).length - 1;
  const party = line < 0 || line >= count;
  const start = line < 0 ? 0 : starts[line];
  const end = line < 0 ? starts[0] : line >= count ? total : starts[line + 1];
  const st = t - start;
  const u = clamp(st / Math.max(0.01, end - start));
  const night = story.theme === 'night';
  const sing = story.env[Math.min(story.env.length - 1, f)] || 0;
  const beatHop = Math.sin(((t / beat) % 1) * PI);

  // Smooth Cocomelon-style animated Ken Burns camera + musical rhythm breathing!
  const k = ease(u);
  let zoom = 1.035;
  let panX = 0;
  let panY = 0;
  if (party) {
    zoom = line < 0 ? 1.08 - 0.05 * k : 1.03 + 0.045 * k;
    panY = -10 * (1 - k);
  } else {
    const mode = line % 4;
    if (mode === 0) { zoom = 1.03 + 0.055 * k; panX = -18 + 36 * k; }
    else if (mode === 1) { zoom = 1.09 - 0.04 * k; panY = 14 - 22 * k; }
    else if (mode === 2) { zoom = 1.04 + 0.05 * k; panX = 20 - 40 * k; }
    else { zoom = 1.06 + 0.03 * Math.sin(u * PI); panY = -8 + 8 * Math.cos(u * PI); }
  }
  // Subtle joyful rhythm bounce tied directly to song BPM & vocal loudness!
  zoom += beatHop * 0.008 + sing * 0.005;
  panY -= beatHop * 4.5;

  // Draw illustrated scene (cover fit + crisp bicubic quality!)
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  const imgRatio = bgImg.width / bgImg.height;
  const cRatio = W / H;
  let dw = W * zoom, dh = H * zoom;
  if (imgRatio > cRatio) dw = dh * imgRatio;
  else dh = dw / imgRatio;
  ctx.drawImage(bgImg, (W - dw) / 2 + panX * S, (H - dh) / 2 + panY * S, dw, dh);
  ctx.restore();

  // Animated twinkling sparkles & golden fireflies (night) / sunlit motes (day)
  particles.forEach((p, i) => {
    const px = (p.x + Math.sin(t * p.speed + p.phase) * p.amp) % 1280;
    const py = (p.y + Math.cos(t * p.speed * 0.8 + p.phase) * (p.amp * 0.7)) % 620;
    const pulse = 0.25 + 0.75 * Math.pow(0.5 + 0.5 * Math.sin(t * 2.6 + p.phase), 2);
    if (p.kind === 'star' && night) {
      drawStar(px, py, p.size * 1.45, p.size * 0.45, '#fff4a3', pulse * 0.9);
    } else {
      const grd = ctx.createRadialGradient(px * S, py * S, 0, px * S, py * S, p.size * 2.8 * S);
      grd.addColorStop(0, night ? `rgba(255, 232, 118, ${pulse * 0.85})` : `rgba(255, 252, 200, ${pulse * 0.65})`);
      grd.addColorStop(1, 'rgba(255, 232, 118, 0)');
      ctx.fillStyle = grd;
      ctx.beginPath();
      ctx.arc(px * S, py * S, p.size * 2.8 * S, 0, PI * 2);
      ctx.fill();
    }
  });

  // Gentle floating musical notes drifting upward to the beat!
  notes.forEach(n => {
    const prog = ((t * n.speed + n.phase * 40) % 560) / 560;
    const ny = 600 - prog * 540;
    const nx = n.x + Math.sin(t * 2.0 + n.phase) * 26;
    const alpha = Math.sin(prog * PI) * 0.85;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(nx * S, ny * S);
    ctx.rotate(Math.sin(t * 2.4 + n.phase) * 0.22);
    ctx.font = `800 ${n.size * S}px Baloo, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 5 * S;
    ctx.strokeStyle = '#ffffff';
    ctx.strokeText(n.glyph, 0, 0);
    ctx.fillStyle = n.color;
    ctx.fillText(n.glyph, 0, 0);
    ctx.restore();
  });

  // Soft celebration confetti on intro & outro!
  if (party) {
    confetti.forEach(c => {
      const cy = ((c.y + t * c.speed) % 780) - 30;
      const cx = c.x + Math.sin(t * 2.2 + c.phase) * 22;
      ctx.save();
      ctx.translate(cx * S, cy * S);
      ctx.rotate(t * 2.4 + c.phase);
      ctx.fillStyle = c.color;
      ctx.globalAlpha = 0.85;
      ctx.fillRect((-c.w / 2) * S, (-c.h / 2) * S, c.w * S, c.h * S);
      ctx.restore();
    });
  }

  // Logo & captions
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (party) {
    const pop = line < 0 ? Math.max(0.01, backOut(st / 0.75)) : 1;
    // Framed cleanly on top-left side so Melo's hair curl & the glowing diamond star stay 100% unobstructed!
    drawMeloPopLogo(225, 108, 0.72 * pop, 1, Math.sin(t * 1.6) * 0.03 - 0.04);
    const text = line >= count ? story.outro : st < (end - start) * 0.55 ? story.intro : story.title;
    ctx.font = `800 ${38 * S}px Baloo`;
    const w = Math.min(1060, ctx.measureText(text).width / S + 80);
    sleekPill((1280 - w) / 2, 636, w, 66, '#ffca3a');
    outlined(text, 640, 670, 38, '#5322ba', '#ffffff', 4);
  } else {
    // Subtle corner MeloPop watermark badge
    drawMeloPopLogo(116, 48, 0.34, 0.95, 0);
    drawLyrics(line, t);
  }

  // Gentle warm soft cut glow (no harsh blinding flash for toddlers!)
  if (line >= 0 && st < 0.22) {
    ctx.fillStyle = `rgba(255, 250, 235, ${0.22 * (1 - st / 0.22)})`;
    ctx.fillRect(0, 0, W, H);
  }
  return out.toDataURL('image/jpeg', 0.95);
};
window.ready = true;
