// Animated 3D props for classic rhymes + smart category-based props covering ALL 1,826 videos!
import { THREE, V, clamp, ease, mat, flat, mesh, ball, capsule, tube, group, canvas, texture, glow, contactShadow } from './util.js';
import { starGeometry } from './chars.js';

const PI = Math.PI;

function face(s, z, ink = '#2a1830') {
  const g = group();
  for (const side of [-1, 1]) {
    g.add(ball(0.13 * s, flat('#fffdf8'), side * 0.24 * s, 0.1 * s, z, 1, 1.12, 0.5));
    g.add(ball(0.085 * s, flat(ink), side * 0.24 * s, 0.09 * s, z + 0.06 * s, 1, 1.12, 0.5));
    g.add(ball(0.03 * s, flat('#ffffff'), side * 0.21 * s, 0.13 * s, z + 0.11 * s));
    g.add(ball(0.085 * s, flat('#ff92aa'), side * 0.42 * s, -0.12 * s, z - 0.02 * s, 1.2, 0.7, 0.3));
  }
  g.add(tube([V(-0.14 * s, -0.16 * s, z + 0.05 * s), V(0, -0.25 * s, z + 0.08 * s), V(0.14 * s, -0.16 * s, z + 0.05 * s)], 0.028 * s, flat('#7a2440')));
  return g;
}

function paintedBlock(label, bg = '#ff6f61', fg = '#ffffff') {
  const [c, g] = canvas(256, 256);
  g.fillStyle = bg;
  g.fillRect(0, 0, 256, 256);
  g.strokeStyle = '#ffffff';
  g.lineWidth = 18;
  g.beginPath();
  g.roundRect(14, 14, 228, 228, 34);
  g.stroke();
  g.font = '800 148px Baloo, Script, system-ui, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = fg;
  g.fillText(label, 128, 138);
  return texture(c);
}

// --- CLASSIC PROPS ---
function sheep(wool, skin) {
  const root = group(), body = group();
  root.add(contactShadow(1.05, 0.85, 0.26), body);
  const w = mat(wool, { roughness: 0.92, rim: 0.38 }), k = mat(skin, { roughness: 0.62 });
  body.add(ball(0.78, w, 0, 1.0, -0.1, 1.15, 0.95, 1));
  for (let i = 0; i < 20; i++) {
    const a = i * 2.4, y = 1 - (i + 0.5) / 10, r = Math.sqrt(Math.max(0, 1 - y * y));
    body.add(ball(0.3, w, Math.cos(a) * r * 0.8, 1.0 + y * 0.64, -0.1 + Math.sin(a) * r * 0.68, 1, 1, 1, 18));
  }
  for (const x of [-0.44, 0.44]) for (const z of [-0.42, 0.28]) body.add(capsule(0.13, 0.35, k, x, 0.3, z));
  const head = group(ball(0.48, k, 0, 0, 0, 1, 1.05, 0.9));
  head.position.set(0, 1.55, 0.72);
  head.add(face(1, 0.43));
  for (const s of [-1, 1]) {
    const ear = ball(0.2, k, s * 0.55, 0.06, -0.05, 1.5, 0.6, 0.6);
    ear.rotation.z = -s * 0.45;
    head.add(ear);
  }
  for (const [x, y] of [[-0.22, 0.42], [0.05, 0.5], [0.27, 0.4]]) head.add(ball(0.2, w, x, y, 0.08));
  body.add(head);
  return { root, body, head };
}

function lamb() {
  const { root, body, head } = sheep('#ffffff', '#ffd8c2');
  const bow = mat('#ff4f8b');
  body.add(ball(0.13, bow, -0.16, 1.12, 0.92, 1.4, 1, 0.7), ball(0.13, bow, 0.16, 1.12, 0.92, 1.4, 1, 0.7), ball(0.09, bow, 0, 1.12, 0.98));
  return {
    root, focus: [2.8, 1.6, 0],
    tick({ t, hop, sway }) {
      root.position.set(2.9 + Math.sin(t * 0.8) * 0.25, 0, 0.45);
      root.rotation.y = -0.35;
      body.position.y = hop * 0.48;
      head.rotation.z = sway * 0.18;
    },
  };
}

function blackSheep() {
  const { root: animal, body, head } = sheep('#3f3858', '#8d7a8f');
  const root = group(animal);
  const bags = ['#ff5d8f', '#ffd23f', '#35c6ff'].map((c, i) => {
    const bag = group(ball(0.46, mat(c, { roughness: 0.82 }), 0, 0.44, 0, 1, 1.05, 0.9), capsule(0.14, 0.12, mat(c), 0, 0.98, 0), mesh(new THREE.TorusGeometry(0.16, 0.05, 8, 24), mat('#8a5a2b'), 0, 0.9, 0));
    bag.children[2].rotation.x = PI / 2;
    bag.position.set([1.9, 2.9, 3.9][i], 0, 1.4);
    bag.scale.setScalar(0.85);
    root.add(bag);
    return bag;
  });
  return {
    root, focus: [2.9, 1.3, 0],
    tick({ hop, sway, t, beat }) {
      animal.position.set(3.0, 0, -0.1);
      animal.rotation.y = -0.3;
      body.position.y = hop * 0.24;
      head.rotation.z = sway * 0.2;
      bags.forEach((b, i) => { b.position.y = Math.floor(t / beat) % 3 === i ? hop * 0.45 : 0; });
    },
  };
}

function boat() {
  const root = group(), hull = group();
  const water = mesh(new THREE.CircleGeometry(6.4, 72), mat('#2ca6f0', { roughness: 0.14, metalness: 0.12 }), 0, 0.06, 0.3, false);
  water.rotation.x = -PI / 2;
  water.receiveShadow = true;
  root.add(water, hull);
  const red = mat('#ff5a4f', { roughness: 0.38, side: THREE.DoubleSide });
  const bowl = mesh(new THREE.SphereGeometry(1, 48, 24, 0, PI * 2, PI / 2, PI / 2), red, 0, 1.45, 0.2);
  bowl.scale.set(2.45, 1.3, 1.35);
  const rimRing = mesh(new THREE.TorusGeometry(1, 0.07, 12, 64), mat('#ffd23f'), 0, 1.45, 0.2);
  rimRing.rotation.x = PI / 2;
  rimRing.scale.set(2.45, 1.35, 1.5);
  hull.add(bowl, rimRing);
  const oars = [-1, 1].map(s => {
    const wood = mat('#c98a4b');
    const oar = group(capsule(0.07, 2.4, wood, 0, -0.6, 0), ball(0.33, wood, 0, -2.0, 0, 0.7, 1.4, 0.2));
    oar.position.set(s * 2.3, 1.7, 0.7);
    hull.add(oar);
    return { s, oar };
  });
  const waves = Array.from({ length: 14 }, (_, i) => {
    const w = tube([V(-0.45, 0, 0), V(0, 0.15, 0), V(0.45, 0, 0)], 0.045, flat('#daf6ff'));
    w.userData = [(i % 4) * 2.6 - 4 + (i % 3) * 0.4, -3.2 + Math.floor(i / 4) * 2.2];
    root.add(w);
    return w;
  });
  return {
    root, focus: [0, 2.4, 0], pond: { radius: 6.6, z: 0.3 },
    tick({ t, beat, kid, bun }) {
      const bob = Math.sin(t / beat * PI) * 0.09, roll = Math.sin(t / beat * PI * 0.5) * 0.055;
      hull.position.y = bob;
      hull.rotation.z = roll;
      kid.root.position.set(0, 0.45 + bob, 0.1);
      kid.root.rotation.z = roll;
      bun.root.visible = false;
      oars.forEach(({ s, oar }) => { oar.rotation.set(Math.sin(t / beat * PI) * 0.42, 0, s * 0.75); });
      waves.forEach((w, i) => {
        const [x, z] = w.userData;
        w.position.set(x + Math.sin(t * 1.4 + i) * 0.45, 0.09, z);
      });
    },
  };
}

function bridge() {
  const root = group();
  const river = mesh(new THREE.PlaneGeometry(24, 3.6), mat('#2ca6f0', { roughness: 0.14 }), 0, 0.05, -4, false);
  river.rotation.x = -PI / 2;
  river.receiveShadow = true;
  root.add(river);
  const stone = ['#ffb26b', '#ff9a76', '#ffc86b'].map(c => mat(c));
  const deck = [];
  for (let i = 0; i < 17; i++) {
    const x = (i - 8) * 0.75;
    const block = mesh(new THREE.BoxGeometry(0.72, 0.6, 1.6), stone[i % 3], x, 3.3, -4);
    block.add(mesh(new THREE.BoxGeometry(0.14, 0.75, 0.14), mat('#7c5cff'), 0, 0.65, 0.7));
    block.userData = { x, i };
    root.add(block);
    deck.push(block);
  }
  for (const s of [-1, 1]) {
    const tower = group(mesh(new THREE.BoxGeometry(1.5, 6, 1.8), mat('#e8785a'), 0, 3, 0), mesh(new THREE.ConeGeometry(1.25, 1.6, 4), mat('#5b6cff'), 0, 6.8, 0));
    tower.children[1].rotation.y = PI / 4;
    for (const y of [2.4, 4.4]) tower.add(ball(0.28, flat('#ffe27a'), 0, y, 0.92, 1, 1.35, 0.2));
    tower.position.set(s * 6.4, 0, -4);
    root.add(tower);
  }
  return {
    root, focus: [0, 3.2, -4],
    tick({ t, line, u }) {
      const fall = line >= 0 && line % 4 < 3 ? Math.sin(PI * clamp(u * 1.15)) : 0;
      deck.forEach(b => {
        const { x, i } = b.userData;
        const near = Math.max(0, 1 - Math.abs(x) / 3.4);
        b.position.y = 3.3 - fall * near * 1.9 + Math.sin(t * 3 + i) * 0.03;
        b.rotation.z = fall * near * (i % 2 ? 0.55 : -0.55);
      });
    },
  };
}

function humpty() {
  const root = group(), egg = group();
  const brick = ['#e8684f', '#d9553f', '#f07d5c'].map(c => mat(c, { roughness: 0.86 }));
  for (let row = 0; row < 5; row++) {
    for (let i = 0; i < 4 - (row % 2); i++) {
      root.add(mesh(new THREE.BoxGeometry(0.68, 0.36, 0.8), brick[(row + i) % 3], 2.35 + i * 0.72 + (row % 2) * 0.36, 0.2 + row * 0.39, -0.2));
    }
  }
  const shell = mat('#fff3df', { roughness: 0.35, rim: 0.35 });
  egg.add(ball(0.75, shell, 0, 0.95, 0, 1, 1.28, 1));
  const f = face(1.4, 0.74); f.position.y = 1.15; egg.add(f);
  const belt = mesh(new THREE.TorusGeometry(0.73, 0.09, 10, 48), mat('#2f8fe8'), 0, 0.68, 0);
  belt.rotation.x = PI / 2;
  egg.add(belt, ball(0.16, mat('#ff4f6d'), -0.17, 0.58, 0.74, 1.4, 1, 0.5), ball(0.16, mat('#ff4f6d'), 0.17, 0.58, 0.74, 1.4, 1, 0.5));
  for (const s of [-1, 1]) egg.add(tube([V(s * 0.3, 0.1, 0.3), V(s * 0.34, -0.2, 0.62), V(s * 0.36, -0.55, 0.7)], 0.09, mat('#2f8fe8')), ball(0.17, mat('#ff4f6d'), s * 0.36, -0.6, 0.78, 1, 0.7, 1.4));
  const crack = group(tube([V(-0.4, 1.78, 0.5), V(-0.18, 1.62, 0.66), V(-0.02, 1.8, 0.58), V(0.18, 1.6, 0.68), V(0.38, 1.74, 0.52)], 0.028, flat('#8a6a4a')));
  const plaster = mesh(new THREE.BoxGeometry(0.42, 0.14, 0.05), mat('#ffb08a'), 0.08, 1.68, 0.69); plaster.rotation.z = 0.5;
  egg.add(crack, plaster); root.add(egg);
  const top = V(3.4, 2.55, -0.2), ground = V(3.6, 0.65, 1.5);
  return {
    root, focus: [3.3, 2.2, 0],
    tick({ hop, sway, line, u }) {
      const step = line < 0 ? 0 : line % 4;
      const fall = step === 1 ? ease((u - 0.35) / 0.4) : step > 1 ? 1 : 0;
      egg.position.lerpVectors(top, ground, fall);
      egg.position.y += Math.sin(fall * PI) * 1.2 + (fall === 0 || fall === 1 ? hop * 0.16 : 0);
      egg.rotation.z = fall > 0 && fall < 1 ? -fall * PI * 2 : sway * 0.14;
      crack.visible = plaster.visible = fall === 1;
    },
  };
}

function farm() {
  const root = group();
  const barn = group(mesh(new THREE.BoxGeometry(4.6, 3, 2.4), mat('#e8484f'), 0, 1.5, 0));
  const roof = mesh(new THREE.CylinderGeometry(2.6, 2.6, 2.7, 3), mat('#7a4a9a'), 0, 3.75, 0);
  roof.rotation.x = -PI / 2; roof.scale.z = 0.62;
  barn.add(roof, mesh(new THREE.BoxGeometry(1.6, 2, 0.1), mat('#8a3038'), 0, 1, 1.22));
  barn.position.set(-6.5, 0, -6.2); barn.rotation.y = 0.35; root.add(barn);
  const cow = group(), body = group();
  cow.add(contactShadow(1.15, 0.9, 0.28), body);
  const hide = mat('#ffffff', { roughness: 0.72 }), spot = mat('#4a3a4a', { roughness: 0.72 }), nose = mat('#ffadc0');
  body.add(ball(0.9, hide, 0, 1.25, -0.4, 1.1, 0.95, 1.15));
  body.add(ball(0.42, spot, 0.62, 1.65, -0.2, 0.8, 1, 1), ball(0.36, spot, -0.7, 1.15, -0.2, 0.7, 1.1, 1));
  for (const x of [-0.55, 0.55]) for (const z of [-0.95, 0.15]) body.add(capsule(0.19, 0.45, hide, x, 0.45, z), ball(0.2, spot, x, 0.13, z, 1, 0.65, 1));
  const head = group(ball(0.62, hide, 0, 0, 0, 1.05, 1, 0.9));
  head.position.set(0, 2.05, 0.7);
  head.add(face(1.2, 0.54), ball(0.38, nose, 0, -0.38, 0.45, 1.25, 0.75, 0.8));
  for (const s of [-1, 1]) {
    const horn = mesh(new THREE.ConeGeometry(0.12, 0.4, 16), mat('#ffd58a'), s * 0.33, 0.68, 0); horn.rotation.z = -s * 0.35;
    const ear = ball(0.22, spot, s * 0.75, 0.2, -0.05, 1.45, 0.65, 0.5); ear.rotation.z = s * 0.3;
    head.add(horn, ear);
  }
  body.add(head, ball(0.18, mat('#ffcb1f', { metalness: 0.4 }), 0, 1.25, 0.75));
  root.add(cow);
  return {
    root, focus: [3.0, 1.7, 0],
    tick({ hop, sway, t, beat }) {
      cow.position.set(3.15, 0, -0.1); cow.rotation.y = -0.35;
      body.position.y = hop * 0.22; head.rotation.z = sway * 0.18;
      head.rotation.x = Math.max(0, Math.sin(t / beat * PI * 0.5)) * 0.14;
    },
  };
}

// --- NEW REUSABLE CATEGORY PROPS (so ALL 1,826 videos look unique & rich!) ---
function vehicle(bodyColor = '#ffd02f', stripe = '#ff7b29') {
  const root = group();
  const v = group();
  root.add(contactShadow(2.0, 1.0, 0.28), v);
  const bm = mat(bodyColor, { roughness: 0.32, metalness: 0.1, rim: 0.3 });
  const win = mat('#8fdfff', { roughness: 0.1, metalness: 0.25, emissive: '#3a78a8', emissiveIntensity: 0.2 });
  // Cute rounded bus roof cap + front windshield + headlights + bumper
  v.add(mesh(new THREE.BoxGeometry(3.54, 1.42, 1.65), bm, 0, 1.25, 0));
  v.add(capsule(0.76, 2.08, bm, 0, 1.9, 0));
  v.children[v.children.length - 1].rotation.z = PI / 2;
  v.add(mesh(new THREE.BoxGeometry(3.58, 0.18, 1.7), mat(stripe), 0, 0.92, 0));
  v.add(mesh(new THREE.BoxGeometry(3.72, 0.18, 1.74), mat('#3a3e4d', { roughness: 0.5 }), 0, 0.62, 0));
  // Side windows with rounded dark frame
  for (const x of [-1.08, -0.28, 0.52, 1.24]) {
    v.add(mesh(new THREE.BoxGeometry(0.62, 0.62, 1.68), mat('#2d3a4e', { roughness: 0.5 }), x, 1.48, 0));
    v.add(mesh(new THREE.BoxGeometry(0.54, 0.54, 1.71), win, x, 1.48, 0));
  }
  // Front windshield + headlights
  v.add(mesh(new THREE.BoxGeometry(0.08, 0.64, 1.32), win, 1.78, 1.5, 0));
  for (const s of [-0.52, 0.52]) v.add(ball(0.16, flat('#fff8b8'), 1.8, 0.95, s, 0.45, 1, 1));
  // Properly oriented rolling wheels (inner cylinder lies flat along Z axis, pivot spins on Z!)
  const wheels = [];
  for (const x of [-1.06, 1.06]) {
    for (const z of [-0.86, 0.86]) {
      const pivot = group();
      const tire = mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.24, 24), mat('#2b2c38', { roughness: 0.9 }), 0, 0, 0);
      tire.rotation.x = PI / 2;
      const hub = mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.26, 16), mat('#e8eef8', { metalness: 0.35 }), 0, 0, 0);
      hub.rotation.x = PI / 2;
      const spoke = mesh(new THREE.BoxGeometry(0.32, 0.08, 0.28), mat('#6c768e'), 0, 0, 0);
      pivot.add(tire, hub, spoke);
      pivot.position.set(x, 0.46, z);
      v.add(pivot);
      wheels.push(pivot);
    }
  }
  root.position.set(3.4, 0, 0.2);
  root.rotation.y = -0.45;
  return {
    root, focus: [3.2, 1.4, 0],
    tick({ t, hop }) {
      v.position.y = hop * 0.14;
      wheels.forEach(w => { w.rotation.z = -t * 5.2; });
    },
  };
}

function letterOrNumberBlock(label, color = '#ff5e84') {
  const root = group();
  root.add(contactShadow(1.1, 0.9, 0.24));
  const tex = paintedBlock(label, color, '#ffffff');
  const cube = mesh(new THREE.BoxGeometry(2.05, 2.05, 2.05), mat('#ffffff', { map: tex, roughness: 0.35, rim: 0.25 }), 0, 2.2, 0);
  const halo = glow(color, 4.4, 0.34);
  halo.position.set(0, 2.2, -0.8);
  root.add(cube, halo);
  root.position.set(3.2, 0, 0.25);
  return {
    root, focus: [3.0, 2.2, 0],
    tick({ t, hop }) {
      cube.position.y = 2.15 + Math.sin(t * 2.2) * 0.28 + hop * 0.18;
      cube.rotation.y = Math.sin(t * 1.1) * 0.38;
      cube.rotation.z = Math.sin(t * 1.6) * 0.08;
    },
  };
}

function rainbowProp() {
  const root = group();
  const colors = ['#ff4b5c', '#ff9234', '#ffd93d', '#4cd964', '#38b6ff', '#5e60ce', '#b983ff'];
  const arch = group();
  colors.forEach((c, i) => {
    const r = 3.2 - i * 0.24;
    const torus = mesh(new THREE.TorusGeometry(r, 0.13, 12, 48, PI), mat(c, { emissive: c, emissiveIntensity: 0.18, roughness: 0.4 }), 0, 0, 0, false);
    arch.add(torus);
  });
  arch.position.set(0, 0.2, -4.5);
  root.add(arch);
  return {
    root, focus: [0, 2.5, -2],
    tick({ t }) {
      arch.scale.setScalar(1 + Math.sin(t * 1.8) * 0.025);
    },
  };
}

function festivalProp(kind) {
  const root = group();
  if (kind === 'diwali') {
    for (const [x, z] of [[2.2, 0.8], [3.2, 0.2], [4.1, 0.9]]) {
      const clay = mesh(new THREE.CylinderGeometry(0.42, 0.28, 0.28, 20), mat('#d96b38', { roughness: 0.7 }), x, 0.14, z);
      const flame = ball(0.16, flat('#ffe86b'), x, 0.46, z, 0.8, 1.5, 0.8);
      const h = glow('#ffbe3b', 2.4, 0.6);
      h.position.set(x, 0.5, z);
      root.add(clay, flame, h);
    }
    return { root, focus: [3.1, 0.7, 0.6], tick({ t }) { root.children.forEach((c, i) => { if (i % 3 === 1) c.scale.y = 1.45 + Math.sin(t * 12 + i) * 0.2; }); } };
  }
  const treeG = group();
  for (const [y, r, h] of [[1.1, 1.35, 1.5], [2.1, 1.05, 1.35], [3.0, 0.72, 1.15]]) {
    treeG.add(mesh(new THREE.ConeGeometry(r, h, 24), mat('#249e58', { roughness: 0.78 }), 0, y, 0));
  }
  treeG.add(mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.6, 16), mat('#855032'), 0, 0.3, 0));
  treeG.add(mesh(starGeometry(0.42, 0.12, 0.06), mat('#ffe047', { emissive: '#ffaa00', emissiveIntensity: 0.8 }), 0, 3.75, 0));
  treeG.position.set(3.4, 0, -0.2);
  root.add(treeG);
  return { root, focus: [3.2, 2.0, 0], tick({ t }) { treeG.rotation.y = Math.sin(t * 0.7) * 0.12; } };
}

function shapeProp(kind) {
  const root = group();
  const palette = { circle: '#ff5d8f', square: '#35b8ff', triangle: '#ffd23f', star: '#ffe047', heart: '#ff4f6d', diamond: '#5ee8ff' };
  const c = palette[kind] || '#ff884d';
  const m = mat(c, { roughness: 0.28, metalness: 0.15, emissive: c, emissiveIntensity: 0.22 });
  let obj;
  if (kind === 'circle') obj = mesh(new THREE.TorusGeometry(0.9, 0.26, 20, 48), m);
  else if (kind === 'square') obj = mesh(new THREE.BoxGeometry(1.7, 1.7, 1.7), m);
  else if (kind === 'triangle') obj = mesh(new THREE.ConeGeometry(1.15, 2.0, 3), m);
  else if (kind === 'star') obj = mesh(starGeometry(1.15, 0.35, 0.18), m);
  else obj = ball(1.0, m);
  obj.position.set(3.15, 2.2, 0.1);
  root.add(contactShadow(0.95, 0.75, 0.2), obj);
  return {
    root, focus: [3.0, 2.1, 0],
    tick({ t, hop }) {
      obj.position.y = 2.2 + Math.sin(t * 2) * 0.25 + hop * 0.16;
      obj.rotation.y = t * 1.1;
    },
  };
}

function fruitProp(color = '#ff4b5c') {
  const root = group();
  const f = group(
    ball(0.95, mat(color, { roughness: 0.34, rim: 0.3 }), 0, 1.1, 0, 1.08, 0.96, 1.0),
    capsule(0.06, 0.38, mat('#6f4324'), 0, 2.1, 0),
    ball(0.32, mat('#47c459'), 0.26, 2.18, 0, 1.4, 0.55, 0.4)
  );
  const fc = face(1.1, 0.92); fc.position.y = 1.15; f.add(fc);
  root.add(contactShadow(0.95, 0.75, 0.24), f);
  root.position.set(3.15, 0, 0.25);
  return {
    root, focus: [3.0, 1.3, 0],
    tick({ hop, sway }) {
      f.position.y = hop * 0.26;
      f.rotation.z = sway * 0.12;
    },
  };
}

const PROPS = {
  'mary-lamb': lamb,
  'baa-baa': blackSheep,
  'row-boat': boat,
  'london-bridge': bridge,
  'humpty-dumpty': humpty,
  'old-macdonald': farm,
};

// generated rhymes (rhyme_generator.py) without a model of their own show their picture on the block
const PICTURES = {
  cat: '🐱', dog: '🐶', duck: '🦆', frog: '🐸', lion: '🦁', horse: '🐴',
  train: '🚂', car: '🚗', boat: '⛵', plane: '✈️', cycle: '🚲', tractor: '🚜', truck: '🚚',
  sun: '☀️', rain: '🌧️', cloud: '☁️', wind: '🍃', flower: '🌸', tree: '🌳', river: '🌊', butterfly: '🦋',
  grapes: '🍇', melon: '🍈', papaya: '🥭', guava: '🍐',
  brush: '🪥', wash: '🧼', bath: '🛁', thanks: '🙏', share: '🤝', water: '💧', tidy: '🧺', please: '😊',
  moon: '🌙', blanket: '🛌', pillow: '🛌', mummy: '👩', teddy: '🧸', dream: '💭', owl: '🦉',
};

/** Smart resolver: uses iconic classic prop, or picks a matching animated 3D prop for ANY rhyme ID! */
export const makeProp = (id, title = '') => {
  const baseId = id.replace(/-y[2-5]$/, '');
  if (PROPS[baseId]) return PROPS[baseId]();
  const picture = PICTURES[baseId.match(/-(\w+)-gen-\d+$/)?.[1]];
  if (picture) return letterOrNumberBlock(picture, '#7c5cff');
  if (baseId.startsWith('twinkle')) return { root: group(), focus: [0, 2.5, 0], tick() {} };
  if (baseId.includes('wheels-on-the-bus') || baseId.includes('school-bus')) return vehicle('#ffd02f', '#ff7b29');
  if (baseId.includes('fire-truck')) return vehicle('#f03e4b', '#ffd23f');
  if (baseId.includes('police')) return vehicle('#2b6de8', '#ffffff');
  if (baseId.includes('ambulance')) return vehicle('#f8f9fc', '#f03e4b');
  if (baseId.startsWith('veh-')) return vehicle('#35b8ff', '#ffd23f');
  if (baseId.startsWith('phonics-')) {
    const letter = baseId.split('-')[1]?.toUpperCase() || 'A';
    return letterOrNumberBlock(letter, '#ff5c8a');
  }
  if (baseId === 'abc-alphabet-song') return letterOrNumberBlock('ABC', '#5b6cff');
  if (baseId.includes('count-') || baseId.includes('one-two') || baseId.includes('five-') || baseId.includes('ten-')) {
    return letterOrNumberBlock('123', '#ff9234');
  }
  if (baseId.includes('rainbow') || baseId.startsWith('color-')) return rainbowProp();
  if (baseId.startsWith('shape-')) return shapeProp(baseId.split('-')[1]);
  if (baseId.includes('diwali')) return festivalProp('diwali');
  if (baseId.includes('jingle') || baseId.includes('christmas')) return festivalProp('tree');
  if (baseId.includes('food-') || baseId.includes('apple')) return fruitProp(baseId.includes('mango') || baseId.includes('banana') ? '#ffc82b' : baseId.includes('orange') ? '#ff8b2b' : '#ff4b5c');
  if (baseId.startsWith('farm-cow') || baseId.includes('cow')) return farm();
  if (baseId.startsWith('farm-sheep') || baseId.includes('lamb')) return lamb();
  if (baseId.includes('boat')) return boat();
  if (baseId.startsWith('lull-')) return shapeProp('star');
  // Friendly fallback: colorful bouncing star/block with first letter of title
  const badge = (title || 'M').trim().charAt(0).toUpperCase() || 'M';
  return letterOrNumberBlock(badge, '#7c5cff');
};
