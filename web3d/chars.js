// Original MeloPop cast: Melo (toddler), Pip (baby star) and Bun (bunny).
import { THREE, V, clamp, lerp, mat, flat, mesh, ball, capsule, tube, group, glow } from './util.js';

const PI = Math.PI;

/** Big glossy eye facing +z, with a skin-coloured lid that closes over it. */
function eye(r, lidMat, iris = '#3a7bd5') {
  const g = group();
  g.add(ball(r, mat('#ffffff', { roughness: 0.25, emissive: '#555555' }), 0, 0, 0, 1, 1.12, 0.55));
  const look = group();
  look.add(ball(r * 0.68, mat(iris, { roughness: 0.15, emissive: iris, emissiveIntensity: 0.15 }), 0, 0, r * 0.36, 1, 1.1, 0.45));
  look.add(ball(r * 0.42, flat('#160c22'), 0, 0, r * 0.57, 1, 1.1, 0.4));
  look.add(ball(r * 0.19, flat('#ffffff'), -r * 0.22, r * 0.27, r * 0.74));
  look.add(ball(r * 0.09, flat('#ffffff'), r * 0.22, -r * 0.2, r * 0.74));
  g.add(look);
  const lid = group(mesh(new THREE.SphereGeometry(r * 1.08, 32, 16, 0, PI * 2, 0, PI / 2), lidMat, 0, 0, 0, false));
  lid.scale.set(1, 1.14, 0.82);
  g.add(lid);
  const lash = tube([V(-r, 0.01, r * 0.35), V(0, r * 0.1, r * 0.92), V(r, 0.01, r * 0.35)], r * 0.08, flat('#4a2618'));
  lash.visible = false;
  g.add(lash);
  return {
    g,
    set(open, lx = 0, ly = 0) {
      lid.rotation.x = lerp(PI / 2, -0.55, clamp(open));
      lid.visible = open < 0.98;
      look.visible = open >= 0.2;
      lash.visible = open < 0.2;
      look.position.set(lx * r * 0.22, ly * r * 0.22, 0);
    },
  };
}

/** Smile that opens into a rounded mouth with a tongue. */
function mouth(w) {
  const g = group();
  const smile = tube([V(-w, w * 0.25, 0), V(0, -w * 0.25, w * 0.12), V(w, w * 0.25, 0)], w * 0.11, flat('#8a2744'));
  const open = group();
  const half = new THREE.Shape();
  half.moveTo(-w, 0);
  half.quadraticCurveTo(0, w * 0.22, w, 0);
  half.bezierCurveTo(w * 0.85, -w * 1.5, -w * 0.85, -w * 1.5, -w, 0);
  open.add(mesh(new THREE.ShapeGeometry(half, 24), flat('#7a1f3d'), 0, 0, 0, false));
  open.add(ball(w * 0.45, flat('#ff6f86'), 0, -w * 0.78, 0.005, 1, 0.5, 0.12));
  open.add(mesh(new THREE.PlaneGeometry(w * 1.1, w * 0.18), flat('#ffffff'), 0, -w * 0.04, 0.015, false));
  open.position.z = w * 0.1;
  g.add(smile, open);
  return {
    g,
    set(a) {
      open.visible = a > 0.08;
      smile.visible = !open.visible;
      open.scale.set(1 - a * 0.12, 0.3 + a * 0.85, 1);
    },
  };
}

/** Put an object on a sphere of radius r, turned so that +z points outwards. */
function onSphere(o, r, x, y, lift = 0) {
  const z = Math.sqrt(Math.max(0, r * r - x * x - y * y));
  const n = V(x, y, z).normalize();
  o.position.copy(n).multiplyScalar(r + lift);
  o.lookAt(o.position.clone().add(n));
  return o;
}

export function makeKid() {
  const skin = mat('#ffc9a3', { roughness: 0.55, rim: 0.25, emissive: '#5a1e0c', emissiveIntensity: 0.18 });
  const hair = mat('#7a3f22', { roughness: 0.45, rim: 0.35 });
  const shirt = mat('#ffd23f'), denim = mat('#2f8fe8'), shoe = mat('#ff4f6d', { roughness: 0.35 }), white = mat('#ffffff');
  const root = group(), hips = group();
  root.add(hips);

  const legs = [-1, 1].map(s => {
    const leg = group(capsule(0.23, 0.45, denim, 0, -0.42, 0));
    leg.add(ball(0.31, shoe, 0, -0.86, 0.12, 1, 0.68, 1.35), ball(0.25, white, 0, -0.98, 0.13, 1.14, 0.3, 1.5));
    leg.position.set(s * 0.34, 1.1, 0);
    root.add(leg);
    return leg;
  });

  const torso = group();
  torso.position.y = 1.05;
  hips.add(torso);
  torso.add(ball(0.72, shirt, 0, 0.62, 0, 1, 1.12, 0.86));
  torso.add(ball(0.74, denim, 0, 0.3, 0, 1.02, 0.72, 0.9));
  torso.add(mesh(new THREE.BoxGeometry(0.66, 0.5, 0.12), denim, 0, 0.72, 0.57));
  for (const s of [-1, 1]) {
    torso.add(tube([V(s * 0.28, 0.9, 0.62), V(s * 0.38, 1.22, 0.46), V(s * 0.4, 1.38, 0.05)], 0.075, denim));
    torso.add(ball(0.075, mat('#fff3a0', { emissive: '#8a6a00' }), s * 0.26, 0.92, 0.64));
  }
  const badge = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 0.075 : 0.17, a = PI / 2 + i * PI / 5;
    badge[i ? 'lineTo' : 'moveTo'](r * Math.cos(a), r * Math.sin(a));
  }
  torso.add(mesh(new THREE.ExtrudeGeometry(badge, { depth: 0.04, bevelEnabled: false }), mat('#ffe14d', { emissive: '#a66a00' }), 0, 0.68, 0.62));

  const arms = [-1, 1].map(s => {
    const shoulder = group(capsule(0.19, 0.28, shirt, 0, -0.24, 0));
    const elbow = group(capsule(0.15, 0.34, skin, 0, -0.24, 0));
    const hand = group(ball(0.21, skin, 0, 0, 0, 1, 1.05, 0.75), capsule(0.065, 0.1, skin, -s * 0.18, 0.04, 0.02));
    hand.position.y = -0.58;
    elbow.position.y = -0.48;
    elbow.add(hand);
    shoulder.add(elbow);
    shoulder.position.set(s * 0.66, 1.05, 0);
    torso.add(shoulder);
    return { s, shoulder, elbow };
  });

  const head = group();
  head.position.y = 1.38;
  torso.add(head);
  const skull = group();
  skull.position.y = 0.98;
  head.add(skull);
  const R = 1.12;
  skull.add(ball(R, skin, 0, 0, 0, 1, 1, 1, 48));
  for (const s of [-1, 1]) skull.add(ball(0.24, skin, s * 1.1, -0.1, -0.05, 0.6, 1, 0.8));
  const cap = mesh(new THREE.SphereGeometry(R * 1.035, 48, 24, 0, PI * 2, 0, PI * 0.43), hair);
  cap.rotation.x = -0.5;
  skull.add(cap);
  skull.add(tube([V(0.05, 1.0, 0.35), V(-0.05, 1.45, 0.5), V(0.28, 1.55, 0.55), V(0.38, 1.34, 0.62)], 0.11, hair));
  skull.add(ball(0.11, hair, 0.38, 1.34, 0.62));
  for (const [x, y, sx] of [[-0.45, 0.78, 1.3], [-0.05, 0.85, 1.1], [0.35, 0.82, 1.2]]) {
    const lock = onSphere(ball(0.22, hair, 0, 0, 0, sx, 0.62, 0.35), R, x, y, 0.01);
    lock.rotateZ(-0.3);
    skull.add(lock);
  }
  const eyes = [-1, 1].map(s => {
    const e = eye(0.27, skin);
    onSphere(e.g, R, s * 0.39, 0.02, -0.07);
    e.g.rotation.set(0, s * 0.18, 0);
    skull.add(e.g);
    return e;
  });
  const brows = [-1, 1].map(s => {
    const b = onSphere(group(tube([V(-0.17, 0, -0.03), V(0, 0.06, 0.02), V(0.17, 0, -0.03)], 0.038, hair)), R, s * 0.4, 0.43, 0.03);
    skull.add(b);
    return b;
  });
  skull.add(onSphere(ball(0.11, skin, 0, 0, 0, 1.1, 0.85, 0.8), R, 0, -0.25, 0.01));
  const blush = new THREE.MeshBasicMaterial({ color: '#ff6b81', transparent: true, opacity: 0.38, depthWrite: false });
  for (const s of [-1, 1]) skull.add(onSphere(mesh(new THREE.CircleGeometry(0.18, 32), blush, 0, 0, 0, false), R, s * 0.66, -0.33, 0.012));
  const m = mouth(0.27);
  onSphere(m.g, R, 0, -0.47, 0.03);
  skull.add(m.g);
  const browY = brows.map(b => b.position.y);

  return {
    root,
    height: 4.6,
    /** pose: {bounce, sway, tilt, nod, left:[raise, forward, bend], right, blink, mouth, brow, look:[x,y]} */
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
        // upper arm reaches forward, forearm aims the hand at the chin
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
export const starGeometry = (outer, depth = outer * 0.25, bevel = outer * 0.16) => {
  const g = new THREE.ExtrudeGeometry(starShape(outer, outer * 0.55), { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 6 });
  g.translate(0, 0, -depth / 2);
  return g;
};

export function makePip() {
  const body = mat('#ffd21f', { roughness: 0.35, emissive: '#c77800', emissiveIntensity: 0.45, rimColor: '#fff7c0', rim: 0.6 });
  const root = group(), g = group();
  root.add(g);
  const aura = glow('#ffd966', 4.2, 0.55);
  aura.position.z = -0.6;
  g.add(aura, mesh(starGeometry(1), body));
  const front = 0.3;
  const eyes = [-1, 1].map(s => {
    const e = eye(0.17, body, '#5b3aa8');
    e.g.position.set(s * 0.25, 0.08, front);
    g.add(e.g);
    return e;
  });
  const m = mouth(0.16);
  m.g.position.set(0, -0.2, front + 0.08);
  g.add(m.g);
  const blush = new THREE.MeshBasicMaterial({ color: '#ff5d73', transparent: true, opacity: 0.45 });
  for (const s of [-1, 1]) g.add(mesh(new THREE.CircleGeometry(0.1, 24), blush, s * 0.46, -0.14, front + 0.12, false));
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
  const fur = mat('#fff4fa', { roughness: 0.75, rim: 0.4 }), pink = mat('#ff9fc0'), scarf = mat('#7c5cff');
  const root = group(), g = group();
  root.add(g);
  g.add(ball(0.55, fur, 0, 0.62, 0, 1, 1.05, 0.9), ball(0.33, pink, 0, 0.58, 0.34, 0.9, 1, 0.6));
  for (const s of [-1, 1]) {
    g.add(ball(0.24, fur, s * 0.33, 0.12, 0.22, 1, 0.6, 1.5));
    g.add(ball(0.17, fur, s * 0.52, 0.72, 0.18, 0.8, 1.3, 0.8));
  }
  g.add(ball(0.2, fur, 0, 0.45, -0.55));
  const neck = mesh(new THREE.TorusGeometry(0.34, 0.1, 12, 32), scarf, 0, 1.07, 0);
  neck.rotation.x = PI / 2;
  g.add(neck);
  const head = group();
  head.position.y = 1.6;
  g.add(head);
  head.add(ball(0.62, fur, 0, 0, 0, 1.08, 0.96, 1));
  const ears = [-1, 1].map(s => {
    const ear = group(ball(0.2, fur, 0, 0.55, 0, 0.9, 3, 0.6), ball(0.12, pink, 0, 0.55, 0.09, 0.8, 3.6, 0.4));
    ear.position.set(s * 0.28, 0.42, -0.05);
    head.add(ear);
    return { s, ear };
  });
  const eyes = [-1, 1].map(s => {
    const e = eye(0.15, fur, '#8a4b2a');
    e.g.position.set(s * 0.25, 0.07, 0.56);
    head.add(e.g);
    return e;
  });
  head.add(ball(0.08, pink, 0, -0.13, 0.64, 1.3, 0.9, 0.8));
  const m = mouth(0.12);
  m.g.position.set(0, -0.27, 0.6);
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
