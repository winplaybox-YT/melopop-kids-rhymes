// Channel art: the MeloPop cast rendered on transparent layers, composited with text.
import { THREE, V, canvas } from './util.js';
import { makeKid, makePip, makeBunny } from './chars.js';
import { makeWorld } from './world.js';

const PI = Math.PI;

function lights(scene, skyColor, ground) {
  const key = new THREE.DirectionalLight('#fff0d6', 2.0);
  const rim = new THREE.DirectionalLight('#ff9ee6', 1.6);
  key.position.set(-6, 10, 11);
  rim.position.set(8, 5, -9);
  scene.add(new THREE.HemisphereLight(skyColor, ground, 1.35), key, rim);
}

function renderer(w, h) {
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  r.setSize(w, h, false);
  r.toneMapping = THREE.NeutralToneMapping;
  return r;
}

/** Characters placed in canvas pixels: [x, y] of the root and pixels per world unit. */
function cast(w, h, actors) {
  const r = renderer(w, h), scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(20, w / h, 10, 30000);
  camera.position.z = h / 2 / Math.tan(10 * PI / 180);
  lights(scene, '#fff0fa', '#8fd07a');
  for (const { make, at: [x, y], scale, pose, turn = 0 } of actors) {
    const a = make();
    a.apply(pose);
    a.root.position.set(x - w / 2, h / 2 - y, 0);
    a.root.scale.setScalar(scale);
    a.root.rotation.y = turn;
    scene.add(a.root);
  }
  r.render(scene, camera);
  return r.domElement;
}

function garden(w, h, sky) {
  const r = renderer(w, h), scene = new THREE.Scene(), world = makeWorld();
  r.shadowMap.enabled = true;
  r.shadowMap.type = THREE.PCFSoftShadowMap;
  for (const k of ['top', 'mid', 'low']) world.sky.uniforms[k].value.set(sky[k]);
  world.ride.visible = world.diamond.visible = false;
  world.moon.position.set(11, 10.5, -24);
  world.tick(2, 60 / 112);
  scene.fog = new THREE.Fog(sky.low, 45, 150);
  scene.add(world.scene);
  lights(scene, '#fff0fa', '#8fd07a');
  const camera = new THREE.PerspectiveCamera(32, w / h, 0.1, 400);
  camera.position.set(0, 4.6, 22);
  camera.lookAt(V(0, 3.5, 0));
  r.render(scene, camera);
  return r.domElement;
}

function text(ctx, s, x, y, size, maxWidth, fill, stroke, width) {
  do { ctx.font = `800 ${size}px Baloo, Script`; size -= 2; } while (ctx.measureText(s).width > maxWidth);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = width;
  ctx.strokeStyle = stroke;
  ctx.strokeText(s, x, y);
  ctx.fillStyle = fill;
  ctx.fillText(s, x, y);
}

function pill(ctx, x, y, w, h, fill, stroke) {
  ctx.beginPath();
  ctx.roundRect(x - w / 2, y - h / 2, w, h, h / 2);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = 10;
  ctx.strokeStyle = stroke;
  ctx.stroke();
}

function star(ctx, x, y, r, fill) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const d = i % 2 ? r * 0.5 : r, a = -PI / 2 + i * PI / 5;
    ctx.lineTo(x + d * Math.cos(a), y + d * Math.sin(a));
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

const gradient = (ctx, y0, y1) => {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, '#fff76a');
  g.addColorStop(0.55, '#ffd21f');
  g.addColorStop(1, '#ff7a3d');
  return g;
};

/** YouTube crops avatars to a circle, so everything that matters stays inside it. */
function avatar(ctx, { words: [name, tag], colors }) {
  const g = ctx.createRadialGradient(400, 320, 40, 400, 400, 560);
  colors.glow.forEach((c, i) => g.addColorStop(i / (colors.glow.length - 1), c));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 800, 800);
  ctx.fillStyle = 'rgba(255,255,255,.13)';
  for (let i = 0; i < 16; i++) {
    ctx.beginPath();
    ctx.moveTo(400, 340);
    ctx.arc(400, 340, 700, i * PI / 8, i * PI / 8 + PI / 16);
    ctx.fill();
  }
  for (const [x, y, r] of [[135, 235, 30], [215, 110, 18], [112, 400, 16], [690, 400, 24], [520, 62, 14]]) star(ctx, x, y, r, '#fff6a8');
  ctx.drawImage(cast(800, 800, [
    { make: makeKid, at: [370, 905], scale: 172, pose: { mouth: 0.6, brow: 0.05, tilt: -0.08, left: [0.35, 0, 0.2], right: [1.6, 0.5, 1.2] } },
    { make: makePip, at: [622, 208], scale: 92, pose: { mouth: 0.55, tilt: -0.2 } },
  ]), 0, 0);
  pill(ctx, 400, 610, 610, 158, colors.badge, '#ffffff');
  text(ctx, name, 400, 618, 148, 540, gradient(ctx, 555, 675), '#3b1a6e', 18);
  pill(ctx, 400, 724, 300, 86, '#ffffff', colors.badge);
  text(ctx, tag, 400, 730, 74, 250, colors.badge, '#ffffff', 2);
}

/** Text and characters sit inside the 1546x423 area YouTube shows on every device. */
function banner(ctx, { brand, tagline, colors }) {
  ctx.filter = 'blur(3px)';
  ctx.drawImage(garden(2560, 1440, colors.sky), 0, 0);
  ctx.filter = 'none';
  const veil = ctx.createRadialGradient(1280, 690, 100, 1280, 690, 700);
  veil.addColorStop(0, 'rgba(40,16,100,.22)');
  veil.addColorStop(1, 'rgba(40,16,100,0)');
  ctx.fillStyle = veil;
  ctx.fillRect(0, 0, 2560, 1440);
  ctx.fillStyle = 'rgba(30,70,30,.28)';
  for (const [x, y, w] of [[675, 917, 112], [1885, 918, 85]]) {
    ctx.beginPath();
    ctx.ellipse(x, y, w, 14, 0, 0, 2 * PI);
    ctx.fill();
  }
  ctx.drawImage(cast(2560, 1440, [
    { make: makeKid, at: [675, 915], scale: 76, turn: 0.15, pose: { mouth: 0.55, brow: 0.05, left: [0.5, 0.1, 0.35], right: [2.25, 0.15, 0.45] } },
    { make: makePip, at: [1925, 622], scale: 80, pose: { mouth: 0.6, tilt: -0.18 } },
    { make: makeBunny, at: [1885, 918], scale: 67, turn: -0.2, pose: { mouth: 0.5, tilt: -0.1 } },
  ]), 0, 0);
  text(ctx, brand, 1280, 665, 180, 910, gradient(ctx, 590, 740), '#3b1a6e', 24);
  ctx.font = '800 56px Baloo, Script';
  const width = Math.min(920, ctx.measureText(tagline).width + 80);
  pill(ctx, 1280, 835, width, 104, 'rgba(255,251,240,.96)', '#ffb020');
  text(ctx, tagline, 1280, 840, 56, width - 60, '#5b25b0', '#ffffff', 2);
}

window.brand = async spec => {
  const face = new FontFace('Baloo', 'url(../assets/fonts/Baloo2.ttf)', { weight: '400 800' });
  await face.load();
  document.fonts.add(face);
  // each channel replaces the previous one's script face
  for (const old of [...document.fonts]) if (old.family === 'Script') document.fonts.delete(old);
  if (spec.font) {
    const script = new FontFace('Script', `url(../assets/fonts/${spec.font})`, { weight: '100 900' });
    await script.load();
    document.fonts.add(script);
  }
  const [w, h] = spec.kind === 'avatar' ? [800, 800] : [2560, 1440];
  const [out, ctx] = canvas(w, h);
  ctx.direction = spec.rtl ? 'rtl' : 'ltr';
  (spec.kind === 'avatar' ? avatar : banner)(ctx, spec);
  return out.toDataURL('image/png');
};
window.ready = true;
