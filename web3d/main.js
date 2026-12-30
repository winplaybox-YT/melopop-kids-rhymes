// Resolution-independent 3D director (supports 720p, 1080p, 4K 3840x2160, and 8K 7680x4320).
import { THREE, V, clamp, lerp, ease, backOut, rng, canvas, texture, mesh, mat, group, buildStudioEnv } from './util.js';
import { makeKid, makePip, makeBunny, starGeometry } from './chars.js';
import { makeWorld } from './world.js';
import { makeProp } from './props.js';

const PI = Math.PI;
const qs = new URLSearchParams(location.search);
const W = Math.max(640, parseInt(qs.get('w') || '1280', 10));
const H = Math.max(360, parseInt(qs.get('h') || '720', 10));
const S = W / 1280; // Crisp scale factor so 4K/8K UI, fonts, pills & bloom stay identical & razor sharp!
const FPS = 30;
let renderer, out, ctx, scene, camera, world, kid, pip, bun, hemi, key, rim, title, confetti, prop, story;

const SKIES = {
  party: { top: '#4a55dc', mid: '#9f78eb', low: '#ffbbab', hemi: '#fff2fa', ground: '#7bc678', key: '#fff2dc' },
  day:   { top: '#1a85ff', mid: '#63c4ff', low: '#dcf4ff', hemi: '#ffffff', ground: '#86d26c', key: '#fff5df' },
  night: { top: '#0e1748', mid: '#253588', low: '#5b56aa', hemi: '#b8c8ff', ground: '#2a4a5e', key: '#ffe8c6' },
};

/** High-contrast 3D extruded MeloPop brand title (yellow 'Melo' + pink 'Pop' matching official logo!). */
function makeTitle(text) {
  const isMelo = /^melopop/i.test(text || '');
  const [c] = canvas(1600, 340);
  const draw = (isFront) => {
    const [k, y] = canvas(c.width, c.height);
    let size = 216;
    const label = isMelo ? 'MeloPop' : text;
    do { y.font = `800 ${size}px Baloo, Script`; size -= 6; } while (y.measureText(label).width > c.width - 140);
    y.textBaseline = 'middle';
    y.lineJoin = 'round';
    y.lineCap = 'round';
    if (isMelo) {
      const w1 = y.measureText('Melo').width;
      const w2 = y.measureText('Pop').width;
      const x0 = (c.width - (w1 + w2)) / 2;
      y.textAlign = 'left';
      y.lineWidth = isFront ? 38 : 50;
      y.strokeStyle = isFront ? '#ffffff' : '#3a1a78';
      y.strokeText('Melo', x0, c.height / 2);
      y.strokeText('Pop', x0 + w1, c.height / 2);
      if (isFront) {
        const g1 = y.createLinearGradient(0, 70, 0, 265);
        g1.addColorStop(0, '#ffef5e');
        g1.addColorStop(1, '#ffb81c');
        y.fillStyle = g1;
        y.fillText('Melo', x0, c.height / 2);
        const g2 = y.createLinearGradient(0, 70, 0, 265);
        g2.addColorStop(0, '#ff7399');
        g2.addColorStop(1, '#ff356b');
        y.fillStyle = g2;
        y.fillText('Pop', x0 + w1, c.height / 2);
      } else {
        y.fillStyle = '#3a1a78';
        y.fillText('Melo', x0, c.height / 2);
        y.fillText('Pop', x0 + w1, c.height / 2);
      }
    } else {
      y.textAlign = 'center';
      y.lineWidth = isFront ? 34 : 46;
      y.strokeStyle = isFront ? '#ffffff' : '#3a1a78';
      y.strokeText(label, c.width / 2, c.height / 2);
      y.fillStyle = isFront ? '#ffd22b' : '#3a1a78';
      y.fillText(label, c.width / 2, c.height / 2);
    }
    return k;
  };
  const side = draw(false);
  const front = draw(true);
  const root = group();
  const plane = (img, z) => {
    const m = new THREE.MeshBasicMaterial({ map: texture(img), transparent: true, alphaTest: 0.35, toneMapped: false, fog: false });
    const p = new THREE.Mesh(new THREE.PlaneGeometry(7.9, 7.9 * c.height / c.width), m);
    p.position.z = z;
    root.add(p);
  };
  for (let i = 0; i < 12; i++) plane(side, -0.34 + i * 0.026);
  plane(front, 0);
  return root;
}

/** Confetti framed cleanly along left/right & behind cast — never blocking Melo's face or title! */
function makeConfetti() {
  const r = rng(5), colors = ['#ff5d8f', '#ffd23f', '#4fd1ff', '#8cff6b', '#b985ff'];
  const geo = starGeometry(0.11, 0.03, 0.015);
  const mats = colors.map(c => mat(c, { emissive: c, emissiveIntensity: 0.38 }));
  const root = group();
  for (let i = 0; i < 56; i++) {
    const p = mesh(geo, mats[i % mats.length], 0, 0, 0, false);
    const side = i % 2 === 0 ? -1 : 1;
    const x = side * (3.6 + r() * 6.5);
    const z = -2.2 - r() * 5.0;
    p.userData = [x, r() * 11, z, r() * 7, 0.55 + r() * 0.75];
    root.add(p);
  }
  return root;
}

window.init = async data => {
  story = data;
  const face = new FontFace('Baloo', 'url(../assets/fonts/Baloo2.ttf)', { weight: '400 800' });
  await face.load();
  document.fonts.add(face);
  if (story.font) {
    const script = new FontFace('Script', `url(../assets/fonts/${story.font})`, { weight: '100 900' });
    await script.load();
    document.fonts.add(script);
  }

  renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(1);
  renderer.setSize(W, H, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  out = document.getElementById('o');
  out.width = W;
  out.height = H;
  ctx = out.getContext('2d');

  scene = new THREE.Scene();
  // Studio IBL environment lighting (huge Pixar/vinyl-toy realism boost!)
  scene.environment = buildStudioEnv(renderer);
  scene.environmentIntensity = 0.42;
  camera = new THREE.PerspectiveCamera(32, W / H, 0.1, 400);
  world = makeWorld();
  kid = makeKid();
  pip = makePip();
  bun = makeBunny();
  title = makeTitle(story.brand);
  confetti = makeConfetti();
  prop = makeProp(story.rhyme, story.title);

  hemi = new THREE.HemisphereLight('#ffffff', '#66aa66', 1.3);
  key = new THREE.DirectionalLight('#fff5e0', 2.25);
  rim = new THREE.DirectionalLight('#ffa8ec', 1.45);
  key.castShadow = true;
  const shadowRes = W >= 2560 ? 2048 : 1536;
  key.shadow.mapSize.set(shadowRes, shadowRes);
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.035;
  key.shadow.radius = 4;
  Object.assign(key.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10, near: 1, far: 65 });
  if (prop.pond) world.clearFlowers(prop.pond.radius, prop.pond.z);
  scene.add(world.scene, prop.root, kid.root, pip.root, bun.root, title, confetti, hemi, key, key.target, rim, rim.target);
};

const blink = (t, offset) => {
  const u = (t + offset) % 3.1;
  return u < 0.18 ? Math.sin(u / 0.18 * PI) : 0;
};

function wordAt(line, t) {
  const words = story.timeline[line];
  let i = 0;
  while (i < words.length - 1 && t >= words[i][2]) i++;
  return i;
}

function perform(t, shot, st, u, line) {
  const beat = story.beat;
  const phase = (t / beat) % 1;
  const hop = Math.sin(phase * PI);
  const sway = Math.sin(t / beat * PI);
  const sing = story.env[Math.min(story.env.length - 1, Math.round(t * FPS))] || 0;
  const open = sing > 0.06 ? clamp(0.2 + sing * 0.9) : 0;

  const p = {
    bounce: hop * 0.16, sway: sway * 0.06, tilt: -sway * 0.11, blink: blink(t, 0.4), mouth: open, brow: sing * 0.045,
    left: [0.55 + sway * 0.25, 0.1, 0.35], right: [0.55 - sway * 0.25, 0.1, 0.35],
  };
  const wave = [2.25 + Math.sin(t * 9) * 0.12, 0.15, 0.45 + Math.sin(t * 9) * 0.45];
  const sparkleHands = s => [1.75 + Math.sin(t * PI / beat + s) * 0.28, 0.32, 0.78 + Math.sin(t * 7 + s) * 0.28];
  const pipPose = { bounce: Math.sin(t * 2.6) * 0.16, tilt: Math.sin(t * 2) * 0.16, blink: blink(t, 1.7), mouth: open * 0.8 };
  const bunPose = { bounce: hop * 0.42, tilt: sway * 0.14, flop: hop * 0.22, blink: blink(t, 2.3), mouth: open * 0.7 };

  kid.root.position.set(0, 0, 0);
  kid.root.rotation.set(0, 0, 0);
  pip.root.position.set(-3.1, 3.65, 0);
  pip.root.scale.setScalar(0.92);
  bun.root.position.set(2.55, 0, 0.35);
  bun.root.rotation.y = -0.25;
  bun.root.visible = true;
  world.ride.visible = false;
  world.diamond.visible = false;
  // Cleanly separated from clouds!
  world.moon.position.set(9.5, 13.5, -24);
  world.moon.scale.setScalar(1.05);
  world.sun.position.set(10.5, 13.5, -24);
  title.visible = confetti.visible = false;

  const hasSideProp = prop.focus && Math.abs(prop.focus[0]) > 1.2;
  if (hasSideProp || story.theme === 'day') {
    bun.root.position.set(-2.55, 0, 0.35);
    bun.root.rotation.y = 0.25;
    pip.root.position.set(-3.2, 4.15, 0);
  }

  if (shot === 'intro' || shot === 'outro') {
    p.right = wave;
    p.mouth = open || 0.42;
    title.visible = confetti.visible = true;
    const pop = shot === 'intro' ? backOut(st / 0.85) : 1;
    title.position.set(0, 6.25 + Math.sin(t * 2) * 0.08, 0.4);
    title.scale.setScalar(1.08 * Math.max(0.01, pop));
    title.rotation.y = Math.sin(t * 1.3) * 0.1;
    pip.root.position.set(-3.15, 3.05, 0.25);
    world.moon.position.set(14.5, 14.5, -25);
    world.sun.position.set(14.5, 14.0, -25);
    if (shot === 'outro') {
      p.left = [2.25 - Math.sin(t * 9) * 0.12, 0.15, 0.45 - Math.sin(t * 9) * 0.45];
      p.mouth = open || 0.58;
    }
  } else if (shot === 'show') {
    p.left = sparkleHands(0);
    p.right = [2.0, 0.2, 0.3];
    p.look = [0.55, 0];
  } else if (shot === 'close') {
    p.left = wave.slice();
    p.tilt = sway * 0.14;
    p.brow = 0.07;
  } else if (shot === 'prop') {
    p.right = [1.55, 0.25, 0.15];
    p.turn = 0.38;
    p.look = [0.75, -0.1];
    p.tilt = -0.07;
  } else if (shot === 'twinkle') {
    p.left = sparkleHands(0);
    p.right = sparkleHands(PI);
    p.nod = -0.12;
    p.look = [sway * 0.45, 0.7];
    pipPose.turn = sway * 0.45;
  } else if (shot === 'wonder') {
    p.chin = true;
    p.left = [0.3, 0.1, 0.3];
    p.tilt = 0.16 + sway * 0.04;
    p.look = [-0.65, 0.65];
    p.brow = 0.08;
    p.bounce = hop * 0.06;
    pip.root.position.set(-2.3, 4.05, 0.2);
    pipPose.turn = 0.32;
    bun.root.position.set(2.35, 0, 0.2);
    bunPose.bounce = 0;
    bunPose.tilt = -0.18;
  } else if (shot === 'high' || shot === 'diamond') {
    const rise = shot === 'high' ? ease(st / (story.beat * 7)) : 1;
    const y = lerp(3.2, 12.2, rise) + Math.sin(t * 2) * 0.12;
    const cloudTopY = y - 0.15;
    world.ride.visible = true;
    world.ride.position.set(0, y - 0.9, 0);
    // BOTH Melo and Bun stand solidly ON TOP of the wide cloud — zero floating, zero hand clipping!
    if (shot === 'diamond') {
      kid.root.position.set(-0.55, cloudTopY, 0.45);
      bun.root.position.set(-2.95, cloudTopY + 0.05, 0.52);
      bun.root.rotation.y = 0.22;
      pip.root.position.set(4.5, y + 1.25, 0.2);
    } else {
      kid.root.position.set(-0.85, cloudTopY, 0.45);
      bun.root.position.set(1.95, cloudTopY + 0.05, 0.52);
      bun.root.rotation.y = -0.22;
      pip.root.position.set(-3.4, y + 2.6, 0.1);
    }
    bunPose.bounce = hop * 0.18;
    p.bounce = hop * 0.1;
    if (shot === 'high') {
      p.left = [2.45 + sway * 0.18, 0.2, 0.2];
      p.right = [2.45 - sway * 0.18, 0.2, 0.2];
      p.mouth = open || 0.48;
      world.moon.position.set(9.5, 18.5, -20);
    } else {
      p.right = [2.05, 0.1, 0.08];
      p.left = [0.72, 0.25, 0.55];
      p.turn = 0.25;
      p.tilt = -0.08;
      p.look = [0.75, 0.55];
      p.brow = 0.08;
      pipPose.turn = -0.35;
      world.diamond.visible = true;
      world.diamond.position.set(2.85, y + 3.85 + Math.sin(t * 2.4) * 0.18, -0.3);
      world.diamond.scale.setScalar(0.8 * backOut(st / 0.7) + 0.001);
      world.moon.position.set(-10.5, 19.2, -22);
    }
  } else if (shot === 'dance') {
    const flip = Math.floor(t / beat) % 2;
    p.left = flip ? [2.45, 0.2, 0.3] : [1.1, 0.4, 1.2];
    p.right = flip ? [1.1, 0.4, 1.2] : [2.45, 0.2, 0.3];
    p.bounce = hop * 0.38;
    p.sway = sway * 0.12;
    p.step = flip ? [0.16 * hop, 0] : [0, 0.16 * hop];
    kid.root.rotation.y = sway * 0.28;
    pip.root.position.set(-3.2 + Math.sin(t * 2) * 0.28, 4.2, -0.35);
    pipPose.turn = Math.sin(t * PI / beat) * 0.45;
    bunPose.bounce = hop * 0.72;
  } else {
    p.left = sparkleHands(0);
    p.right = sparkleHands(PI);
    pip.root.position.set(-2.35, 3.8, 0.45);
    if (!hasSideProp && story.theme !== 'day') bun.root.position.set(2.3, 0, 0.55);
    world.moon.position.set(8.2, 11.2, -22);
  }

  prop.tick({ t, beat, hop, sway, line, st, u: line < 0 ? 0 : u, kid, bun, pose: p });
  kid.apply(p);
  pip.apply(pipPose);
  bun.apply(bunPose);
  confetti.children.forEach(c => {
    const [x, y, z, phase0, speed] = c.userData;
    c.position.set(x + Math.sin(t * 1.8 + phase0) * 0.5, 11.2 - ((y + t * speed * 1.45) % 12), z);
    c.rotation.set(t * 1.8 + phase0, t * speed, phase0);
  });
}

function aim(shot, st, u) {
  const y = kid.root.position.y;
  const at = prop.focus || [0, 2.5, 0];
  const k = ease(u);
  // Slightly wider, well-composed framing so FULL bodies + feet sit cleanly above compact caption bar!
  const moves = {
    intro:   [[-2.8, 5.2, 23.0], [0, 4.2, 17.8], [0, 3.1, 0], [0, 3.3, 0]],
    twinkle: [[-4.2, 2.6, 16.5], [1.4, 2.9, 15.2], [0, 2.9, 0], [0, 3.1, 0]],
    wonder:  [[2.0, 3.6, 12.2], [0.6, 3.4, 10.6], [0, 2.75, 0], [0, 2.8, 0]],
    high:    [[4.6, y + 7.2, 19.5], [-1.8, y + 3.4, 16.8], [0, y + 1.0, 0], [0, y + 1.3, 0]],
    diamond: [[-2.8, y + 1.8, 18.2], [2.2, y + 2.6, 16.6], [0.3, y + 1.8, 0], [0.4, y + 2.0, 0]],
    dance:   [[-6.8, 4.4, 14.5], [6.4, 3.6, 14.5], [0, 2.2, 0], [0, 2.35, 0]],
    finale:  [[0.5, 3.1, 13.5], [-0.8, 3.8, 16.4], [0, 2.55, 0], [0, 2.85, 0]],
    outro:   [[0, 4.2, 17.8], [2.4, 4.9, 20.5], [0, 3.3, 0], [0, 3.15, 0]],
    show:    [[-3.8, 3.2, 17.2], [1.8, 3.4, 16.0], [0.4, 2.25, 0], [0.5, 2.35, 0]],
    close:   [[-1.5, 3.6, 12.0], [1.1, 3.3, 10.8], [0, 2.75, 0], [0, 2.8, 0]],
    prop:    [[at[0] + 3.8, at[1] + 1.7, 13.5], [at[0] - 0.5, at[1] + 1.1, 12.2], [at[0] * 0.58, at[1], 0], [at[0] * 0.62, at[1], 0]],
  }[shot] || [[-3.8, 3.2, 17.2], [1.8, 3.4, 16.0], [0.4, 2.25, 0], [0.5, 2.35, 0]];
  const [a, b, c, d] = moves.map(v => V(...v));
  camera.position.lerpVectors(a, b, k);
  camera.position.y += Math.sin(st * 1.2) * 0.04;
  const target = c.lerp(d, k);
  camera.lookAt(target);
  return target;
}

function outlined(text, x, y, size, fill, stroke = '#2a1258', width = 8) {
  ctx.font = `800 ${size * S}px Baloo, Script`;
  ctx.lineWidth = width * S;
  ctx.strokeStyle = stroke;
  ctx.strokeText(text, x * S, y * S);
  ctx.fillStyle = fill;
  ctx.fillText(text, x * S, y * S);
}

/** Sleek translucent frosted pill bar — compact so full characters & shoes shine cleanly! */
function sleekPill(x, y, w, h, border = '#ffca3a') {
  ctx.save();
  ctx.shadowColor = 'rgba(20, 12, 54, 0.28)';
  ctx.shadowBlur = 16 * S;
  ctx.shadowOffsetY = 5 * S;
  ctx.beginPath();
  ctx.roundRect(x * S, y * S, w * S, h * S, (h / 2) * S);
  ctx.fillStyle = 'rgba(255, 252, 244, 0.90)';
  ctx.fill();
  ctx.restore();
  ctx.beginPath();
  ctx.roundRect(x * S, y * S, w * S, h * S, (h / 2) * S);
  ctx.lineWidth = 4.5 * S;
  ctx.strokeStyle = border;
  ctx.stroke();
}

function lyrics(line, t) {
  const words = story.timeline[line];
  let size = 46;
  const gap = 15;
  const measure = () => {
    ctx.font = `800 ${size * S}px Baloo, Script`;
    return words.reduce((n, w) => n + ctx.measureText(w[0]).width / S, 0) + gap * (words.length - 1);
  };
  let total = measure();
  while (total > 1060 && size > 26) {
    size -= 2;
    total = measure();
  }
  const barH = 68;
  const barY = 636;
  sleekPill((1280 - total) / 2 - 42, barY, total + 84, barH, '#ffca3a');
  // right-to-left scripts fill the line from the right
  let x = (1280 - total) / 2 + (story.rtl ? total : 0);
  const now = wordAt(line, t);
  ctx.textAlign = 'left';
  words.forEach(([text, start, end], i) => {
    ctx.font = `800 ${size * S}px Baloo, Script`;
    const active = i === now && t >= start && t < end;
    const lift = active ? 9 * Math.sin(PI * clamp((t - start) / Math.max(0.01, end - start))) : 0;
    const width = ctx.measureText(text).width / S;
    if (story.rtl) x -= width;
    outlined(text, x, barY + barH / 2 + 2 - lift, size, active ? '#ff2a78' : t >= end ? '#6a3ad8' : '#3d396a', '#ffffff', 5);
    x += story.rtl ? -gap : width + gap;
  });
  ctx.textAlign = 'center';
}

window.renderFrame = f => {
  const t = f / FPS;
  const { beat, total, starts } = story;
  const count = story.timeline.length;
  const line = starts.filter(s => t >= s).length - 1;
  const shot = line < 0 ? 'intro' : line >= count ? 'outro' : story.shots[line % story.shots.length];
  const start = line < 0 ? 0 : starts[line];
  const end = line < 0 ? starts[0] : line >= count ? total : starts[line + 1];
  const st = t - start, u = clamp(st / Math.max(0.01, end - start));

  const party = shot === 'intro' || shot === 'outro';
  const sky = SKIES[party ? 'party' : story.theme];
  world.setDay(story.theme === 'day', party);
  world.sky.uniforms.top.value.set(sky.top);
  world.sky.uniforms.mid.value.set(sky.mid);
  world.sky.uniforms.low.value.set(sky.low);
  hemi.color.set(sky.hemi);
  hemi.groundColor.set(sky.ground);
  key.color.set(sky.key);
  scene.fog = new THREE.Fog(sky.low, 48, 155);

  world.tick(t, beat);
  perform(t, shot, st, u, line >= count ? count - 1 : line);
  const target = aim(shot, st, u);
  key.target.position.copy(target);
  key.position.copy(target).add(V(-7, 11, 12));
  rim.target.position.copy(target);
  rim.position.copy(target).add(V(8, 5, -9));
  renderer.render(scene, camera);

  ctx.globalCompositeOperation = 'source-over';
  ctx.filter = 'none';
  ctx.drawImage(renderer.domElement, 0, 0);

  // Subtle soft glow bloom (resolution-scaled!)
  const [small, sx] = window.bloom || (window.bloom = canvas(Math.round(W / 8), Math.round(H / 8)));
  sx.filter = `brightness(.55) contrast(2.6) blur(${Math.max(2, Math.round(3 * S))}px)`;
  sx.drawImage(out, 0, 0, small.width, small.height);
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 0.11;
  ctx.drawImage(small, 0, 0, W, H);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';

  ctx.lineJoin = 'round';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.direction = story.rtl ? 'rtl' : 'ltr';
  if (party) {
    const text = shot === 'outro' ? story.outro : st < (end - start) * 0.55 ? story.intro : story.title;
    ctx.font = `800 ${38 * S}px Baloo, Script`;
    const w = Math.min(1040, ctx.measureText(text).width / S + 76);
    sleekPill((1280 - w) / 2, 640, w, 64, '#ffca3a');
    outlined(text, 640, 673, 38, '#5222b8', '#ffffff', 4);
  } else {
    ctx.textAlign = 'left';
    outlined(story.brand, 26, 38, 32, '#ffe14d', '#2b145c', 7);
    ctx.textAlign = 'center';
    lyrics(line, t);
  }

  // Smooth subtle transition flash between shots
  const flash = line >= 0 ? 0.35 * clamp(1 - st / 0.18) : 0;
  if (flash > 0) {
    ctx.fillStyle = `rgba(255,255,255,${flash})`;
    ctx.fillRect(0, 0, W, H);
  }
  return out.toDataURL('image/jpeg', 0.94);
};
window.ready = true;
