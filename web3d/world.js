// The MeloPop garden: sky, hills, village, sun, moon, stars, clouds and the diamond.
import { THREE, V, lerp, rng, mat, flat, mesh, ball, capsule, tube, group, glow } from './util.js';
import { starGeometry } from './chars.js';

const PI = Math.PI;
export const groundY = (x, z) => {
  const d = Math.hypot(x, z);
  const k = Math.min(1, Math.max(0, (d - 7) / 10));
  return k * (Math.sin(x * 0.21) * 1.1 + Math.cos(z * 0.17) * 0.9 - 0.4);
};

function makeSky() {
  const uniforms = { top: { value: new THREE.Color() }, mid: { value: new THREE.Color() }, low: { value: new THREE.Color() } };
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms,
    vertexShader: 'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform vec3 top,mid,low;varying vec3 p;
      void main(){float h=normalize(p).y;vec3 c=h<.18?mix(low,mid,smoothstep(-.05,.18,h)):mix(mid,top,smoothstep(.18,.6,h));
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
      }`,
  });
  return { mesh: new THREE.Mesh(new THREE.SphereGeometry(180, 32, 24), m), uniforms };
}

function tree(r, leaves) {
  const g = group(capsule(0.28, 1.6, mat('#a8673f'), 0, 0.9, 0));
  const m = mat(leaves, { roughness: 0.8 });
  g.add(ball(1.15, m, 0, 2.6, 0));
  for (let i = 0; i < 5; i++) {
    const a = i / 5 * PI * 2;
    g.add(ball(0.65 + r() * 0.2, m, Math.cos(a) * 0.85, 2.4 + r() * 0.6, Math.sin(a) * 0.7));
  }
  for (let i = 0; i < 6; i++) g.add(ball(0.13, mat('#ff5a6e'), (r() - 0.5) * 1.8, 2.2 + r() * 1.2, 0.95 + r() * 0.15));
  return g;
}

function house(wall, roof) {
  const g = group(mesh(new THREE.BoxGeometry(2.6, 2, 2), mat(wall), 0, 1, 0));
  const top = mesh(new THREE.ConeGeometry(2.25, 1.5, 4), mat(roof), 0, 2.75, 0);
  top.rotation.y = PI / 4;
  top.scale.z = 0.8;
  g.add(top);
  const lit = flat('#ffe27a');
  for (const x of [-0.7, 0.7]) {
    g.add(mesh(new THREE.CircleGeometry(0.33, 24), lit, x, 1.25, 1.02, false));
    const halo = glow('#ffd35c', 1.7, 0.45);
    halo.position.set(x, 1.25, 1.15);
    g.add(halo);
  }
  g.add(mesh(new THREE.BoxGeometry(0.55, 0.9, 0.08), mat('#8a4fbf'), 0, 0.45, 1.01));
  return g;
}

function cloud(r, m) {
  const g = group();
  for (const [x, y, z, s] of [[0, 0, 0, 1.25], [-1.35, -0.2, 0.1, 0.9], [1.35, -0.2, 0, 0.95], [-0.6, 0.35, -0.3, 0.9], [0.7, 0.4, -0.2, 0.85], [-2.25, -0.4, 0, 0.55], [2.3, -0.4, 0, 0.6]]) {
    g.add(ball(s * (0.92 + r() * 0.16), m, x, y, z, 1, 0.82, 0.9));
  }
  return g;
}

function makeMoon() {
  const s = new THREE.Shape();
  s.absarc(0, 0, 2, PI * 0.32, PI * 1.68, false);
  s.bezierCurveTo(-0.5, -1.4, -0.5, 1.4, 2 * Math.cos(PI * 0.32), 2 * Math.sin(PI * 0.32));
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.35, bevelEnabled: true, bevelSize: 0.22, bevelThickness: 0.3, bevelSegments: 8, curveSegments: 40 });
  const g = group(mesh(geo, mat('#ffe680', { emissive: '#d99b20', emissiveIntensity: 0.55, roughness: 0.5 }), 0, 0, 0, false));
  const ink = flat('#7a4a2a');
  g.add(tube([V(-1.25, 0.45, 0.7), V(-0.95, 0.68, 0.72), V(-0.65, 0.45, 0.7)], 0.07, ink));
  g.add(tube([V(-1.15, -0.45, 0.7), V(-0.75, -0.72, 0.72), V(-0.35, -0.6, 0.7)], 0.08, ink));
  g.add(ball(0.22, flat('#ff9d86'), -1.35, -0.12, 0.6, 1.2, 0.75, 0.3));
  const cap = mesh(new THREE.ConeGeometry(0.62, 1.7, 24), mat('#ff5d8f'), 0.45, 2.15, 0.15, false);
  cap.rotation.z = -0.75;
  g.add(cap, ball(0.28, mat('#ffffff'), 1.12, 2.75, 0.15));
  const halo = glow('#ffe9a0', 9, 0.4);
  halo.position.z = -1;
  g.add(halo);
  return g;
}

function makeSun() {
  const g = group(ball(1.7, mat('#ffd93b', { emissive: '#ffb300', emissiveIntensity: 0.75 }), 0, 0, 0, 1, 1, 0.6));
  const ink = flat('#7a3a12');
  for (const s of [-1, 1]) {
    g.add(ball(0.17, ink, s * 0.55, 0.3, 1.02, 1, 1.3, 0.5));
    g.add(ball(0.22, flat('#ff8a65'), s * 0.95, -0.2, 0.9, 1.2, 0.75, 0.3));
  }
  g.add(tube([V(-0.6, -0.35, 1.02), V(0, -0.75, 1.05), V(0.6, -0.35, 1.02)], 0.1, ink));
  const rays = group();
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * PI * 2;
    const ray = capsule(0.16, 0.6, mat('#ffc21f', { emissive: '#e68a00', emissiveIntensity: 0.6 }), Math.cos(a) * 2.45, Math.sin(a) * 2.45, -0.2);
    ray.rotation.z = a - PI / 2;
    rays.add(ray);
  }
  g.add(rays, glow('#ffe680', 10, 0.35));
  g.userData.rays = rays;
  return g;
}

function makeDiamond() {
  const g = group();
  const facets = (geo) => {
    geo = geo.toNonIndexed();
    geo.computeVertexNormals();
    const n = geo.attributes.position.count, colors = new Float32Array(n * 3), c = new THREE.Color();
    const palette = ['#7ff3ff', '#c9fbff', '#4fc3ff', '#a9b8ff', '#ffc4f4'];
    for (let i = 0; i < n; i += 3) {
      c.set(palette[(i / 3) % palette.length]);
      for (let k = 0; k < 3; k++) c.toArray(colors, (i + k) * 3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return geo;
  };
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.12, metalness: 0.35, emissive: '#2a6fa8', emissiveIntensity: 0.65 });
  g.add(mesh(facets(new THREE.CylinderGeometry(1.15, 1.8, 0.75, 10)), m, 0, 0.375, 0, false));
  const tip = mesh(facets(new THREE.ConeGeometry(1.8, 2.1, 10)), m, 0, -1.05, 0, false);
  tip.rotation.x = PI;
  g.add(tip);
  return g;
}

export function makeWorld() {
  const scene = new THREE.Group();
  const r = rng(12);
  const sky = makeSky();
  scene.add(sky.mesh);

  const ground = new THREE.PlaneGeometry(240, 240, 160, 160);
  ground.rotateX(-PI / 2);
  const pos = ground.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setY(i, groundY(pos.getX(i), pos.getZ(i)));
  ground.computeVertexNormals();
  scene.add(mesh(ground, mat('#57c94f', { roughness: 0.9, rim: 0 })));
  const path = mesh(new THREE.CircleGeometry(5.2, 64), mat('#8fe25f', { roughness: 0.9, rim: 0 }), 0, 0.01, 0.5, false);
  path.rotation.x = -PI / 2;
  path.receiveShadow = true;
  scene.add(path);
  for (const [x, z, s, c] of [[-48, -70, 26, '#3fae6a'], [2, -95, 34, '#2f9a78'], [50, -75, 28, '#46b85f'], [-85, -40, 24, '#2f9a78'], [85, -35, 24, '#3fae6a']]) {
    scene.add(ball(s, mat(c, { roughness: 0.95, rim: 0 }), x, -s * 0.62, z, 1.25, 1, 1, 48));
  }

  const leaves = ['#2fbf71', '#59d36a', '#22a58a', '#8bd346'];
  [[-11, -6], [11.5, -7], [-15, -15], [16, -16], [-8, -17], [21, -4], [-20, -2], [7, -22], [-25, -20], [27, -22]].forEach(([x, z], i) => {
    const t = tree(r, leaves[i % leaves.length]);
    t.position.set(x, groundY(x, z) - 0.1, z);
    t.scale.setScalar(0.9 + r() * 0.6);
    scene.add(t);
  });
  [[-6.8, -9, '#ffb3c7', '#e8485f', 0.35], [8, -12, '#aee1ff', '#7256d9', -0.3], [-18, -25, '#fff0a8', '#ff7b42', 0.2], [2, -30, '#c8ffd4', '#e8485f', 0]].forEach(([x, z, wall, roof, a]) => {
    const h = house(wall, roof);
    h.position.set(x, groundY(x, z), z);
    h.rotation.y = a;
    scene.add(h);
  });
  const petals = ['#ff6fa5', '#ffd23f', '#ff8a3d', '#b985ff', '#ffffff'];
  const flowers = [];
  for (let i = 0; i < 170; i++) {
    const a = r() * PI * 2, d = 4.6 + r() * 14, x = Math.cos(a) * d, z = Math.sin(a) * d * 0.8 - 1;
    if (z > 5 && Math.abs(x) < 6) continue;
    const f = group(capsule(0.03, 0.3, mat('#2e9e4a'), 0, 0.18, 0));
    const m = mat(petals[i % petals.length], { emissive: petals[i % petals.length], emissiveIntensity: 0.18 });
    for (let k = 0; k < 5; k++) f.add(ball(0.11, m, Math.cos(k * 1.257) * 0.13, 0.42, Math.sin(k * 1.257) * 0.13, 1, 0.5, 1, 10));
    f.add(ball(0.08, mat('#ffb000'), 0, 0.46, 0, 1, 1, 1, 10));
    f.position.set(x, groundY(x, z), z);
    f.scale.setScalar(0.8 + r() * 0.6);
    flowers.push(f);
    scene.add(f);
  }
  for (const [x, z, s] of [[-5.6, -2.5, 1], [5.9, -3.2, 1.25], [-7.5, 1, 0.7], [7.2, 0.5, 0.8]]) {
    const cap = mesh(new THREE.SphereGeometry(0.7, 32, 16, 0, PI * 2, 0, PI / 2), mat('#ff4f5e'), 0, 0.7, 0);
    const shroom = group(capsule(0.22, 0.5, mat('#fff1d6'), 0, 0.4, 0), cap);
    for (const [a, b] of [[0, 0.45], [1.3, 0.9], [-1.2, 0.85], [0.3, 1.15]]) {
      shroom.add(ball(0.11, mat('#ffffff'), Math.sin(a) * Math.sin(b) * 0.69, 0.7 + Math.cos(b) * 0.69, Math.cos(a) * Math.sin(b) * 0.69));
    }
    shroom.position.set(x, 0, z);
    shroom.scale.setScalar(s);
    scene.add(shroom);
  }

  const starMat = mat('#ffef8a', { emissive: '#ffc526', emissiveIntensity: 0.95 });
  const smallStar = starGeometry(0.34, 0.1, 0.06);
  const stars = [];
  for (let i = 0; i < 130; i++) {
    const o = group(mesh(smallStar, starMat, 0, 0, 0, false));
    if (i % 3 === 0) o.add(glow('#ffe680', 1.8, 0.55));
    const near = i < 30;
    o.position.set((r() - 0.5) * (near ? 34 : 110), near ? 6.5 + r() * 9 : 9 + r() * 40, near ? -12 - r() * 8 : -28 - r() * 35);
    o.userData = { phase: r() * 7, size: near ? 0.55 + r() * 0.65 : 0.7 + r() };
    scene.add(o);
    stars.push(o);
  }
  const moon = makeMoon();
  const sun = makeSun();
  sun.visible = false;
  scene.add(moon, sun);

  const cloudMat = mat('#f4eaff', { roughness: 1, emissive: '#8b7bd8', emissiveIntensity: 0.28, rim: 0.45, rimColor: '#ffc9ee' });
  const clouds = [[-20, 13, -30, 1.3], [17, 17, -36, 1.6], [-7, 22, -45, 1.8], [30, 10, -28, 1.1]].map(([x, y, z, s]) => {
    const c = cloud(r, cloudMat);
    c.position.set(x, y, z);
    c.scale.setScalar(s);
    c.userData.x = x;
    scene.add(c);
    return c;
  });
  const ride = cloud(r, cloudMat);
  ride.scale.set(1.35, 1.05, 1.35);
  scene.add(ride);
  const diamond = makeDiamond();
  diamond.add(glow('#9ff0ff', 8.5, 0.55));
  const sparkles = Array.from({ length: 9 }, (_, i) => {
    const s = glow('#ffffff', 1, 0.95);
    s.userData.a = i / 9 * PI * 2;
    diamond.add(s);
    return s;
  });
  scene.add(diamond);

  const flies = Array.from({ length: 34 }, () => {
    const f = group(ball(0.04, flat('#fff6a0'), 0, 0, 0, 1, 1, 1, 6), glow('#fff27a', 0.55, 0.7));
    f.userData = [(r() - 0.5) * 18, 0.6 + r() * 4.5, -2.5 - r() * 7, r() * 7];
    scene.add(f);
    return f;
  });

  return {
    scene, sky, sun, moon, ride, diamond,
    clearFlowers(radius, z) {
      flowers.forEach(f => { f.visible = Math.hypot(f.position.x, f.position.z - z) > radius; });
    },
    setDay(day) {
      stars.forEach(s => { s.visible = !day; });
      flies.forEach(f => { f.visible = !day; });
      moon.visible = !day;
      sun.visible = day;
    },
    tick(t, beat) {
      stars.forEach(s => {
        const { phase, size } = s.userData;
        const pulse = 0.8 + 0.22 * Math.sin(t * 3.5 + phase) + 0.12 * Math.max(0, Math.cos(t / beat * PI * 2));
        s.scale.setScalar(size * pulse);
        s.rotation.z = Math.sin(t * 1.3 + phase) * 0.3;
      });
      clouds.forEach((c, i) => { c.position.x = c.userData.x + Math.sin(t * 0.15 + i) * 3; });
      flies.forEach(f => {
        const [x, y, z, p] = f.userData;
        f.position.set(x + Math.sin(t * 0.7 + p) * 0.8, y + Math.sin(t * 1.1 + p * 2) * 0.5, z + Math.cos(t * 0.6 + p) * 0.6);
      });
      sun.userData.rays.rotation.z = t * 0.35;
      diamond.rotation.y = t * 1.2;
      sparkles.forEach((s, i) => {
        const a = s.userData.a - t * 1.2;
        s.position.set(Math.cos(a) * 2.7, Math.sin(a * 2 + t) * 1.5, Math.sin(a) * 2.7);
        s.scale.setScalar(1.1 * Math.max(0.05, Math.sin(t * 5 + i * 1.9)));
      });
    },
  };
}
