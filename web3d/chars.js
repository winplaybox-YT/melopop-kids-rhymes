// Studio-grade Pixar/Cocomelon-cute cast: Melo (toddler), Pip (glowing star), Bun (fluffy bunny).
import { THREE, V, clamp, lerp, mat, flat, mesh, ball, capsule, tube, group, glow, makeBlushTexture, makeDenimTexture, makeIrisTexture, contactShadow } from './util.js';

const PI = Math.PI;
let blushTex = null;
const getBlushTex = () => (blushTex || (blushTex = makeBlushTexture()));
const irisCache = {};
const getIris = (outer, mid, inner) => {
  const k = `${outer}_${mid}_${inner}`;
  return irisCache[k] || (irisCache[k] = makeIrisTexture(outer, mid, inner));
};

/** Pixar-style glossy eye with multi-tone radial iris texture, wet specular sheen & sweet lashes. */
function eye(r, lidMat, iris = '#2d76d8') {
  const g = group();
  const irisMap = iris === '#663fc2'
    ? getIris('#3b1f8c', '#7448db', '#c09bff')
    : iris === '#7c4324'
      ? getIris('#44200c', '#8f522a', '#d89b65')
      : getIris('#123a7e', '#2d82ee', '#7cd6ff');
  // Smooth glossy sclera
  g.add(ball(r, mat('#fffdf8', { roughness: 0.12, metalness: 0.02, emissive: '#3a3240', emissiveIntensity: 0.06, rim: 0.08 }), 0, 0, 0, 1, 1.08, 0.56));
  const look = group();
  // Textured radial iris + deep dark pupil + crisp wet glass dome
  const disc = new THREE.Mesh(
    new THREE.CircleGeometry(r * 0.68, 36),
    new THREE.MeshStandardMaterial({ map: irisMap, roughness: 0.08, metalness: 0.08, emissive: iris, emissiveIntensity: 0.16 })
  );
  disc.position.set(0, 0, r * 0.58);
  disc.scale.set(1, 1.06, 1);
  look.add(disc);
  // Dual bright catchlights (Pixar magic!)
  look.add(ball(r * 0.2, flat('#ffffff'), -r * 0.22, r * 0.26, r * 0.64));
  look.add(ball(r * 0.095, flat('#ffffff'), r * 0.21, -r * 0.2, r * 0.63));
  g.add(look);
  // Delicate upward smiling lash rim
  const upperLash = tube([V(-r * 0.8, r * 0.52, r * 0.26), V(0, r * 0.98, r * 0.42), V(r * 0.8, r * 0.52, r * 0.26)], r * 0.056, flat('#46281c'), 20);
  g.add(upperLash);
  const lid = group(mesh(new THREE.SphereGeometry(r * 1.07, 32, 16, 0, PI * 2, 0, PI / 2), lidMat, 0, 0, 0, false));
  lid.scale.set(1, 1.1, 0.78);
  g.add(lid);
  const closedLash = tube([V(-r * 0.85, 0.02, r * 0.32), V(0, -r * 0.14, r * 0.74), V(r * 0.85, 0.02, r * 0.32)], r * 0.065, flat('#46281c'), 18);
  closedLash.visible = false;
  g.add(closedLash);
  return {
    g,
    set(open, lx = 0, ly = 0) {
      lid.rotation.x = lerp(PI / 2, -0.5, clamp(open));
      lid.visible = open < 0.98;
      look.visible = open >= 0.2;
      upperLash.visible = open >= 0.25;
      closedLash.visible = open < 0.2;
      look.position.set(lx * r * 0.16, ly * r * 0.16, 0);
    },
  };
}

/** Cute expressive smile that opens smoothly into singing mouth with teeth & rosy tongue. */
function mouth(w) {
  const g = group();
  const smile = tube([V(-w, w * 0.24, 0), V(0, -w * 0.28, w * 0.12), V(w, w * 0.24, 0)], w * 0.1, flat('#8e2948'), 20);
  const open = group();
  const half = new THREE.Shape();
  half.moveTo(-w, 0);
  half.quadraticCurveTo(0, w * 0.2, w, 0);
  half.bezierCurveTo(w * 0.85, -w * 1.45, -w * 0.85, -w * 1.45, -w, 0);
  open.add(mesh(new THREE.ShapeGeometry(half, 28), flat('#7a1c3a'), 0, 0, 0, false));
  open.add(ball(w * 0.48, flat('#ff7792'), 0, -w * 0.72, 0.006, 1, 0.52, 0.12));
  open.add(mesh(new THREE.PlaneGeometry(w * 1.15, w * 0.17), flat('#fffdf8'), 0, -w * 0.04, 0.015, false));
  open.position.z = w * 0.08;
  g.add(smile, open);
  return {
    g,
    set(a) {
      open.visible = a > 0.08;
      smile.visible = !open.visible;
      open.scale.set(1 - a * 0.1, 0.32 + a * 0.82, 1);
    },
  };
}

function onSphere(o, r, x, y, lift = 0) {
  const z = Math.sqrt(Math.max(0, r * r - x * x - y * y));
  const n = V(x, y, z).normalize();
  o.position.copy(n).multiplyScalar(r + lift);
  o.lookAt(o.position.clone().add(n));
  return o;
}

export function makeKid() {
  const skin = mat('#ffcfb0', { roughness: 0.58, rim: 0.24, rimColor: '#ffe7d4', emissive: '#6e2e14', emissiveIntensity: 0.12 });
  const skinInner = mat('#f5b393', { roughness: 0.65, rim: 0.1 });
  const hair = mat('#5c301c', { roughness: 0.48, rim: 0.36, rimColor: '#ffb885' });
  const shirt = mat('#ffd23f', { roughness: 0.62, rim: 0.25, rimColor: '#fff6b0' });
  const denim = mat('#2f80e4', { map: makeDenimTexture(), roughness: 0.72, rim: 0.22, rimColor: '#90ccff' });
  const shoe = mat('#ff4d6d', { roughness: 0.36, rim: 0.3 });
  const white = mat('#fffaf4', { roughness: 0.45 });
  const button = mat('#ffe36e', { metalness: 0.35, roughness: 0.3, emissive: '#785600', emissiveIntensity: 0.25 });

  const root = group();
  root.add(contactShadow(1.25, 0.9, 0.3));
  const hips = group();
  root.add(hips);

  // Chunky cute toddler legs & sneakers
  const legs = [-1, 1].map(s => {
    const leg = group(capsule(0.24, 0.44, denim, 0, -0.4, 0));
    // Rolled denim cuff
    const cuff = mesh(new THREE.TorusGeometry(0.23, 0.055, 10, 24), mat('#6eb0ff', { roughness: 0.75 }), 0, -0.68, 0);
    cuff.rotation.x = PI / 2;
    leg.add(cuff);
    // Sneaker body + white sole + toe cap + lace bar
    leg.add(
      ball(0.3, shoe, 0, -0.84, 0.13, 1.0, 0.66, 1.38),
      ball(0.26, white, 0, -0.97, 0.14, 1.12, 0.28, 1.48),
      ball(0.19, white, 0, -0.88, 0.42, 1.05, 0.42, 0.55),
      capsule(0.04, 0.22, white, 0, -0.71, 0.24)
    );
    leg.children[leg.children.length - 1].rotation.z = PI / 2;
    leg.position.set(s * 0.33, 1.1, 0);
    root.add(leg);
    return leg;
  });

  // Cozy toddler torso & fitted dungarees (no awkward floating flat box!)
  const torso = group();
  torso.position.y = 1.04;
  hips.add(torso);
  torso.add(ball(0.73, shirt, 0, 0.62, 0, 1.0, 1.1, 0.88));
  // Soft rounded yellow collar
  const collar = mesh(new THREE.TorusGeometry(0.36, 0.07, 10, 28), mat('#ffbf24'), 0, 1.32, 0.05);
  collar.rotation.x = PI / 2;
  torso.add(collar);
  // Lower overalls pelvis
  torso.add(ball(0.75, denim, 0, 0.32, 0, 1.02, 0.72, 0.9));
  // Smooth front overalls bib sitting cleanly IN FRONT of the yellow shirt (no clipping!)
  const bibGeo = new THREE.BoxGeometry(0.74, 0.56, 0.28);
  torso.add(mesh(bibGeo, denim, 0, 0.74, 0.52));
  // Soft rounded top lip on bib + front pocket
  torso.add(capsule(0.14, 0.5, denim, 0, 1.0, 0.52));
  torso.children[torso.children.length - 1].rotation.z = PI / 2;
  torso.add(ball(0.24, mat('#2163b8', { roughness: 0.74, rim: 0.1 }), 0, 0.67, 0.64, 1.15, 0.62, 0.18));
  // Straps & brass buttons cleanly outside
  for (const s of [-1, 1]) {
    torso.add(tube([V(s * 0.29, 0.98, 0.6), V(s * 0.37, 1.24, 0.44), V(s * 0.4, 1.35, 0.02)], 0.072, denim, 18));
    torso.add(ball(0.075, button, s * 0.29, 0.97, 0.66));
  }
  const badge = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 0.068 : 0.145, a = PI / 2 + i * PI / 5;
    badge[i ? 'lineTo' : 'moveTo'](r * Math.cos(a), r * Math.sin(a));
  }
  torso.add(mesh(new THREE.ExtrudeGeometry(badge, { depth: 0.04, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2 }), button, 0, 0.71, 0.69));

  // Smooth connected arms & rounded mittens/hands
  const arms = [-1, 1].map(s => {
    const shoulder = group(
      ball(0.22, shirt, 0, 0, 0),
      capsule(0.19, 0.28, shirt, 0, -0.22, 0)
    );
    const elbow = group(
      ball(0.16, skin, 0, 0, 0),
      capsule(0.15, 0.32, skin, 0, -0.22, 0)
    );
    const hand = group(
      ball(0.205, skin, 0, 0, 0, 1.0, 1.04, 0.78),
      capsule(0.068, 0.11, skin, -s * 0.17, 0.03, 0.03)
    );
    hand.position.y = -0.52;
    elbow.position.y = -0.44;
    elbow.add(hand);
    shoulder.add(elbow);
    shoulder.position.set(s * 0.66, 1.04, 0);
    torso.add(shoulder);
    return { s, shoulder, elbow };
  });

  // Cute soft neck connecting head & shirt smoothly
  torso.add(capsule(0.24, 0.26, skin, 0, 1.38, 0));

  // Head with FULL cute stylized hair & bangs (NO bald forehead, NO hook worm!)
  const head = group();
  head.position.y = 1.34;
  torso.add(head);
  const skull = group();
  skull.position.y = 0.98;
  head.add(skull);
  const R = 1.1;
  skull.add(ball(R, skin, 0, 0, 0, 1.03, 0.99, 1.0, 48));
  // Cute ears with inner pink depth
  for (const s of [-1, 1]) {
    skull.add(ball(0.23, skin, s * 1.08, -0.06, -0.04, 0.56, 0.96, 0.74));
    skull.add(ball(0.12, skinInner, s * 1.13, -0.07, 0.02, 0.35, 0.62, 0.5));
  }
  // Smooth rounded Pixar toddler hair cap (clean silhouette, flat crown, cute side-swept bangs!)
  const cap = mesh(new THREE.SphereGeometry(R * 1.055, 48, 28, 0, PI * 2, 0, PI * 0.50), hair);
  cap.rotation.x = -0.3;
  cap.position.y = 0.03;
  skull.add(cap);
  // Soft rounded side hair framing the ears cleanly
  for (const s of [-1, 1]) {
    skull.add(ball(0.28, hair, s * 0.88, 0.28, 0.35, 0.68, 0.96, 0.8));
    skull.add(ball(0.26, hair, s * 0.92, 0.12, -0.02, 0.56, 0.88, 0.88));
  }
  // Gentle side-parted fringe swooping smoothly across forehead (NO stacked swirls!)
  const bangs = [
    [-0.56, 0.56, 0.72, 0.26, 1.35, 0.55, 0.65, 0.32],
    [-0.22, 0.66, 0.8, 0.28, 1.45, 0.58, 0.66, 0.18],
    [0.14, 0.68, 0.82, 0.3, 1.5, 0.6, 0.66, -0.1],
    [0.48, 0.58, 0.74, 0.27, 1.38, 0.56, 0.65, -0.26],
  ];
  for (const [x, y, z, rad, sx, sy, sz, rz] of bangs) {
    const p = ball(rad, hair, x, y, z, sx, sy, sz, 24);
    p.rotation.z = rz;
    skull.add(p);
  }
  // Smooth fuller back dome so silhouette stays cute from every camera angle
  skull.add(ball(0.76, hair, 0, 0.42, -0.45, 1.18, 0.88, 0.88, 28));

  // Expressive eyes, soft arched brows, tiny button nose, radial blush cheeks, cute smile
  const eyes = [-1, 1].map(s => {
    const e = eye(0.255, skin, '#2e7ee6');
    onSphere(e.g, R, s * 0.38, -0.02, -0.06);
    e.g.rotation.set(0, s * 0.14, 0);
    skull.add(e.g);
    return e;
  });
  const brows = [-1, 1].map(s => {
    const b = onSphere(group(tube([V(-0.15, 0, -0.02), V(0, 0.055, 0.02), V(0.15, 0, -0.02)], 0.036, hair, 14)), R, s * 0.38, 0.36, 0.035);
    skull.add(b);
    return b;
  });
  skull.add(onSphere(ball(0.095, skin, 0, 0, 0, 1.15, 0.85, 0.78), R, 0, -0.26, 0.025));
  const blushMat = new THREE.MeshBasicMaterial({ map: getBlushTex(), transparent: true, opacity: 0.9, depthWrite: false });
  for (const s of [-1, 1]) {
    skull.add(onSphere(mesh(new THREE.PlaneGeometry(0.46, 0.34), blushMat, 0, 0, 0, false), R, s * 0.61, -0.32, 0.022));
  }
  const m = mouth(0.25);
  onSphere(m.g, R, 0, -0.46, 0.032);
  skull.add(m.g);
  const browY = brows.map(b => b.position.y);

  return {
    root,
    height: 4.5,
    apply(p) {
      hips.position.y = p.bounce || 0;
      hips.rotation.z = p.sway || 0;
      legs.forEach((l, i) => { l.position.y = 1.1 + Math.max(0, (p.bounce || 0) - 0.12) + (p.step ? p.step[i] : 0); });
      head.rotation.set(p.nod || 0, p.turn || 0, p.tilt || 0);
      arms.forEach(a => {
        const [raise, forward, bend] = (a.s < 0 ? p.left : p.right) || [0.35, 0, 0.2];
        a.shoulder.rotation.set(-forward, 0, a.s * raise);
        a.elbow.rotation.set(0, 0, a.s * bend);
      });
      if (p.chin) {
        const { shoulder, elbow } = arms[1];
        shoulder.rotation.set(-0.95, 0, 0.1);
        const aim = new THREE.Quaternion().setFromUnitVectors(V(0, -1, 0), V(-0.55, 0.56, 0.62).normalize());
        elbow.quaternion.copy(shoulder.quaternion).invert().multiply(aim);
      }
      const [lx, ly] = p.look || [0, 0];
      eyes.forEach(e => e.set(1 - (p.blink || 0), lx, ly));
      brows.forEach((b, i) => { b.position.y = browY[i] + (p.brow || 0); });
      m.set(p.mouth || 0);
    },
  };
}

function starShape(outer, inner) {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? inner : outer, a = PI / 2 + i * PI / 5;
    s[i ? 'lineTo' : 'moveTo'](r * Math.cos(a), r * Math.sin(a));
  }
  return s;
}
export const starGeometry = (outer, depth = outer * 0.26, bevel = outer * 0.2) => {
  const g = new THREE.ExtrudeGeometry(starShape(outer, outer * 0.58), { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 8 });
  g.translate(0, 0, -depth / 2);
  return g;
};

export function makePip() {
  const body = mat('#ffda3b', { roughness: 0.34, emissive: '#e08900', emissiveIntensity: 0.5, rimColor: '#fff8c8', rim: 0.55 });
  const root = group(), g = group();
  root.add(g);
  const aura = glow('#ffe47a', 4.4, 0.52);
  aura.position.z = -0.55;
  g.add(aura, mesh(starGeometry(0.95), body, 0, 0, 0, false));
  const front = 0.31;
  const eyes = [-1, 1].map(s => {
    const e = eye(0.155, body, '#663fc2');
    e.g.position.set(s * 0.23, 0.08, front);
    g.add(e.g);
    return e;
  });
  const m = mouth(0.15);
  m.g.position.set(0, -0.18, front + 0.07);
  g.add(m.g);
  const blushMat = new THREE.MeshBasicMaterial({ map: getBlushTex(), transparent: true, opacity: 0.82, depthWrite: false });
  for (const s of [-1, 1]) g.add(mesh(new THREE.PlaneGeometry(0.28, 0.2), blushMat, s * 0.42, -0.13, front + 0.08, false));
  return {
    root,
    apply(p) {
      g.position.y = p.bounce || 0;
      g.rotation.set(0, p.turn || 0, p.tilt || 0);
      eyes.forEach(e => e.set(1 - (p.blink || 0)));
      m.set(p.mouth || 0);
    },
  };
}

export function makeBunny() {
  const fur = mat('#fff6fb', { roughness: 0.82, rim: 0.38, rimColor: '#ffdff0' });
  const pink = mat('#ffa4c6', { roughness: 0.72, rim: 0.2 });
  const scarf = mat('#7a5eff', { roughness: 0.75, rim: 0.25 });
  const root = group();
  root.add(contactShadow(0.95, 0.75, 0.26));
  const g = group();
  root.add(g);
  g.add(ball(0.56, fur, 0, 0.62, 0, 1.0, 1.04, 0.92), ball(0.35, pink, 0, 0.58, 0.33, 0.9, 1.0, 0.58));
  for (const s of [-1, 1]) {
    g.add(ball(0.24, fur, s * 0.32, 0.12, 0.2, 1.0, 0.58, 1.48));
    g.add(ball(0.17, fur, s * 0.52, 0.74, 0.16, 0.82, 1.32, 0.8));
  }
  // Fluffy tail
  g.add(ball(0.22, fur, 0, 0.44, -0.56));
  // Knitted scarf + cute hanging tail end
  const neck = mesh(new THREE.TorusGeometry(0.35, 0.105, 14, 34), scarf, 0, 1.08, 0);
  neck.rotation.x = PI / 2;
  g.add(neck, capsule(0.085, 0.26, scarf, 0.22, 0.84, 0.34));
  g.children[g.children.length - 1].rotation.set(0.25, 0, -0.25);

  const head = group();
  head.position.y = 1.6;
  g.add(head);
  head.add(ball(0.62, fur, 0, 0, 0, 1.08, 0.96, 1.0));
  const ears = [-1, 1].map(s => {
    const ear = group(
      ball(0.2, fur, 0, 0.54, 0, 0.92, 2.9, 0.62),
      ball(0.12, pink, 0, 0.54, 0.09, 0.82, 3.4, 0.42)
    );
    ear.position.set(s * 0.29, 0.4, -0.04);
    head.add(ear);
    return { s, ear };
  });
  const eyes = [-1, 1].map(s => {
    const e = eye(0.15, fur, '#7c4324');
    e.g.position.set(s * 0.24, 0.07, 0.54);
    head.add(e.g);
    return e;
  });
  const blushMat = new THREE.MeshBasicMaterial({ map: getBlushTex(), transparent: true, opacity: 0.72, depthWrite: false });
  for (const s of [-1, 1]) head.add(mesh(new THREE.PlaneGeometry(0.25, 0.18), blushMat, s * 0.38, -0.1, 0.52, false));
  head.add(ball(0.08, pink, 0, -0.12, 0.63, 1.28, 0.88, 0.78));
  const m = mouth(0.12);
  m.g.position.set(0, -0.25, 0.59);
  head.add(m.g);
  return {
    root,
    apply(p) {
      g.position.y = p.bounce || 0;
      head.rotation.z = p.tilt || 0;
      ears.forEach(({ s, ear }) => { ear.rotation.z = -s * (0.18 + (p.flop || 0)); });
      eyes.forEach(e => e.set(1 - (p.blink || 0)));
      m.set(p.mouth || 0);
    },
  };
}
