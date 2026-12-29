// What each rhyme is about, placed beside or around Melo.
import { THREE, V, clamp, ease, mat, flat, mesh, ball, capsule, tube, group } from './util.js';

const PI = Math.PI;

/** Two dot eyes with a highlight, a smile and blush on a face looking at +z. */
function face(s, z, ink = '#2a1830') {
  const g = group();
  for (const side of [-1, 1]) {
    g.add(ball(0.13 * s, flat('#ffffff'), side * 0.24 * s, 0.1 * s, z, 1, 1.15, 0.5));
    g.add(ball(0.085 * s, flat(ink), side * 0.24 * s, 0.09 * s, z + 0.06 * s, 1, 1.15, 0.5));
    g.add(ball(0.03 * s, flat('#ffffff'), side * 0.21 * s, 0.13 * s, z + 0.11 * s));
    g.add(ball(0.09 * s, flat('#ff8fa3'), side * 0.42 * s, -0.12 * s, z - 0.02 * s, 1.2, 0.7, 0.3));
  }
  g.add(tube([V(-0.14 * s, -0.16 * s, z + 0.05 * s), V(0, -0.25 * s, z + 0.08 * s), V(0.14 * s, -0.16 * s, z + 0.05 * s)], 0.028 * s, flat('#7a2440')));
  return g;
}

function sheep(wool, skin) {
  const root = group(), body = group();
  root.add(body);
  const w = mat(wool, { roughness: 0.9, rim: 0.5 }), k = mat(skin, { roughness: 0.6 });
  body.add(ball(0.78, w, 0, 1.0, -0.1, 1.15, 0.95, 1));
  for (let i = 0; i < 22; i++) {
    const a = i * 2.4, y = 1 - (i + 0.5) / 11, r = Math.sqrt(1 - y * y);
    body.add(ball(0.3, w, Math.cos(a) * r * 0.82, 1.0 + y * 0.66, -0.1 + Math.sin(a) * r * 0.7));
  }
  for (const x of [-0.45, 0.45]) for (const z of [-0.45, 0.3]) body.add(capsule(0.13, 0.35, k, x, 0.3, z));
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
      root.position.set(2.9 + Math.sin(t * 0.8) * 0.3, 0, 0.5);
      root.rotation.y = -0.35;
      body.position.y = hop * 0.55;
      head.rotation.z = sway * 0.2;
    },
  };
}

function blackSheep() {
  const { root: animal, body, head } = sheep('#3b3550', '#8d7a8f');
  const root = group(animal);
  const bags = ['#ff5d8f', '#ffd23f', '#35c6ff'].map((c, i) => {
    const bag = group(ball(0.48, mat(c, { roughness: 0.8 }), 0, 0.45, 0, 1, 1.05, 0.9), capsule(0.14, 0.12, mat(c), 0, 1.0, 0), mesh(new THREE.TorusGeometry(0.17, 0.05, 8, 24), mat('#8a5a2b'), 0, 0.92, 0));
    bag.children[2].rotation.x = PI / 2;
    bag.position.set([1.9, 3.0, 4.1][i], 0, 1.5);
    bag.scale.setScalar(0.85);
    root.add(bag);
    return bag;
  });
  return {
    root, focus: [2.9, 1.3, 0],
    tick({ hop, sway, t, beat }) {
      animal.position.set(3.0, 0, -0.1);
      animal.rotation.y = -0.3;
      body.position.y = hop * 0.25;
      head.rotation.z = sway * 0.22;
      bags.forEach((b, i) => { b.position.y = Math.floor(t / beat) % 3 === i ? hop * 0.5 : 0; });
    },
  };
}

function boat() {
  const root = group(), hull = group();
  const water = mesh(new THREE.CircleGeometry(6.4, 72), mat('#2fa8f0', { roughness: 0.15, metalness: 0.1 }), 0, 0.06, 0.3, false);
  water.rotation.x = -PI / 2;
  water.receiveShadow = true;
  root.add(water, hull);
  const red = mat('#ff5a4f', { roughness: 0.4, side: THREE.DoubleSide });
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
  const waves = Array.from({ length: 16 }, (_, i) => {
    const w = tube([V(-0.45, 0, 0), V(0, 0.16, 0), V(0.45, 0, 0)], 0.05, flat('#d8f6ff'));
    w.userData = [(i % 4) * 2.6 - 4 + (i % 3) * 0.4, -3.4 + Math.floor(i / 4) * 2.3];
    root.add(w);
    return w;
  });
  return {
    root, focus: [0, 2.4, 0], pond: { radius: 6.6, z: 0.3 },
    tick({ t, beat, kid, bun }) {
      const bob = Math.sin(t / beat * PI) * 0.09, roll = Math.sin(t / beat * PI * 0.5) * 0.06;
      hull.position.y = bob;
      hull.rotation.z = roll;
      kid.root.position.set(0, 0.45 + bob, 0.1);
      kid.root.rotation.z = roll;
      bun.root.visible = false;
      oars.forEach(({ s, oar }) => { oar.rotation.set(Math.sin(t / beat * PI) * 0.45, 0, s * 0.75); });
      waves.forEach((w, i) => {
        const [x, z] = w.userData;
        w.position.set(x + Math.sin(t * 1.5 + i) * 0.5, 0.09, z);
      });
    },
  };
}

function bridge() {
  const root = group();
  const river = mesh(new THREE.PlaneGeometry(24, 3.6), mat('#2fa8f0', { roughness: 0.15 }), 0, 0.05, -4, false);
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
    for (const y of [2.4, 4.4]) tower.add(ball(0.3, flat('#ffe27a'), 0, y, 0.92, 1, 1.4, 0.2));
    tower.position.set(s * 6.4, 0, -4);
    root.add(tower);
  }
  return {
    root, focus: [0, 3.2, -4],
    tick({ t, line, u }) {
      // the middle stones tumble on the "falling down" lines and pop back afterwards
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
  const brick = ['#e8684f', '#d9553f', '#f07d5c'].map(c => mat(c, { roughness: 0.85 }));
  for (let row = 0; row < 5; row++) {
    for (let i = 0; i < 4 - (row % 2); i++) {
      root.add(mesh(new THREE.BoxGeometry(0.68, 0.36, 0.8), brick[(row + i) % 3], 2.35 + i * 0.72 + (row % 2) * 0.36, 0.2 + row * 0.39, -0.2));
    }
  }
  const shell = mat('#fff3df', { roughness: 0.35, rim: 0.4 });
  egg.add(ball(0.75, shell, 0, 0.95, 0, 1, 1.28, 1));
  const f = face(1.4, 0.74);
  f.position.y = 1.15;
  egg.add(f);
  const belt = mesh(new THREE.TorusGeometry(0.73, 0.09, 10, 48), mat('#2f8fe8'), 0, 0.68, 0);
  belt.rotation.x = PI / 2;
  egg.add(belt, ball(0.16, mat('#ff4f6d'), -0.17, 0.58, 0.74, 1.4, 1, 0.5), ball(0.16, mat('#ff4f6d'), 0.17, 0.58, 0.74, 1.4, 1, 0.5));
  for (const s of [-1, 1]) egg.add(tube([V(s * 0.3, 0.1, 0.3), V(s * 0.34, -0.2, 0.62), V(s * 0.36, -0.55, 0.7)], 0.09, mat('#2f8fe8')), ball(0.17, mat('#ff4f6d'), s * 0.36, -0.6, 0.78, 1, 0.7, 1.4));
  const crack = group(tube([V(-0.4, 1.78, 0.5), V(-0.18, 1.62, 0.66), V(-0.02, 1.8, 0.58), V(0.18, 1.6, 0.68), V(0.38, 1.74, 0.52)], 0.028, flat('#8a6a4a')));
  const plaster = mesh(new THREE.BoxGeometry(0.42, 0.14, 0.05), mat('#ffb08a'), 0.08, 1.68, 0.69);
  plaster.rotation.z = 0.5;
  egg.add(crack, plaster);
  root.add(egg);
  const top = V(3.4, 2.55, -0.2), ground = V(3.6, 0.65, 1.5);
  return {
    root, focus: [3.3, 2.2, 0],
    tick({ t, hop, sway, line, u }) {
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
  const red = mat('#e8484f'), white = mat('#ffffff');
  const barn = group(mesh(new THREE.BoxGeometry(4.6, 3, 2.4), red, 0, 1.5, 0));
  const roof = mesh(new THREE.CylinderGeometry(2.6, 2.6, 2.7, 3), mat('#7a4a9a'), 0, 3.75, 0);
  roof.rotation.x = -PI / 2;
  roof.scale.z = 0.62;
  barn.add(roof, mesh(new THREE.BoxGeometry(1.6, 2, 0.1), mat('#8a3038'), 0, 1, 1.22));
  for (const a of [-0.9, 0.9]) {
    const beam = mesh(new THREE.BoxGeometry(0.13, 2.4, 0.08), white, 0, 1, 1.3);
    beam.rotation.z = a * 0.72;
    barn.add(beam);
  }
  barn.position.set(-6, 0, -5.5);
  barn.rotation.y = 0.35;
  root.add(barn);
  for (let i = 0; i < 24; i++) {
    const x = (i - 11.5) * 0.9;
    root.add(mesh(new THREE.BoxGeometry(0.16, 1.1, 0.12), white, x, 0.55, -3.4));
  }
  for (const y of [0.45, 0.85]) root.add(mesh(new THREE.BoxGeometry(21, 0.12, 0.08), white, 0, y, -3.4));

  const cow = group(), body = group();
  cow.add(body);
  const hide = mat('#ffffff', { roughness: 0.7 }), spot = mat('#4a3a4a', { roughness: 0.7 }), nose = mat('#ffadc0');
  body.add(ball(0.9, hide, 0, 1.25, -0.4, 1.1, 0.95, 1.15));
  body.add(ball(0.42, spot, 0.62, 1.65, -0.2, 0.8, 1, 1), ball(0.36, spot, -0.7, 1.15, -0.2, 0.7, 1.1, 1), ball(0.3, spot, 0.1, 1.95, -0.8, 1.2, 0.6, 1));
  for (const x of [-0.55, 0.55]) {
    for (const z of [-0.95, 0.15]) body.add(capsule(0.19, 0.45, hide, x, 0.45, z), ball(0.2, spot, x, 0.13, z, 1, 0.65, 1));
  }
  const head = group(ball(0.62, hide, 0, 0, 0, 1.05, 1, 0.9));
  head.position.set(0, 2.05, 0.7);
  head.add(face(1.2, 0.54), ball(0.38, nose, 0, -0.38, 0.45, 1.25, 0.75, 0.8));
  for (const s of [-1, 1]) {
    head.add(ball(0.045, flat('#8a3b52'), s * 0.15, -0.35, 0.77));
    const horn = mesh(new THREE.ConeGeometry(0.13, 0.42, 16), mat('#ffd58a'), s * 0.33, 0.68, 0);
    horn.rotation.z = -s * 0.35;
    const ear = ball(0.22, spot, s * 0.75, 0.2, -0.05, 1.45, 0.65, 0.5);
    ear.rotation.z = s * 0.3;
    head.add(horn, ear);
  }
  const bell = ball(0.19, mat('#ffcb1f', { metalness: 0.4, emissive: '#7a5200' }), 0, 1.25, 0.75);
  body.add(head, bell);
  root.add(cow);
  return {
    root, focus: [3.0, 1.7, 0],
    tick({ hop, sway, t, beat }) {
      cow.position.set(3.2, 0, -0.1);
      cow.rotation.y = -0.35;
      body.position.y = hop * 0.22;
      head.rotation.z = sway * 0.2;
      head.rotation.x = Math.max(0, Math.sin(t / beat * PI * 0.5)) * 0.15;
    },
  };
}

const PROPS = { 'mary-lamb': lamb, 'baa-baa': blackSheep, 'row-boat': boat, 'london-bridge': bridge, 'humpty-dumpty': humpty, 'old-macdonald': farm };

/** The twinkle rhyme uses the diamond and cloud ride already in the world. */
export const makeProp = id => PROPS[id]?.() ?? { root: group(), focus: [0, 2.5, 0], tick() {} };
