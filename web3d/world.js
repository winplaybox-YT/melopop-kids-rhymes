// Upgraded MeloPop storybook garden: textured grass, cozy cottages, lanterns, wide ride cloud, rich night mode.
import { THREE, V, rng, mat, flat, mesh, ball, capsule, tube, group, glow, makeGrassTexture, makeRoofTexture, makeWoodTexture, makeClearingTexture, makeLightPoolTexture } from './util.js';
import { starGeometry } from './chars.js';

const PI = Math.PI;
export const groundY = (x, z) => {
  const d = Math.hypot(x, z);
  const k = Math.min(1, Math.max(0, (d - 7.5) / 10));
  return k * (Math.sin(x * 0.2) * 1.1 + Math.cos(z * 0.16) * 0.9 - 0.35);
};

function makeSky() {
  const uniforms = {
    top: { value: new THREE.Color() },
    mid: { value: new THREE.Color() },
    low: { value: new THREE.Color() },
  };
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms,
    vertexShader: 'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform vec3 top,mid,low;varying vec3 p;
      void main(){float h=normalize(p).y;vec3 c=h<.16?mix(low,mid,smoothstep(-.08,.16,h)):mix(mid,top,smoothstep(.16,.62,h));
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
      }`,
  });
  return { mesh: new THREE.Mesh(new THREE.SphereGeometry(180, 36, 28), m), uniforms };
}

let barkTex = null;
function tree(r, leaves, accent) {
  if (!barkTex) barkTex = makeWoodTexture();
  const trunkMat = mat('#945d3a', { map: barkTex, roughness: 0.9, rim: 0.12 });
  const g = group(capsule(0.3, 1.8, trunkMat, 0, 1.0, 0));
  const m1 = mat(leaves, { roughness: 0.85, rim: 0.25, rimColor: '#caffb0' });
  const m2 = mat(accent, { roughness: 0.85, rim: 0.22, rimColor: '#d9ffc4' });
  // Layered lush storybook canopy
  g.add(ball(1.18, m1, 0, 2.75, 0, 1.1, 0.95, 1.0));
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * PI * 2 + r() * 0.25;
    g.add(ball(0.72 + r() * 0.18, i % 2 ? m1 : m2, Math.cos(a) * 0.88, 2.55 + r() * 0.55, Math.sin(a) * 0.72, 1.05, 0.92, 0.98));
  }
  g.add(ball(0.75, m2, 0.1, 3.5, 0.08, 1.08, 0.85, 0.95));
  // Cute embedded rosy apples (smaller & subtler)
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * PI * 1.4 - 0.7;
    g.add(ball(0.11, mat('#ff4f62', { roughness: 0.4 }), Math.sin(a) * 1.15, 2.4 + (i % 3) * 0.38, Math.cos(a) * 0.92));
  }
  return g;
}

function bush(r, c1 = '#2eb860', c2 = '#55d46e') {
  const g = group();
  const m1 = mat(c1, { roughness: 0.88, rim: 0.18 });
  const m2 = mat(c2, { roughness: 0.88, rim: 0.2 });
  g.add(ball(0.55, m1, 0, 0.38, 0, 1.25, 0.85, 1.0, 20));
  g.add(ball(0.42, m2, -0.45, 0.3, 0.08, 1.05, 0.82, 0.9, 18));
  g.add(ball(0.44, m2, 0.48, 0.32, -0.05, 1.05, 0.84, 0.9, 18));
  return g;
}

function house(wall, roofBase, roofDark) {
  const g = group();
  const wallMat = mat(wall, { roughness: 0.78, rim: 0.16 });
  const trim = mat('#fffaf0', { roughness: 0.65, rim: 0.12 });
  const roofMat = mat(roofBase, { map: makeRoofTexture(roofBase, roofDark), roughness: 0.7, rim: 0.18 });

  // Foundation plinth + cozy walls
  g.add(mesh(new THREE.BoxGeometry(3.05, 0.28, 2.45), mat('#d5cabf', { roughness: 0.9 }), 0, 0.14, 0));
  g.add(mesh(new THREE.BoxGeometry(2.85, 2.15, 2.25), wallMat, 0, 1.32, 0));

  // Overhanging tiled pitched roof
  const roof = mesh(new THREE.ConeGeometry(2.45, 1.65, 4), roofMat, 0, 3.12, 0);
  roof.rotation.y = PI / 4;
  roof.scale.set(1.12, 1.0, 0.92);
  g.add(roof);

  // Cozy brick chimney
  g.add(mesh(new THREE.BoxGeometry(0.42, 0.95, 0.42), mat('#b85d4d', { roughness: 0.9 }), 0.75, 3.45, -0.3));
  g.add(mesh(new THREE.BoxGeometry(0.52, 0.12, 0.52), mat('#e3cfc3', { roughness: 0.8 }), 0.75, 3.94, -0.3));

  // Framed paned windows with warm glowing interior + shutters
  const lit = flat('#ffe699');
  const winGlows = [];
  for (const s of [-1, 1]) {
    const x = s * 0.82;
    g.add(mesh(new THREE.BoxGeometry(0.68, 0.72, 0.08), trim, x, 1.48, 1.14));
    g.add(mesh(new THREE.BoxGeometry(0.54, 0.56, 0.09), lit, x, 1.48, 1.15, false));
    // Mullion crossbars
    g.add(mesh(new THREE.BoxGeometry(0.56, 0.05, 0.1), trim, x, 1.48, 1.16));
    g.add(mesh(new THREE.BoxGeometry(0.05, 0.58, 0.1), trim, x, 1.48, 1.16));
    // Flower sill box
    g.add(mesh(new THREE.BoxGeometry(0.76, 0.14, 0.2), mat('#a86b46', { roughness: 0.85 }), x, 1.08, 1.2));
    const halo = glow('#ffd970', 1.85, 0.35);
    halo.position.set(x, 1.48, 1.32);
    g.add(halo);
    winGlows.push(halo);
  }
  // Wooden cottage door + gold knob
  g.add(mesh(new THREE.BoxGeometry(0.72, 1.18, 0.1), trim, 0, 0.72, 1.14));
  g.add(mesh(new THREE.BoxGeometry(0.58, 1.08, 0.12), mat('#8e5334', { roughness: 0.78 }), 0, 0.68, 1.15));
  g.add(ball(0.06, mat('#ffcf4a', { metalness: 0.5, roughness: 0.25 }), 0.18, 0.68, 1.23));
  g.userData.winGlows = winGlows;
  return g;
}

function lantern() {
  const g = group();
  const postMat = mat('#3c3648', { roughness: 0.5, metalness: 0.35 });
  g.add(capsule(0.08, 2.15, postMat, 0, 1.1, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.14, 16), postMat, 0, 0.07, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.24, 0.18, 0.14, 8), postMat, 0, 2.24, 0));
  const bulb = ball(0.22, flat('#ffea96'), 0, 2.48, 0, 1, 1.15, 1, 18);
  const cap = mesh(new THREE.ConeGeometry(0.32, 0.26, 8), postMat, 0, 2.78, 0);
  const halo = glow('#ffd966', 3.4, 0.52);
  halo.position.set(0, 2.5, 0);
  g.add(bulb, cap, halo);
  g.userData.halo = halo;
  g.userData.bulb = bulb;
  return g;
}

function cloud(r, m) {
  const g = group();
  for (const [x, y, z, s] of [
    [0, 0, 0, 1.25], [-1.32, -0.18, 0.08, 0.92], [1.32, -0.18, 0.04, 0.96],
    [-0.62, 0.36, -0.24, 0.92], [0.68, 0.38, -0.18, 0.88],
    [-2.2, -0.35, 0.05, 0.62], [2.25, -0.35, 0.02, 0.64],
  ]) {
    g.add(ball(s * (0.94 + r() * 0.12), m, x, y, z, 1.05, 0.78, 0.92, 24));
  }
  return g;
}

function makeMoon() {
  const s = new THREE.Shape();
  s.absarc(0, 0, 2.0, PI * 0.32, PI * 1.68, false);
  s.bezierCurveTo(-0.52, -1.42, -0.52, 1.42, 2 * Math.cos(PI * 0.32), 2 * Math.sin(PI * 0.32));
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.38, bevelEnabled: true, bevelSize: 0.22, bevelThickness: 0.32, bevelSegments: 8, curveSegments: 44 });
  const g = group(mesh(geo, mat('#ffea8f', { emissive: '#e0a522', emissiveIntensity: 0.58, roughness: 0.45 }), 0, 0, 0, false));
  const ink = flat('#7a4a2a');
  g.add(tube([V(-1.24, 0.44, 0.72), V(-0.94, 0.67, 0.74), V(-0.64, 0.44, 0.72)], 0.07, ink, 16));
  g.add(tube([V(-1.14, -0.45, 0.72), V(-0.74, -0.7, 0.74), V(-0.34, -0.58, 0.72)], 0.075, ink, 16));
  g.add(ball(0.22, flat('#ff9d86'), -1.32, -0.12, 0.62, 1.2, 0.74, 0.3));
  const cap = mesh(new THREE.ConeGeometry(0.62, 1.72, 24), mat('#ff5c8a', { roughness: 0.65 }), 0.45, 2.15, 0.15, false);
  cap.rotation.z = -0.75;
  g.add(cap, ball(0.27, mat('#ffffff', { roughness: 0.8 }), 1.12, 2.75, 0.15));
  const halo = glow('#fff0b3', 10.5, 0.44);
  halo.position.z = -1.2;
  g.add(halo);
  return g;
}

function makeSun() {
  const g = group(ball(1.75, mat('#ffdf4f', { emissive: '#ffb300', emissiveIntensity: 0.72 }), 0, 0, 0, 1, 1, 0.62));
  const ink = flat('#7a3a12');
  for (const s of [-1, 1]) {
    g.add(ball(0.16, ink, s * 0.55, 0.3, 1.04, 1, 1.25, 0.45));
    g.add(ball(0.22, flat('#ff8a65'), s * 0.94, -0.2, 0.92, 1.2, 0.72, 0.3));
  }
  g.add(tube([V(-0.58, -0.35, 1.04), V(0, -0.72, 1.07), V(0.58, -0.35, 1.04)], 0.095, ink, 16));
  const rays = group();
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * PI * 2;
    const ray = capsule(0.15, 0.62, mat('#ffc82b', { emissive: '#e68a00', emissiveIntensity: 0.55 }), Math.cos(a) * 2.5, Math.sin(a) * 2.5, -0.2);
    ray.rotation.z = a - PI / 2;
    rays.add(ray);
  }
  g.add(rays, glow('#ffe98a', 11, 0.36));
  g.userData.rays = rays;
  return g;
}

function makeDiamond() {
  const g = group();
  const facets = geo => {
    geo = geo.toNonIndexed();
    geo.computeVertexNormals();
    const n = geo.attributes.position.count, colors = new Float32Array(n * 3), c = new THREE.Color();
    const palette = ['#88f8ff', '#d9fdff', '#4fc8ff', '#b2beff', '#ffc9f6'];
    for (let i = 0; i < n; i += 3) {
      c.set(palette[(i / 3) % palette.length]);
      for (let k = 0; k < 3; k++) c.toArray(colors, (i + k) * 3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return geo;
  };
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.08, metalness: 0.42, emissive: '#3890d8', emissiveIntensity: 0.62 });
  g.add(mesh(facets(new THREE.CylinderGeometry(1.15, 1.85, 0.78, 12)), m, 0, 0.39, 0, false));
  const tip = mesh(facets(new THREE.ConeGeometry(1.85, 2.15, 12)), m, 0, -1.07, 0, false);
  tip.rotation.x = PI;
  g.add(tip);
  return g;
}

export function makeWorld() {
  const scene = new THREE.Group();
  const r = rng(12);
  const sky = makeSky();
  scene.add(sky.mesh);

  // Textured rolling meadow (color shifts cleanly between warm day & serene indigo night!)
  const grassTex = makeGrassTexture(7);
  const groundMat = mat('#ffffff', { map: grassTex, roughness: 0.94, rim: 0 });
  const ground = new THREE.PlaneGeometry(240, 240, 160, 160);
  ground.rotateX(-PI / 2);
  const pos = ground.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setY(i, groundY(pos.getX(i), pos.getZ(i)));
  ground.computeVertexNormals();
  scene.add(mesh(ground, groundMat, 0, 0, 0, true));

  // Soft seamless cream meadow clearing (blends organically into grass — no sharp flat circle!)
  const stageMat = new THREE.MeshStandardMaterial({
    map: makeClearingTexture(), transparent: true, roughness: 0.96, depthWrite: false,
  });
  const stage = mesh(new THREE.PlaneGeometry(13.2, 13.2), stageMat, 0, 0.02, 0.5, false);
  stage.rotation.x = -PI / 2;
  stage.receiveShadow = true;
  scene.add(stage);
  const stoneMat = mat('#efe2c8', { roughness: 0.88, rim: 0.06 });
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * PI * 2;
    scene.add(ball(0.28 + (i % 2) * 0.07, stoneMat, Math.cos(a) * 5.25, 0.01, Math.sin(a) * 5.25 + 0.5, 1.32, 0.14, 0.92, 14));
  }

  // Soft distant rolling hills (color shifts smoothly for night!)
  const hillMeshes = [];
  for (const [x, z, s, dayC, nightC] of [
    [-48, -72, 27, '#49b86c', '#263a72'],
    [2, -96, 36, '#38a678', '#1d2d5c'],
    [52, -76, 29, '#4fb868', '#293e78'],
    [-86, -42, 25, '#38a678', '#1e305f'],
    [86, -36, 25, '#48b26a', '#24376d'],
  ]) {
    const hm = mat(dayC, { roughness: 0.96, rim: 0 });
    const h = ball(s, hm, x, -s * 0.62, z, 1.28, 1.0, 1.0, 48);
    scene.add(h);
    hillMeshes.push({ mat: hm, dayC, nightC });
  }

  // Textured trees lining the storybook clearing
  const leafPairs = [['#2ebc6e', '#58da72'], ['#24aa8a', '#4fd4a0'], ['#48bd58', '#80df62']];
  [[-11.5, -6.5], [11.8, -7.2], [-15.5, -15.5], [16.5, -16], [-8.2, -18], [21.5, -4], [-20.5, -2.5], [7.5, -22.5], [-25, -20], [27, -22]].forEach(([x, z], i) => {
    const [c1, c2] = leafPairs[i % leafPairs.length];
    const t = tree(r, c1, c2);
    t.position.set(x, groundY(x, z) - 0.1, z);
    t.scale.setScalar(0.95 + r() * 0.55);
    scene.add(t);
  });

  // Cozy bushes for lush foreground/midground depth
  for (const [x, z, s] of [[-7.2, -4.6, 1.15], [7.4, -4.8, 1.1], [-9.2, -1.2, 0.95], [9.4, -1.8, 1.0], [-4.8, -7.2, 0.85], [5.2, -7.5, 0.9]]) {
    const b = bush(r);
    b.position.set(x, groundY(x, z) - 0.05, z);
    b.scale.setScalar(s);
    scene.add(b);
  }

  // Upgraded storybook cottages
  const houses = [];
  for (const [x, z, wall, r1, r2, a] of [
    [-7.8, -10.5, '#ffcad8', '#e84c66', '#c93852', 0.42],
    [8.8, -12.5, '#c2e8ff', '#7256e0', '#5840ba', -0.36],
    [-18.5, -25.5, '#fff3b8', '#ff8248', '#d9632c', 0.2],
    [2.5, -30, '#d0ffdc', '#e84c66', '#c93852', 0],
  ]) {
    const h = house(wall, r1, r2);
    h.position.set(x, groundY(x, z) - 0.05, z);
    h.rotation.y = a;
    scene.add(h);
    houses.push(h);
  }

  // Warm garden lanterns + golden light pools on the meadow!
  const lanterns = [];
  const poolTex = makeLightPoolTexture();
  for (const [x, z] of [[-5.6, -2.4], [5.8, -2.6]]) {
    const l = lantern();
    l.position.set(x, 0, z);
    const pool = new THREE.Mesh(
      new THREE.PlaneGeometry(5.2, 5.2),
      new THREE.MeshBasicMaterial({ map: poolTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.55 })
    );
    pool.rotation.x = -PI / 2;
    pool.position.set(0, 0.03, 0);
    l.add(pool);
    l.userData.pool = pool;
    scene.add(l);
    lanterns.push(l);
  }

  // Cute picket fence sections behind the clearing
  const fenceMat = mat('#fffaf0', { roughness: 0.72, rim: 0.1 });
  for (const [startX, count, z, rot] of [[-12.5, 7, -6.8, 0.15], [7.2, 7, -6.8, -0.15]]) {
    const fg = group();
    for (let i = 0; i < count; i++) {
      const px = i * 0.68;
      fg.add(mesh(new THREE.BoxGeometry(0.18, 0.92, 0.08), fenceMat, px, 0.46, 0));
      const tip = mesh(new THREE.ConeGeometry(0.12, 0.2, 4), fenceMat, px, 1.0, 0);
      tip.rotation.y = PI / 4;
      fg.add(tip);
    }
    fg.add(mesh(new THREE.BoxGeometry(count * 0.68, 0.1, 0.07), fenceMat, (count - 1) * 0.34, 0.32, -0.02));
    fg.add(mesh(new THREE.BoxGeometry(count * 0.68, 0.1, 0.07), fenceMat, (count - 1) * 0.34, 0.72, -0.02));
    fg.position.set(startX, 0, z);
    fg.rotation.y = rot;
    scene.add(fg);
  }

  // Smaller, prettier wildflowers (kept clear of center stage)
  const petals = ['#ff74aa', '#ffd54a', '#ff9447', '#c290ff', '#fff8fb'];
  const flowers = [];
  for (let i = 0; i < 150; i++) {
    const a = r() * PI * 2, d = 5.4 + r() * 13, x = Math.cos(a) * d, z = Math.sin(a) * d * 0.8 - 1.2;
    if (z > 4.5 && Math.abs(x) < 6.5) continue;
    const f = group(capsule(0.026, 0.26, mat('#2f9c4b'), 0, 0.15, 0));
    const m = mat(petals[i % petals.length], { emissive: petals[i % petals.length], emissiveIntensity: 0.12 });
    for (let k = 0; k < 5; k++) f.add(ball(0.095, m, Math.cos(k * 1.257) * 0.115, 0.35, Math.sin(k * 1.257) * 0.115, 1, 0.48, 1, 10));
    f.add(ball(0.07, mat('#ffb300'), 0, 0.38, 0, 1, 1, 1, 10));
    f.position.set(x, groundY(x, z), z);
    f.scale.setScalar(0.72 + r() * 0.5);
    flowers.push(f);
    scene.add(f);
  }

  // Grounded cute toadstools placed neatly on side edges
  for (const [x, z, s] of [[-6.8, -1.2, 0.8], [6.9, -1.5, 0.92]]) {
    const cap = mesh(new THREE.SphereGeometry(0.65, 32, 16, 0, PI * 2, 0, PI / 2), mat('#ef475a', { roughness: 0.52 }), 0, 0.56, 0);
    const shroom = group(capsule(0.2, 0.46, mat('#fff3dc', { roughness: 0.82 }), 0, 0.3, 0), cap);
    for (const [a, b] of [[0, 0.45], [1.4, 0.88], [-1.3, 0.82], [0.4, 1.12], [-0.5, 0.55]]) {
      shroom.add(ball(0.095, mat('#fffaf4'), Math.sin(a) * Math.sin(b) * 0.64, 0.56 + Math.cos(b) * 0.64, Math.cos(a) * Math.sin(b) * 0.64));
    }
    shroom.position.set(x, 0, z);
    shroom.scale.setScalar(s);
    scene.add(shroom);
  }

  // Twinkling stars (kept crisp & clean!)
  const starMat = mat('#fff29c', { emissive: '#ffcc36', emissiveIntensity: 0.95 });
  const smallStar = starGeometry(0.32, 0.08, 0.05);
  const stars = [];
  for (let i = 0; i < 115; i++) {
    const o = group(mesh(smallStar, starMat, 0, 0, 0, false));
    if (i % 4 === 0) o.add(glow('#ffe990', 1.65, 0.48));
    const near = i < 24;
    o.position.set((r() - 0.5) * (near ? 36 : 112), near ? 7.2 + r() * 9 : 10 + r() * 38, near ? -14 - r() * 9 : -30 - r() * 34);
    o.userData = { phase: r() * 7, size: near ? 0.5 + r() * 0.5 : 0.65 + r() * 0.8 };
    scene.add(o);
    stars.push(o);
  }
  const moon = makeMoon();
  const sun = makeSun();
  sun.visible = false;
  scene.add(moon, sun);

  // Clouds positioned CLEANLY away from moon so nothing EVER clips!
  const cloudMat = mat('#f5f0ff', { roughness: 1, emissive: '#7868c8', emissiveIntensity: 0.18, rim: 0.35, rimColor: '#ffd4f0' });
  const clouds = [[-22, 13.5, -34, 1.35], [-4, 21, -46, 1.7], [28, 12.5, -36, 1.25], [-32, 18, -44, 1.2]].map(([x, y, z, s]) => {
    const c = cloud(r, cloudMat);
    c.position.set(x, y, z);
    c.scale.setScalar(s);
    c.userData.x = x;
    scene.add(c);
    return c;
  });

  // EXTRA-WIDE fluffy cloud ride so BOTH Melo AND Bun stand solidly ON IT with zero floating!
  const ride = cloud(r, cloudMat);
  ride.scale.set(2.15, 1.05, 1.55);
  scene.add(ride);

  const diamond = makeDiamond();
  diamond.add(glow('#a6f4ff', 9.0, 0.55));
  const sparkles = Array.from({ length: 9 }, (_, i) => {
    const s = glow('#ffffff', 1.1, 0.92);
    s.userData.a = i / 9 * PI * 2;
    diamond.add(s);
    return s;
  });
  scene.add(diamond);

  // Gentle fireflies (soft, dreamy, fewer so screen stays clean!)
  const flies = Array.from({ length: 22 }, () => {
    const f = group(ball(0.036, flat('#fff8b0'), 0, 0, 0, 1, 1, 1, 6), glow('#ffea78', 0.65, 0.68));
    f.userData = [(r() - 0.5) * 18, 0.9 + r() * 4.2, -3.5 - r() * 6.5, r() * 7];
    scene.add(f);
    return f;
  });

  return {
    scene, sky, sun, moon, ride, diamond,
    clearFlowers(radius, z) {
      flowers.forEach(f => { f.visible = Math.hypot(f.position.x, f.position.z - z) > radius; });
    },
    setDay(day, party = false) {
      stars.forEach(s => { s.visible = !day; });
      flies.forEach(f => { f.visible = !day; });
      moon.visible = !day;
      sun.visible = day;
      // Night mode actually tints the meadow, stage & hills to calm indigo-teal (NO neon green at night!)
      if (day || party) {
        groundMat.color.set(party ? '#95dc8a' : '#b2eb98');
        stageMat.color.set(party ? '#e5f2b0' : '#edf2bf');
        cloudMat.emissive.set('#8aa4e8');
        cloudMat.emissiveIntensity = 0.14;
      } else {
        groundMat.color.set('#365a6e');
        stageMat.color.set('#4c7084');
        cloudMat.emissive.set('#6654b8');
        cloudMat.emissiveIntensity = 0.34;
      }
      hillMeshes.forEach(h => h.mat.color.set(day || party ? h.dayC : h.nightC));
      lanterns.forEach(l => {
        l.userData.halo.visible = !day || party;
        l.userData.halo.material.opacity = day ? 0.12 : 0.65;
        if (l.userData.pool) {
          l.userData.pool.visible = !day;
          l.userData.pool.material.opacity = party ? 0.25 : 0.72;
        }
      });
      houses.forEach(h => {
        h.userData.winGlows.forEach(g => { g.material.opacity = day ? 0.12 : 0.52; });
      });
    },
    tick(t, beat) {
      stars.forEach(s => {
        const { phase, size } = s.userData;
        const pulse = 0.82 + 0.2 * Math.sin(t * 3.2 + phase) + 0.1 * Math.max(0, Math.cos(t / beat * PI * 2));
        s.scale.setScalar(size * pulse);
        s.rotation.z = Math.sin(t * 1.2 + phase) * 0.25;
      });
      clouds.forEach((c, i) => { c.position.x = c.userData.x + Math.sin(t * 0.12 + i) * 2.2; });
      flies.forEach(f => {
        const [x, y, z, p] = f.userData;
        f.position.set(x + Math.sin(t * 0.65 + p) * 0.7, y + Math.sin(t * 1.0 + p * 2) * 0.45, z + Math.cos(t * 0.55 + p) * 0.5);
      });
      sun.userData.rays.rotation.z = t * 0.35;
      diamond.rotation.y = t * 1.1;
      sparkles.forEach((s, i) => {
        const a = s.userData.a - t * 1.15;
        s.position.set(Math.cos(a) * 2.75, Math.sin(a * 2 + t) * 1.45, Math.sin(a) * 2.75);
        s.scale.setScalar(1.05 * Math.max(0.05, Math.sin(t * 4.8 + i * 1.9)));
      });
    },
  };
}
