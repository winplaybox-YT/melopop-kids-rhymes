// Director: one shot per lyric line, rendered deterministically frame by frame.
// Pipeline adapted from the TECH UNLOCKED (Telegram @techunlockedai) three.js video skill.
import { THREE, V, clamp, lerp, ease, backOut, rng, canvas, texture, mesh, mat, group } from './util.js';
import { makeKid, makePip, makeBunny, starGeometry } from './chars.js';
import { makeWorld } from './world.js';
import { makeProp } from './props.js';

const PI = Math.PI;
const W = 1280, H = 720, FPS = 30;
let renderer, out, ctx, scene, camera, world, kid, pip, bun, hemi, key, rim, title, confetti, prop, story;

const SKIES = {
  party: { top: '#5b7cff', mid: '#c18cff', low: '#ffb3a0', hemi: '#fff0fa', ground: '#8fd07a', key: '#fff0d6' },
  day: { top: '#1f8fff', mid: '#6cc6ff', low: '#d8f4ff', hemi: '#ffffff', ground: '#8fd07a', key: '#fff3da' },
  night: { top: '#17206b', mid: '#3b47b8', low: '#b277d8', hemi: '#c9d4ff', ground: '#6fae8a', key: '#ffe7c2' },
};

/** Extruded-looking title: the word drawn on stacked planes. */
function makeTitle(text) {
  const [c, x] = canvas(1600, 340);
  const draw = (fill, stroke) => {
    const [k, y] = canvas(c.width, c.height);
    let size = 230;
    do { y.font = `800 ${size}px Baloo`; size -= 6; } while (y.measureText(text).width > c.width - 90);
    y.textAlign = 'center';
    y.textBaseline = 'middle';
    y.lineJoin = 'round';
    y.lineWidth = 34;
    y.strokeStyle = stroke;
    y.strokeText(text, c.width / 2, c.height / 2);
    y.fillStyle = fill(y);
    y.fillText(text, c.width / 2, c.height / 2);
    return k;
  };
  const side = draw(() => '#5a1f8c', '#5a1f8c');
  const front = draw(y => {
    const g = y.createLinearGradient(0, 70, 0, 270);
    g.addColorStop(0, '#fff76a');
    g.addColorStop(0.55, '#ffd21f');
    g.addColorStop(1, '#ff7a3d');
    return g;
  }, '#ffffff');
  const root = group();
  const plane = (img, z) => {
    const m = new THREE.MeshBasicMaterial({ map: texture(img), transparent: true, alphaTest: 0.35, toneMapped: false, fog: false });
    const p = new THREE.Mesh(new THREE.PlaneGeometry(8.2, 8.2 * c.height / c.width), m);
    p.position.z = z;
    root.add(p);
  };
  for (let i = 0; i < 12; i++) plane(side, -0.3 + i * 0.024);
  plane(front, 0);
  return root;
}

function makeConfetti() {
  const r = rng(5), colors = ['#ff5d8f', '#ffd23f', '#4fd1ff', '#8cff6b', '#b985ff'];
  const geo = starGeometry(0.14, 0.04, 0.02);
  const mats = colors.map(c => mat(c, { emissive: c, emissiveIntensity: 0.45 }));
  const root = group();
  for (let i = 0; i < 90; i++) {
    const p = mesh(geo, mats[i % mats.length], 0, 0, 0, false);
    p.userData = [(r() - 0.5) * 18, r() * 11, (r() - 0.5) * 7 - 1, r() * 7, 0.7 + r()];
    root.add(p);
  }
  return root;
}

window.init = async data => {
  story = data;
  const face = new FontFace('Baloo', 'url(../assets/fonts/Baloo2.ttf)', { weight: '400 800' });
  await face.load();
  document.fonts.add(face);

  renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(W, H, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.NeutralToneMapping;
  out = document.getElementById('o');
  out.width = W;
  out.height = H;
  ctx = out.getContext('2d');

  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(32, W / H, 0.1, 400);
  world = makeWorld();
  kid = makeKid();
  pip = makePip();
  bun = makeBunny();
  title = makeTitle(story.brand);
  confetti = makeConfetti();
  prop = makeProp(story.rhyme);
  hemi = new THREE.HemisphereLight('#ffffff', '#66aa66', 1.35);
  key = new THREE.DirectionalLight('#ffffff', 2.0);
  rim = new THREE.DirectionalLight('#ff9ee6', 1.6);
  key.castShadow = true;
  key.shadow.mapSize.set(1536, 1536);
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.04;
  key.shadow.radius = 5;
  Object.assign(key.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 60 });
  if (prop.pond) world.clearFlowers(prop.pond.radius, prop.pond.z);
  scene.add(world.scene, prop.root, kid.root, pip.root, bun.root, title, confetti, hemi, key, key.target, rim, rim.target);
};

/** Blinks every few seconds, offset per character. */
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
    bounce: hop * 0.18, sway: sway * 0.07, tilt: -sway * 0.12, blink: blink(t, 0.4), mouth: open, brow: sing * 0.05,
    left: [0.55 + sway * 0.25, 0.1, 0.35], right: [0.55 - sway * 0.25, 0.1, 0.35],
  };
  const wave = [2.25 + Math.sin(t * 9) * 0.12, 0.15, 0.45 + Math.sin(t * 9) * 0.5];
  const sparkleHands = s => [1.75 + Math.sin(t * PI / beat + s) * 0.3, 0.35, 0.8 + Math.sin(t * 7 + s) * 0.3];
  const pipPose = { bounce: Math.sin(t * 2.6) * 0.18, tilt: Math.sin(t * 2) * 0.18, blink: blink(t, 1.7), mouth: open * 0.8 };
  const bunPose = { bounce: hop * 0.45, tilt: sway * 0.15, flop: hop * 0.25, blink: blink(t, 2.3), mouth: open * 0.7 };

  kid.root.position.set(0, 0, 0);
  kid.root.rotation.set(0, 0, 0);
  pip.root.position.set(-3, 3.6, 0);
  pip.root.scale.setScalar(0.95);
  bun.root.position.set(2.7, 0, 0.4);
  bun.root.rotation.y = -0.25;
  bun.root.visible = true;
  world.ride.visible = false;
  world.diamond.visible = false;
  world.moon.position.set(12, 13, -24);
  world.moon.scale.setScalar(1.1);
  world.sun.position.set(11, 13, -24);
  title.visible = confetti.visible = false;
  const storyProp = story.theme === 'day';
  if (storyProp) {
    bun.root.position.set(-2.7, 0, 0.4);
    bun.root.rotation.y = 0.25;
    pip.root.position.set(-3.2, 4.1, 0);
  }

  if (shot === 'intro' || shot === 'outro') {
    p.right = wave;
    p.mouth = open || 0.45;
    title.visible = confetti.visible = true;
    const pop = shot === 'intro' ? backOut(st / 0.9) : 1;
    title.position.set(0, 6.05 + Math.sin(t * 2) * 0.1, 0.4);
    title.scale.setScalar(1.12 * Math.max(0.01, pop));
    title.rotation.y = Math.sin(t * 1.4) * 0.14;
    pip.root.position.set(-3.1, 2.9, 0.3);
    world.moon.position.set(17, 14, -26);
    world.sun.position.set(17, 13, -26);
    if (shot === 'outro') {
      p.left = [2.25 - Math.sin(t * 9) * 0.12, 0.15, 0.45 - Math.sin(t * 9) * 0.5];
      p.mouth = open || 0.6;
    }
  } else if (shot === 'show') {
    p.left = sparkleHands(0);
    p.right = [2.0, 0.2, 0.3];
    p.look = [0.6, 0];
  } else if (shot === 'close') {
    p.left = wave.slice();
    p.tilt = sway * 0.16;
    p.brow = 0.08;
  } else if (shot === 'prop') {
    p.right = [1.55, 0.25, 0.15];
    p.turn = 0.4;
    p.look = [0.8, -0.1];
    p.tilt = -0.08;
  } else if (shot === 'twinkle') {
    p.left = sparkleHands(0);
    p.right = sparkleHands(PI);
    p.nod = -0.14;
    p.look = [sway * 0.5, 0.8];
    pipPose.turn = sway * 0.5;
  } else if (shot === 'wonder') {
    p.chin = true;
    p.left = [0.3, 0.1, 0.3];
    p.tilt = 0.18 + sway * 0.04;
    p.look = [-0.7, 0.75];
    p.brow = 0.09;
    p.bounce = hop * 0.06;
    pip.root.position.set(-2.25, 4.0, 0.2);
    pipPose.turn = 0.35;
    bun.root.position.set(2.35, 0, 0.2);
    bunPose.bounce = 0;
    bunPose.tilt = -0.2;
  } else if (shot === 'high' || shot === 'diamond') {
    const rise = shot === 'high' ? ease(st / (story.beat * 7)) : 1;
    const y = lerp(3, 12, rise) + Math.sin(t * 2) * 0.15;
    world.ride.visible = true;
    world.ride.position.set(0, y - 0.95, 0);
    kid.root.position.set(shot === 'diamond' ? -1.5 : -0.4, y - 0.45, 0.5);
    bun.root.position.set(shot === 'diamond' ? -3.6 : 1.9, y - 0.05, 0.7);
    bunPose.bounce = hop * 0.2;
    pip.root.position.set(shot === 'diamond' ? 4.6 : -3.3, y + (shot === 'diamond' ? 1.2 : 2.6), 0);
    p.bounce = hop * 0.1;
    if (shot === 'high') {
      p.left = [2.5 + sway * 0.2, 0.2, 0.2];
      p.right = [2.5 - sway * 0.2, 0.2, 0.2];
      p.mouth = open || 0.5;
      world.moon.position.set(9, 18, -18);
    } else {
      p.right = [2.05, 0.1, 0.05];
      p.left = [0.7, 0.3, 0.7];
      p.turn = 0.3;
      p.tilt = -0.1;
      p.look = [0.8, 0.6];
      p.brow = 0.09;
      pipPose.turn = -0.4;
      world.diamond.visible = true;
      world.diamond.position.set(2.1, y + 4.0 + Math.sin(t * 2.4) * 0.2, -0.3);
      world.diamond.scale.setScalar(0.78 * backOut(st / 0.7) + 0.001);
      world.moon.position.set(-12, 19, -20);
    }
  } else if (shot === 'dance') {
    const flip = Math.floor(t / beat) % 2;
    p.left = flip ? [2.5, 0.2, 0.3] : [1.1, 0.4, 1.3];
    p.right = flip ? [1.1, 0.4, 1.3] : [2.5, 0.2, 0.3];
    p.bounce = hop * 0.42;
    p.sway = sway * 0.14;
    p.step = flip ? [0.18 * hop, 0] : [0, 0.18 * hop];
    kid.root.rotation.y = sway * 0.3;
    pip.root.position.set(-3.2 + Math.sin(t * 2) * 0.3, 4.2, -0.4);
    if (storyProp) bunPose.turn = 0;
    pipPose.turn = Math.sin(t * PI / beat) * 0.5;
    bunPose.bounce = hop * 0.85;
  } else {
    p.left = sparkleHands(0);
    p.right = sparkleHands(PI);
    pip.root.position.set(-2.3, 3.7, 0.5);
    if (!storyProp) bun.root.position.set(2.2, 0, 0.7);
    world.moon.position.set(7.5, 10.5, -20);
  }
  // the prop may move the cast, e.g. into the boat
  prop.tick({ t, beat, hop, sway, line, st, u: line < 0 ? 0 : u, kid, bun, pose: p });
  kid.apply(p);
  pip.apply(pipPose);
  bun.apply(bunPose);
  confetti.children.forEach(c => {
    const [x, y, z, phase0, speed] = c.userData;
    c.position.set(x + Math.sin(t * 2 + phase0), 10.5 - ((y + t * speed * 1.6) % 11), z);
    c.rotation.set(t * 2 + phase0, t * speed, phase0);
  });
}

/** Camera per shot: [from, to, lookFrom, lookTo]. */
function aim(shot, st, u) {
  const y = kid.root.position.y;
  const at = prop.focus;
  const k = ease(u);
  const moves = {
    intro: [[-3, 5.5, 22], [0, 4.1, 16.4], [0, 3.4, 0], [0, 3.55, 0]],
    twinkle: [[-4.5, 2.0, 14.5], [1.5, 2.3, 13.5], [0, 3.3, 0], [0, 3.5, 0]],
    wonder: [[2.2, 3.7, 10.6], [0.6, 3.5, 9.0], [0, 2.8, 0], [0, 2.85, 0]],
    high: [[5, y + 8, 18], [-2, y + 3.4, 15], [0, y + 0.9, 0], [0, y + 1.3, 0]],
    diamond: [[-3, y + 1.2, 16.5], [2.5, y + 2.4, 15], [0.4, y + 1.9, 0], [0.5, y + 2.2, 0]],
    dance: [[-7.5, 4.6, 12.5], [7, 3.6, 12.5], [0, 2.3, 0], [0, 2.4, 0]],
    finale: [[0.5, 3.2, 10.8], [-0.8, 3.9, 14.5], [0, 2.7, 0], [0, 3.0, 0]],
    outro: [[0, 4.1, 16.4], [2.5, 4.8, 19], [0, 3.55, 0], [0, 3.4, 0]],
    show: [[-4, 3.2, 16], [2, 3.4, 15], [0.4, 2.4, 0], [0.5, 2.5, 0]],
    close: [[-1.6, 3.6, 10.5], [1.2, 3.3, 9.4], [0, 2.9, 0], [0, 2.9, 0]],
    prop: [[at[0] + 3.5, at[1] + 1.6, 12], [at[0] - 0.5, at[1] + 1, 11], [at[0] * 0.6, at[1], 0], [at[0] * 0.65, at[1], 0]],
  }[shot];
  const [a, b, c, d] = moves.map(v => V(...v));
  camera.position.lerpVectors(a, b, k);
  camera.position.y += Math.sin(st * 1.3) * 0.05;
  const target = c.lerp(d, k);
  camera.lookAt(target);
  return target;
}

function outlined(text, x, y, size, fill, stroke = '#3b1a6e', width = 10) {
  ctx.font = `800 ${size}px Baloo`;
  ctx.lineWidth = width;
  ctx.strokeStyle = stroke;
  ctx.strokeText(text, x, y);
  ctx.fillStyle = fill;
  ctx.fillText(text, x, y);
}

function pill(x, y, w, h) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, h / 2);
  ctx.fillStyle = 'rgba(255,251,240,.95)';
  ctx.fill();
  ctx.lineWidth = 8;
  ctx.strokeStyle = '#ffb020';
  ctx.stroke();
}

function lyrics(line, t) {
  const words = story.timeline[line];
  let size = 66;
  const gap = 20;
  const width = () => words.reduce((n, w) => n + ctx.measureText(w[0]).width, 0) + gap * (words.length - 1);
  for (;;) {
    ctx.font = `800 ${size}px Baloo`;
    if (width() < W - 220) break;
    size -= 2;
  }
  const total = width();
  pill((W - total) / 2 - 55, 598, total + 110, 100);
  let x = (W - total) / 2;
  const now = wordAt(line, t);
  ctx.textAlign = 'left';
  words.forEach(([text, start, end], i) => {
    ctx.font = `800 ${size}px Baloo`;
    const active = i === now && t >= start && t < end;
    const lift = active ? 12 * Math.sin(PI * clamp((t - start) / (end - start))) : 0;
    outlined(text, x, 652 - lift, size, active ? '#ff2e7e' : t >= end ? '#7b45e0' : '#4a4a78', '#ffffff', 6);
    x += ctx.measureText(text).width + gap;
  });
  ctx.textAlign = 'center';
}

window.renderFrame = f => {
  const t = f / FPS;
  const { beat, total } = story;
  const { starts } = story;
  const count = story.timeline.length;
  const line = starts.filter(s => t >= s).length - 1;
  const shot = line < 0 ? 'intro' : line >= count ? 'outro' : story.shots[line % story.shots.length];
  const start = line < 0 ? 0 : starts[line];
  const end = line < 0 ? starts[0] : line >= count ? total : starts[line + 1];
  const st = t - start, u = clamp(st / (end - start));

  const party = shot === 'intro' || shot === 'outro';
  const sky = SKIES[party ? 'party' : story.theme];
  world.setDay(story.theme === 'day');
  world.sky.uniforms.top.value.set(sky.top);
  world.sky.uniforms.mid.value.set(sky.mid);
  world.sky.uniforms.low.value.set(sky.low);
  hemi.color.set(sky.hemi);
  hemi.groundColor.set(sky.ground);
  key.color.set(sky.key);
  scene.fog = new THREE.Fog(sky.low, 45, 150);

  world.tick(t, beat);
  perform(t, shot, st, u, line >= count ? count - 1 : line);
  const target = aim(shot, st, u);
  key.target.position.copy(target);
  key.position.copy(target).add(V(-6, 10, 11));
  rim.target.position.copy(target);
  rim.position.copy(target).add(V(8, 5, -9));
  renderer.render(scene, camera);

  ctx.globalCompositeOperation = 'source-over';
  ctx.filter = 'none';
  ctx.drawImage(renderer.domElement, 0, 0);
  // bloom: a blurred, high-contrast copy added back over the frame
  const [small, sx] = window.bloom || (window.bloom = canvas(W / 8, H / 8));
  sx.filter = 'brightness(.52) contrast(3) blur(3px)';
  sx.drawImage(out, 0, 0, small.width, small.height);
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 0.14;
  ctx.drawImage(small, 0, 0, W, H);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';

  ctx.lineJoin = 'round';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (party) {
    const text = shot === 'outro' ? story.outro : st < (end - start) * 0.55 ? story.intro : story.title;
    ctx.font = '800 50px Baloo';
    const w = ctx.measureText(text).width + 90;
    pill((W - w) / 2, 606, w, 88);
    outlined(text, W / 2, 652, 50, '#6a2fc0', '#ffffff', 4);
  } else {
    ctx.textAlign = 'left';
    outlined(story.brand, 28, 42, 38, '#ffe14d');
    ctx.textAlign = 'center';
    lyrics(line, t);
  }
  // quick white flash on each cut
  const flash = line >= 0 ? 0.55 * clamp(1 - st / 0.2) : 0;
  if (flash > 0) {
    ctx.fillStyle = `rgba(255,255,255,${flash})`;
    ctx.fillRect(0, 0, W, H);
  }
  return out.toDataURL('image/jpeg', 0.94);
};
window.ready = true;
