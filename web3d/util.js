// Helpers adapted from the TECH UNLOCKED (Telegram @techunlockedai) three.js video skill.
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

/** Standard material with a soft coloured rim light, the "toy" look. */
export function mat(color, o = {}) {
  const { rim = 0.3, rimColor = '#ffd6f0', ...p } = o;
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0, ...p });
  m.onBeforeCompile = s => {
    s.uniforms.uRim = { value: rim };
    s.uniforms.uRimC = { value: new THREE.Color(rimColor) };
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uRim;uniform vec3 uRimC;')
      .replace('#include <opaque_fragment>', 'float rf=pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.),3.);outgoingLight+=uRimC*rf*uRim;\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => 'rim';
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
export function ball(r, m, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, seg = 32) {
  const o = mesh(new THREE.SphereGeometry(r, seg, Math.round(seg * 0.7)), m, x, y, z);
  o.scale.set(sx, sy, sz);
  return o;
}
export const capsule = (r, len, m, x = 0, y = 0, z = 0) => mesh(new THREE.CapsuleGeometry(r, len, 8, 20), m, x, y, z);
export const tube = (pts, r, m) => mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, r, 10), m);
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
export function texture(c) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
const glows = {};
export function glow(color, size, opacity = 0.8) {
  if (!glows[color]) {
    const [c, x] = canvas(128, 128);
    const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, color + 'ff');
    g.addColorStop(0.3, color + '66');
    g.addColorStop(1, color + '00');
    x.fillStyle = g;
    x.fillRect(0, 0, 128, 128);
    glows[color] = texture(c);
  }
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glows[color], blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity }));
  s.scale.set(size, size, 1);
  return s;
}
