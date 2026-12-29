// Enhanced 3D helpers & procedural textures for MeloPop Pixar/toy-3D visuals.
import * as THREE from './vendor/three.module.min.js';
export { THREE };

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const ease = x => { x = clamp(x); return x * x * (3 - 2 * x); };
export const backOut = x => { x = clamp(x) - 1; return 1 + x * x * (2.7 * x + 1.7); };
export function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Standard material with soft velvety Fresnel rim light & optional subtle sheen. */
export function mat(color, o = {}) {
  const { rim = 0.28, rimColor = '#ffe4f4', ...p } = o;
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.62, metalness: 0, ...p });
  m.onBeforeCompile = s => {
    s.uniforms.uRim = { value: rim };
    s.uniforms.uRimC = { value: new THREE.Color(rimColor) };
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uRim;uniform vec3 uRimC;')
      .replace(
        '#include <opaque_fragment>',
        'float rf=pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.),2.6);outgoingLight+=uRimC*rf*uRim;\n#include <opaque_fragment>'
      );
  };
  m.customProgramCacheKey = () => `rim_${rim}_${rimColor}`;
  return m;
}
export const flat = color => new THREE.MeshBasicMaterial({ color, toneMapped: false });

export function mesh(geo, m, x = 0, y = 0, z = 0, shadow = true) {
  const o = new THREE.Mesh(geo, m);
  o.position.set(x, y, z);
  o.castShadow = shadow;
  o.receiveShadow = shadow;
  return o;
}
export function ball(r, m, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, seg = 36) {
  const o = mesh(new THREE.SphereGeometry(r, seg, Math.round(seg * 0.72)), m, x, y, z);
  o.scale.set(sx, sy, sz);
  return o;
}
export const capsule = (r, len, m, x = 0, y = 0, z = 0) => mesh(new THREE.CapsuleGeometry(r, len, 10, 24), m, x, y, z);
export const tube = (pts, r, m, tubular = 28) => mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), tubular, r, 12), m);
export function group(...children) {
  const g = new THREE.Group();
  if (children.length) g.add(...children);
  return g;
}

export function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
}
export function texture(c, repeat = 1) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat > 1) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat, repeat);
  }
  return t;
}

/** Soft meadow grass procedural texture (no flat plastic green!). */
export function makeGrassTexture(seed = 7) {
  const [c, g] = canvas(512, 512);
  const r = rng(seed);
  g.fillStyle = '#62bd4e';
  g.fillRect(0, 0, 512, 512);
  // Soft dappled patches
  for (let i = 0; i < 160; i++) {
    const x = r() * 512, y = r() * 512, rad = 22 + r() * 48;
    const grd = g.createRadialGradient(x, y, 2, x, y, rad);
    const light = r() > 0.48;
    grd.addColorStop(0, light ? 'rgba(138, 224, 96, 0.24)' : 'rgba(54, 146, 62, 0.22)');
    grd.addColorStop(1, 'rgba(98, 189, 78, 0)');
    g.fillStyle = grd;
    g.beginPath();
    g.arc(x, y, rad, 0, Math.PI * 2);
    g.fill();
  }
  // Tiny grass tufts
  for (let i = 0; i < 900; i++) {
    const x = r() * 512, y = r() * 512, h = 4 + r() * 8;
    g.strokeStyle = r() > 0.5 ? 'rgba(166, 238, 120, 0.42)' : 'rgba(42, 120, 48, 0.35)';
    g.lineWidth = 1.6;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + (r() - 0.5) * 4, y - h);
    g.stroke();
  }
  // Subtle clover specks
  for (let i = 0; i < 140; i++) {
    g.fillStyle = r() > 0.7 ? 'rgba(255, 250, 210, 0.35)' : 'rgba(190, 245, 130, 0.35)';
    g.beginPath();
    g.arc(r() * 512, r() * 512, 1.5 + r() * 1.8, 0, Math.PI * 2);
    g.fill();
  }
  return texture(c, 18);
}

/** Soft rosy cheek blush radial texture (no harsh sticker circles!). */
export function makeBlushTexture() {
  const [c, g] = canvas(128, 128);
  const grd = g.createRadialGradient(64, 64, 4, 64, 64, 60);
  grd.addColorStop(0, 'rgba(255, 108, 134, 0.62)');
  grd.addColorStop(0.55, 'rgba(255, 125, 150, 0.28)');
  grd.addColorStop(1, 'rgba(255, 130, 155, 0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  return texture(c);
}

/** Cozy denim weave texture for Melo's overalls. */
export function makeDenimTexture() {
  const [c, g] = canvas(256, 256);
  const r = rng(19);
  g.fillStyle = '#2d7fe0';
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 256; i += 4) {
    g.strokeStyle = i % 8 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(10,32,80,0.08)';
    g.lineWidth = 1;
    g.beginPath(); g.moveTo(0, i); g.lineTo(256, i); g.stroke();
    g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 256); g.stroke();
  }
  for (let i = 0; i < 120; i++) {
    g.fillStyle = 'rgba(255,255,255,0.05)';
    g.fillRect(r() * 256, r() * 256, 3, 1);
  }
  return texture(c, 2);
}

/** Soft roof shingle texture for cozy cottages. */
export function makeRoofTexture(base, dark) {
  const [c, g] = canvas(256, 256);
  g.fillStyle = base;
  g.fillRect(0, 0, 256, 256);
  const rows = 8, cols = 6;
  const rh = 256 / rows, cw = 256 / cols;
  for (let row = 0; row < rows; row++) {
    const off = (row % 2) * (cw / 2);
    for (let col = -1; col <= cols; col++) {
      g.fillStyle = (row + col) % 2 === 0 ? base : dark;
      g.beginPath();
      g.roundRect(col * cw + off + 1, row * rh + 1, cw - 2, rh - 2, [0, 0, 10, 10]);
      g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.14)';
      g.lineWidth = 1.5;
      g.stroke();
    }
  }
  return texture(c, 2);
}

/** Soft contact shadow blob placed right beneath grounded characters. */
export function contactShadow(rx = 1.1, rz = 0.85, opacity = 0.28) {
  const [c, g] = canvas(128, 128);
  const grd = g.createRadialGradient(64, 64, 8, 64, 64, 60);
  grd.addColorStop(0, `rgba(18, 28, 42, ${opacity})`);
  grd.addColorStop(0.65, `rgba(18, 28, 42, ${opacity * 0.42})`);
  grd.addColorStop(1, 'rgba(18, 28, 42, 0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  const s = new THREE.Mesh(
    new THREE.PlaneGeometry(rx * 2, rz * 2),
    new THREE.MeshBasicMaterial({ map: texture(c), transparent: true, depthWrite: false })
  );
  s.rotation.x = -Math.PI / 2;
  s.position.y = 0.025;
  return s;
}

/** Procedural studio IBL softbox environment (works offline with bundled three.module.min.js!). */
export function buildStudioEnv(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color('#d8e8ff');
  // Soft warm key softbox
  const keyBox = new THREE.Mesh(new THREE.PlaneGeometry(18, 12), new THREE.MeshBasicMaterial({ color: '#fff3d6' }));
  keyBox.position.set(-12, 10, 10);
  keyBox.lookAt(0, 0, 0);
  // Cool sky fill softbox
  const fillBox = new THREE.Mesh(new THREE.PlaneGeometry(24, 14), new THREE.MeshBasicMaterial({ color: '#b8dcff' }));
  fillBox.position.set(14, 12, 6);
  fillBox.lookAt(0, 0, 0);
  // Soft pink rim accent behind cast
  const rimBox = new THREE.Mesh(new THREE.PlaneGeometry(16, 10), new THREE.MeshBasicMaterial({ color: '#ffd1f2' }));
  rimBox.position.set(8, 6, -14);
  rimBox.lookAt(0, 0, 0);
  // Gentle meadow ground bounce
  const bounce = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshBasicMaterial({ color: '#9cd68a' }));
  bounce.rotation.x = -Math.PI / 2;
  bounce.position.y = -6;
  envScene.add(keyBox, fillBox, rimBox, bounce);
  const tex = pmrem.fromScene(envScene, 0.045).texture;
  pmrem.dispose();
  return tex;
}

/** Rich radial iris texture (Pixar-style multi-tone eye depth!). */
export function makeIrisTexture(outer = '#153a7a', mid = '#2f82eb', inner = '#74d0ff') {
  const [c, g] = canvas(256, 256);
  const grd = g.createRadialGradient(128, 128, 18, 128, 128, 124);
  grd.addColorStop(0.0, '#120a20');
  grd.addColorStop(0.46, '#120a20');
  grd.addColorStop(0.49, inner);
  grd.addColorStop(0.68, mid);
  grd.addColorStop(0.92, outer);
  grd.addColorStop(1.0, '#0d1e42');
  g.fillStyle = grd;
  g.fillRect(0, 0, 256, 256);
  // Subtle iris radial fibers
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    g.strokeStyle = i % 2 === 0 ? 'rgba(255,255,255,0.14)' : 'rgba(10,30,80,0.16)';
    g.lineWidth = 2.5;
    g.beginPath();
    g.moveTo(128 + Math.cos(a) * 62, 128 + Math.sin(a) * 62);
    g.lineTo(128 + Math.cos(a) * 112, 128 + Math.sin(a) * 112);
    g.stroke();
  }
  return texture(c);
}

/** Soft seamless clearing alpha texture (blends naturally into meadow grass with no hard disc edge!). */
export function makeClearingTexture() {
  const [c, g] = canvas(512, 512);
  const grd = g.createRadialGradient(256, 256, 90, 256, 256, 250);
  grd.addColorStop(0, 'rgba(238, 224, 188, 0.96)');
  grd.addColorStop(0.68, 'rgba(232, 214, 172, 0.78)');
  grd.addColorStop(0.88, 'rgba(220, 200, 158, 0.25)');
  grd.addColorStop(1, 'rgba(220, 200, 158, 0.0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 512, 512);
  return texture(c);
}

/** Warm ground lantern light pool texture. */
export function makeLightPoolTexture() {
  const [c, g] = canvas(256, 256);
  const grd = g.createRadialGradient(128, 128, 6, 128, 128, 124);
  grd.addColorStop(0, 'rgba(255, 220, 120, 0.48)');
  grd.addColorStop(0.5, 'rgba(255, 200, 90, 0.18)');
  grd.addColorStop(1, 'rgba(255, 190, 80, 0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 256, 256);
  return texture(c);
}

/** Soft wood bark texture for tree trunks. */
export function makeWoodTexture() {
  const [c, g] = canvas(128, 256);
  const r = rng(33);
  g.fillStyle = '#8b5736';
  g.fillRect(0, 0, 128, 256);
  for (let i = 0; i < 42; i++) {
    const x = r() * 128;
    g.strokeStyle = r() > 0.5 ? 'rgba(62,34,18,0.34)' : 'rgba(188,128,84,0.22)';
    g.lineWidth = 2 + r() * 4;
    g.beginPath();
    g.moveTo(x, 0);
    g.bezierCurveTo(x + (r() - 0.5) * 14, 90, x + (r() - 0.5) * 14, 170, x, 256);
    g.stroke();
  }
  return texture(c, 1);
}

const glows = {};
export function glow(color, size, opacity = 0.8) {
  if (!glows[color]) {
    const [c, x] = canvas(128, 128);
    const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, color + 'ff');
    g.addColorStop(0.28, color + '77');
    g.addColorStop(0.6, color + '22');
    g.addColorStop(1, color + '00');
    x.fillStyle = g;
    x.fillRect(0, 0, 128, 128);
    glows[color] = texture(c);
  }
  const s = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: glows[color], blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity })
  );
  s.scale.set(size, size, 1);
  return s;
}
