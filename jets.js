/*
 * ASCENT · Jet Run
 * Arcade 3D flight: fighter jets, special jets and a rocket. Ring Run, Free Flight and Space Launch.
 * Three.js is vendored in vendor/three (MIT licence, see LICENSE-three.txt).
 */
import * as THREE from './vendor/three/three.module.min.js';

const BEST_KEY = 'ascent-jets-best-v2';
const RUN_RINGS = 20;
const FREE_SECONDS = 120;
const RING_R = 14;
const WORLD_HALF = 1100;
const SPACE_ALT = 1300;
const TERRAIN = 2400;

const JETS = [
  { id: 'fa18', name: 'F/A-18 Super Hornet', role: 'Carrier multirole', kind: 'std', color: 0x9aa3ad, accent: 0x3a4a63,
    maxSpeed: 170, minSpeed: 38, accel: 58, pitchRate: 1.25, rollRate: 2.2, yawGain: 1.1,
    shape: { len: 13, rad: 0.85, span: 5.6, chord: 5.2, sweep: 2.4, tail: 'twin', tailH: 2.6, nozzles: 2 } },
  { id: 'f16', name: 'F-16 Fighting Falcon', role: 'Agile fighter', kind: 'std', color: 0xb9bec4, accent: 0x52627a,
    maxSpeed: 175, minSpeed: 36, accel: 60, pitchRate: 1.45, rollRate: 2.6, yawGain: 1.2,
    shape: { len: 11.5, rad: 0.7, span: 5.0, chord: 4.4, sweep: 1.6, tail: 'single', tailH: 2.6, nozzles: 1 } },
  { id: 'f22', name: 'F-22 Raptor', role: 'Stealth air dominance', kind: 'std', color: 0x4b5260, accent: 0x2a303b,
    maxSpeed: 200, minSpeed: 40, accel: 64, pitchRate: 1.2, rollRate: 2.0, yawGain: 1.0,
    shape: { len: 14, rad: 1.0, span: 6.2, chord: 6.0, sweep: 3.0, tail: 'twin', tailH: 2.9, nozzles: 2 } },
  { id: 'f35', name: 'F-35 Lightning II', role: 'Stealth multirole', kind: 'std', color: 0x6f7f91, accent: 0x2c3b4d,
    maxSpeed: 185, minSpeed: 38, accel: 58, pitchRate: 1.3, rollRate: 2.3, yawGain: 1.05,
    shape: { len: 12.5, rad: 0.9, span: 6.4, chord: 5.0, sweep: 2.8, tail: 'twin-small', tailH: 2.0, nozzles: 1 } },
  { id: 'tb', name: 'T·B Phantom', role: 'Special · signature livery', kind: 'std', special: true, decal: true,
    color: 0x1d2330, accent: 0xd4af37, maxSpeed: 195, minSpeed: 40, accel: 62, pitchRate: 1.3, rollRate: 2.3, yawGain: 1.05,
    shape: { len: 13.5, rad: 0.95, span: 6.0, chord: 5.6, sweep: 2.8, tail: 'twin', tailH: 2.8, nozzles: 2 } },
  { id: 'nova', name: 'Nova X', role: 'Special · experimental delta', kind: 'delta', special: true,
    color: 0x2b3442, accent: 0x37f0ff, maxSpeed: 215, minSpeed: 45, accel: 70, pitchRate: 1.35, rollRate: 2.4, yawGain: 1.0,
    shape: { len: 11, rad: 0.7, span: 7.5 } },
  { id: 'rocket', name: 'Sprint Rocket', role: 'Space-capable · fastest', kind: 'rocket', color: 0xe9edf2, accent: 0xff6677,
    maxSpeed: 240, minSpeed: 60, accel: 90, pitchRate: 0.9, rollRate: 1.6, yawGain: 0.7,
    shape: { len: 9, rad: 0.6 } },
];

const PLANET_DEFS = [
  { id: 'moon', name: 'the Moon', pos: [2600, 1500, 900], r: 260, kind: 'moon' },
  { id: 'mars', name: 'Mars', pos: [7200, 2600, -2400], r: 380, kind: 'mars' },
  { id: 'jupiter', name: 'Jupiter', pos: [15000, 2200, 5200], r: 1200, kind: 'jupiter' },
];

// ---------- world ----------
function groundH(x, z) {
  return 14 * Math.sin(x * 0.0045 + 1.3) * Math.cos(z * 0.0052)
    + 7 * Math.sin(x * 0.013 - z * 0.009 + 0.4)
    + 3.2 * Math.cos(z * 0.031 + x * 0.017)
    - 1;
}
function surfaceY(x, z) { return Math.max(groundH(x, z), 0); }
function biomeAt(x, z) {
  return Math.sin(x * 0.0017 + 0.7) * Math.cos(z * 0.0021 - 0.3) + 0.5 * Math.sin(x * 0.0049 + z * 0.0036);
}
function regionName(x, z) {
  const h = groundH(x, z);
  if (h < 0.5) return 'OPEN SEA';
  if (h > 24) return 'ATLAS-STYLE MOUNTAINS';
  return biomeAt(x, z) > 0.25 ? 'SAHARA · MOROCCO-STYLE' : 'GREEN PLAINS';
}

// ---------- helpers ----------
const UP = new THREE.Vector3(0, 1, 0);
const Z_AXIS = new THREE.Vector3(0, 0, 1);
const X_AXIS = new THREE.Vector3(1, 0, 0);
const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3();
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const axisQuat = (axis, angle) => new THREE.Quaternion().setFromAxisAngle(axis, angle);
const hash = (x, z) => { const s = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return s - Math.floor(s); };

function mulberry32(seed) {
  return function () {
    seed |= 0; seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

// The pilot's right wing in world space (body axis, follows roll). Nose is local +Z, right wing is -X.
function bodyRight(q, out) { return out.set(-1, 0, 0).applyQuaternion(q).normalize(); }
function quatFacing(dir) { return new THREE.Quaternion().setFromUnitVectors(Z_AXIS, dir.clone().normalize()); }

function loadBest() { try { return JSON.parse(localStorage.getItem(BEST_KEY)) || {}; } catch (e) { return {}; } }
function saveBest(b) { try { localStorage.setItem(BEST_KEY, JSON.stringify(b)); } catch (e) {} }

// ---------- renderer / scene ----------
const stage = document.getElementById('stage');
let renderer = null;
try {
  renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', logarithmicDepthBuffer: true });
} catch (e) { renderer = null; }
if (!renderer) {
  document.getElementById('webglNotice').classList.remove('hidden');
  throw new Error('WebGL unavailable');
}
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.setClearColor(0x000006, 1);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xbfd9ef, 500, 2000);
const camera = new THREE.PerspectiveCamera(65, window.innerWidth / window.innerHeight, 0.5, 90000);

// Adaptive resolution: lower the pixel ratio when frames are slow, raise it when there is headroom.
let quality = 1;
const basePixelRatio = () => Math.min(window.devicePixelRatio || 1, 1.75);
function applySize() {
  renderer.setPixelRatio(basePixelRatio() * quality);
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
}
let frameAcc = 0, frameN = 0;
function adaptQuality(rawDt) {
  frameAcc += rawDt; frameN++;
  if (frameN < 60) return;
  const avg = frameAcc / frameN;
  frameAcc = 0; frameN = 0;
  let q = quality;
  if (avg > 1 / 42 && quality > 0.5) q = Math.max(0.5, quality - 0.1);
  else if (avg < 1 / 58 && quality < 1) q = Math.min(1, quality + 0.1);
  if (q !== quality) { quality = q; applySize(); }
}

// Sky dome (hidden in space)
const skyMesh = (() => {
  const geo = new THREE.SphereGeometry(4000, 40, 20);
  const cols = new Float32Array(geo.attributes.position.count * 3);
  const top = new THREE.Color(0x1a4f8f), mid = new THREE.Color(0x7fb6e6), low = new THREE.Color(0xd6ebfb);
  const c = new THREE.Color();
  for (let i = 0; i < geo.attributes.position.count; i++) {
    const y = geo.attributes.position.getY(i) / 4000;
    if (y > 0) c.copy(mid).lerp(top, Math.min(1, y * 1.7));
    else c.copy(mid).lerp(low, Math.min(1, -y * 5));
    cols.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }));
  scene.add(m);
  return m;
})();

// Sun glow sprite
{
  const cv = document.createElement('canvas'); cv.width = cv.height = 256;
  const ctx = cv.getContext('2d');
  const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  g.addColorStop(0, 'rgba(255,250,230,1)'); g.addColorStop(0.2, 'rgba(255,236,190,0.9)'); g.addColorStop(0.5, 'rgba(255,220,160,0.25)'); g.addColorStop(1, 'rgba(255,220,160,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  sprite.scale.set(2600, 2600, 1);
  sprite.position.set(300, 500, 200).normalize().multiplyScalar(30000);
  scene.add(sprite);
}

// Stars (visible in space)
const stars = (() => {
  const rng = mulberry32(99);
  const n = 4000, p = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const u = rng() * 2 - 1, t = rng() * Math.PI * 2, s = Math.sqrt(1 - u * u);
    const r = 45000;
    p[i * 3] = r * s * Math.cos(t); p[i * 3 + 1] = r * u; p[i * 3 + 2] = r * s * Math.sin(t);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const m = new THREE.PointsMaterial({ color: 0xffffff, size: 90, sizeAttenuation: true, transparent: true, opacity: 0, depthWrite: false, fog: false });
  const pts = new THREE.Points(g, m);
  pts.frustumCulled = false;
  scene.add(pts);
  return pts;
})();

scene.add(new THREE.HemisphereLight(0xdcefff, 0x3b5a2a, 1.0));
const sun = new THREE.DirectionalLight(0xfff4e0, 2.0);
sun.position.set(300, 500, 200);
scene.add(sun);

// ---------- terrain: Sahara / Morocco-style desert, green plains, Atlas-style mountains, sea ----------
let terrainMesh = null;
{
  const tg = new THREE.PlaneGeometry(TERRAIN, TERRAIN, 200, 200);
  tg.rotateX(-Math.PI / 2);
  const pos = tg.attributes.position;
  const cols = new Float32Array(pos.count * 3);
  const C = {
    deep: new THREE.Color(0x14496f), water: new THREE.Color(0x2a7fb0), beach: new THREE.Color(0xe2d19a),
    sand: new THREE.Color(0xdcb873), sandDark: new THREE.Color(0xc39d5a),
    green: new THREE.Color(0x73a24a), greenDark: new THREE.Color(0x4f7d35),
    rock: new THREE.Color(0x857a6b), snow: new THREE.Color(0xf3f6fa),
  };
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i), h = groundH(x, z);
    pos.setY(i, h);
    const jitter = 0.96 + 0.08 * hash(x, z);
    if (h < -4) c.copy(C.deep);
    else if (h < 0) c.copy(C.water);
    else if (h < 1.2) c.copy(C.beach);
    else if (h > 30) c.copy(C.snow);
    else if (h > 21) c.copy(C.rock);
    else if (biomeAt(x, z) > 0.25) {
      c.copy(C.sand).lerp(C.sandDark, 0.5 + 0.5 * Math.sin(x * 0.07 + z * 0.045));   // dune ripples
    } else {
      c.copy(C.green).lerp(C.greenDark, 0.5 + 0.5 * Math.sin(x * 0.03) * Math.cos(z * 0.027));
    }
    c.multiplyScalar(jitter);
    cols.set([c.r, c.g, c.b], i * 3);
  }
  tg.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  tg.computeVertexNormals();
  terrainMesh = new THREE.Mesh(tg, new THREE.MeshLambertMaterial({ vertexColors: true }));
  scene.add(terrainMesh);

  const sea = new THREE.PlaneGeometry(TERRAIN, TERRAIN);
  sea.rotateX(-Math.PI / 2);
  const seaMesh = new THREE.Mesh(sea, new THREE.MeshStandardMaterial({ color: 0x1f6fa0, roughness: 0.25, metalness: 0.1, transparent: true, opacity: 0.9 }));
  seaMesh.position.y = 0.05;
  scene.add(seaMesh);
}

// Trees on the green plains (one draw call)
{
  const rng = mulberry32(21);
  const foliage = new THREE.ConeGeometry(2.6, 9, 7);
  foliage.translate(0, 4.5, 0);
  const max = 1400;
  const trees = new THREE.InstancedMesh(foliage, new THREE.MeshLambertMaterial({ color: 0xffffff }), max);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), col = new THREE.Color();
  let n = 0;
  for (let tries = 0; tries < 12000 && n < max; tries++) {
    const x = (rng() * 2 - 1) * WORLD_HALF, z = (rng() * 2 - 1) * WORLD_HALF;
    const h = groundH(x, z);
    if (h < 2.5 || h > 14 || biomeAt(x, z) > 0.1) continue;
    p.set(x, h, z);
    q.setFromAxisAngle(UP, rng() * Math.PI * 2);
    const sc = 0.7 + rng() * 0.7;
    s.set(sc, sc * (0.8 + rng() * 0.5), sc);
    m.compose(p, q, s);
    trees.setMatrixAt(n, m);
    col.setHSL(0.25 + rng() * 0.06, 0.45, 0.22 + rng() * 0.14);
    trees.setColorAt(n, col);
    n++;
  }
  trees.count = n;
  trees.instanceMatrix.needsUpdate = true;
  if (trees.instanceColor) trees.instanceColor.needsUpdate = true;
  scene.add(trees);
}

// Clouds (one draw call)
{
  const rng = mulberry32(7);
  const puffs = 60 * 6;
  const cloud = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 }), puffs);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
  let k = 0;
  for (let c = 0; c < 60; c++) {
    const cx = (rng() - 0.5) * 2200, cy = 130 + rng() * 120, cz = (rng() - 0.5) * 2200;
    for (let j = 0; j < 6; j++) {
      p.set(cx + (rng() - 0.5) * 60, cy + (rng() - 0.5) * 8, cz + (rng() - 0.5) * 30);
      const r = 14 + rng() * 14;
      s.set(r, r * 0.6, r);
      m.compose(p, q, s);
      cloud.setMatrixAt(k++, m);
    }
  }
  cloud.frustumCulled = false;
  scene.add(cloud);
}

// Find a spot that matches a rule, searching outward from a point
function findSpot(pred, cx, cz) {
  for (let r = 0; r < 1000; r += 25) {
    for (let a = 0; a < 16; a++) {
      const x = cx + Math.cos(a * Math.PI / 8) * r, z = cz + Math.sin(a * Math.PI / 8) * r;
      if (Math.abs(x) > WORLD_HALF - 200 || Math.abs(z) > WORLD_HALF - 200) continue;
      if (pred(x, z, groundH(x, z))) return { x, z };
    }
  }
  return { x: cx, z: cz };
}

// Materials for landmarks
const stoneMat = new THREE.MeshStandardMaterial({ color: 0xd9b57a, roughness: 0.9, metalness: 0 });
const ironMat = new THREE.MeshStandardMaterial({ color: 0x5b4a3a, roughness: 0.6, metalness: 0.4 });

// Eiffel Tower (stylised lattice)
function beam(a, b, r1, r2, mat) {
  const d = new THREE.Vector3().subVectors(b, a);
  const len = d.length();
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r2, r1, len, 5), mat);
  m.position.copy(a).add(b).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(UP, d.normalize());
  return m;
}
function buildEiffel() {
  const g = new THREE.Group();
  const H = 330, base = 60, top = 3;
  const corners = (w, y) => [[w, y, w], [-w, y, w], [-w, y, -w], [w, y, -w]].map(a => new THREE.Vector3(...a));
  // four legs
  for (const c of corners(base, 0)) {
    const tip = new THREE.Vector3(c.x * top / base, H, c.z * top / base);
    g.add(beam(c, tip, 1.2, 0.5, ironMat));
  }
  // platforms: square frames at several heights
  for (const h of [45, 120, 200, 270]) {
    const w = base + (top - base) * (h / H);
    const cs = corners(w, h);
    for (let i = 0; i < 4; i++) g.add(beam(cs[i], cs[(i + 1) % 4], 0.6, 0.6, ironMat));
    // diagonal bracing on each face
    if (h > 45) {
      const prevW = base + (top - base) * ((h - 40) / H);
      const pc = corners(prevW, h - 40);
      for (let i = 0; i < 4; i++) g.add(beam(pc[i], cs[(i + 1) % 4], 0.35, 0.35, ironMat));
    }
  }
  // observation deck and spire
  const deck = new THREE.Mesh(new THREE.CylinderGeometry(9, 9, 2.5, 16), ironMat);
  deck.position.y = 200;
  g.add(deck);
  const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 1.4, 60, 8), ironMat);
  spire.position.y = H + 30;
  g.add(spire);
  return g;
}

// Giza-style pyramids
function buildPyramids() {
  const g = new THREE.Group();
  const defs = [[0, 0, 70, 62], [120, 60, 52, 46], [-80, 110, 40, 36]];
  for (const [x, z, half, h] of defs) {
    const pyr = new THREE.Mesh(new THREE.ConeGeometry(half * Math.SQRT2, h, 4), stoneMat);
    pyr.rotation.y = Math.PI / 4;
    pyr.position.set(x, h / 2, z);
    g.add(pyr);
  }
  return g;
}

// Landmarks: place the Eiffel Tower on green land and the pyramids in the desert
{
  const eiffelSpot = findSpot((x, z, h) => h > 2.5 && h < 9 && biomeAt(x, z) < 0, -300, -300);
  const eiffel = buildEiffel();
  eiffel.position.set(eiffelSpot.x, groundH(eiffelSpot.x, eiffelSpot.z), eiffelSpot.z);
  scene.add(eiffel);
  const pyrSpot = findSpot((x, z, h) => h > 3 && h < 12 && biomeAt(x, z) > 0.4, 300, 250);
  const pyr = buildPyramids();
  pyr.position.set(pyrSpot.x, groundH(pyrSpot.x, pyrSpot.z), pyrSpot.z);
  scene.add(pyr);
  window.__ascentLandmarks = { eiffel: eiffelSpot, pyramids: pyrSpot };
}

// ---------- planets (space destinations) ----------
function planetTexture(kind) {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 256;
  const ctx = cv.getContext('2d');
  const rng = mulberry32(kind.length * 977 + kind.charCodeAt(0));
  if (kind === 'moon') {
    ctx.fillStyle = '#9d9d9d'; ctx.fillRect(0, 0, 512, 256);
    for (let i = 0; i < 500; i++) {
      const x = rng() * 512, y = rng() * 256, r = 1 + rng() * 14;
      ctx.fillStyle = `rgba(60,60,64,${0.15 + rng() * 0.25})`; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = `rgba(230,230,230,${0.08 + rng() * 0.1})`; ctx.beginPath(); ctx.arc(x + r * 0.3, y - r * 0.3, r * 0.8, 0, Math.PI * 2); ctx.fill();
    }
  } else if (kind === 'mars') {
    const g = ctx.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, '#c86a3a'); g.addColorStop(0.5, '#b5552c'); g.addColorStop(1, '#9a4623');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 512, 256);
    for (let i = 0; i < 140; i++) {
      ctx.fillStyle = `rgba(90,40,25,${0.12 + rng() * 0.2})`;
      ctx.beginPath(); ctx.ellipse(rng() * 512, rng() * 256, 10 + rng() * 40, 6 + rng() * 18, rng() * 3, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#f5efe8'; ctx.fillRect(0, 0, 512, 10); ctx.fillRect(0, 246, 512, 10);
  } else {
    const cols = ['#d9b08c', '#b57f54', '#efe2cf', '#a0643e', '#e6cdb0', '#8c5638'];
    for (let y = 0; y < 256;) {
      const h = 6 + rng() * 14;
      ctx.fillStyle = cols[Math.floor(rng() * cols.length)];
      ctx.fillRect(0, y, 512, h); y += h;
    }
    ctx.fillStyle = 'rgba(200,80,50,0.9)';
    ctx.beginPath(); ctx.ellipse(340, 150, 42, 20, 0, 0, Math.PI * 2); ctx.fill();
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
const planets = PLANET_DEFS.map(def => {
  const mat = new THREE.MeshStandardMaterial({ map: planetTexture(def.kind), roughness: 0.85, metalness: 0 });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(def.r, 48, 32), mat);
  mesh.position.set(...def.pos);
  scene.add(mesh);
  return { id: def.id, name: def.name, r: def.r, c: mesh.position, mesh };
});

// ---------- jets ----------
function letterDecal(letter, color, size) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 256;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = color; ctx.font = '900 220px Arial, Helvetica, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(letter, 128, 140);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, side: THREE.DoubleSide });
  return new THREE.Mesh(new THREE.PlaneGeometry(size, size), mat);
}

function addNavLights(g, x, y, z, navs) {
  const red = new THREE.MeshBasicMaterial({ color: 0xff3344 });
  const green = new THREE.MeshBasicMaterial({ color: 0x33ff77 });
  const a = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), red); a.position.set(-x, y, z);
  const b = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), green); b.position.set(x, y, z);
  g.add(a, b);
  navs.push(red, green);
}

function buildJet(spec) {
  const s = spec.shape;
  const g = new THREE.Group();
  const navs = [];
  const body = new THREE.MeshStandardMaterial({ color: spec.color, metalness: 0.45, roughness: 0.35, side: THREE.DoubleSide });
  const accent = new THREE.MeshStandardMaterial({ color: spec.accent, metalness: 0.3, roughness: 0.45, side: THREE.DoubleSide, emissive: spec.kind === 'delta' ? spec.accent : 0x000000, emissiveIntensity: spec.kind === 'delta' ? 0.25 : 0 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x14161b, metalness: 0.6, roughness: 0.5 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x0b2a48, metalness: 0.9, roughness: 0.05, emissive: 0x06182c });
  const L = s.len, R = s.rad;

  if (spec.kind === 'rocket') {
    const profile = [[0.01, -L / 2], [R * 0.95, -L / 2 + 0.2], [R, -L * 0.15], [R, L * 0.2], [R * 0.9, L * 0.3], [R * 0.45, L * 0.42], [0.01, L / 2]];
    const fus = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 32);
    fus.rotateX(Math.PI / 2);
    g.add(new THREE.Mesh(fus, accent));
    const band = new THREE.Mesh(new THREE.CylinderGeometry(R * 1.01, R * 1.01, 0.4, 24), dark);
    band.rotation.x = Math.PI / 2; band.position.z = L * 0.05; g.add(band);
    const winMat = new THREE.MeshBasicMaterial({ color: 0x9ff3ff });
    const win = new THREE.Mesh(new THREE.SphereGeometry(R * 0.32, 12, 8), winMat);
    win.scale.set(1, 1, 0.8); win.position.set(0, R * 0.25, L * 0.36); g.add(win);
    const finShape = new THREE.Shape();
    finShape.moveTo(0.7 * R, 0); finShape.lineTo(-R * 1.6, 0); finShape.lineTo(-R * 1.9, R * 2.2); finShape.lineTo(-R * 0.9, R * 1.8); finShape.lineTo(0.2 * R, R * 0.5);
    const finGeo = new THREE.ShapeGeometry(finShape);
    finGeo.applyMatrix4(new THREE.Matrix4().makeBasis(Z_AXIS, UP, X_AXIS));
    for (let k = 0; k < 4; k++) {
      const f = new THREE.Mesh(finGeo, accent);
      f.rotation.z = k * Math.PI / 2; f.position.set(0, 0, -L * 0.3); g.add(f);
    }
    const exhaust = new THREE.Group();
    const flame = new THREE.Mesh(flameGeometry(R * 0.9, 5.0), flameMaterial());
    flame.position.set(0, 0, -L / 2 - 0.2);
    exhaust.add(flame);
    g.add(exhaust);
    g.userData = { exhaust, navs };
    return g;
  }

  if (spec.kind === 'delta') {
    const shape = new THREE.Shape();
    shape.moveTo(0, L * 0.5); shape.lineTo(s.span, -L * 0.42); shape.lineTo(s.span * 0.82, -L * 0.5);
    shape.lineTo(0, -L * 0.22); shape.lineTo(-s.span * 0.82, -L * 0.5); shape.lineTo(-s.span, -L * 0.42); shape.closePath();
    const geo = new THREE.ShapeGeometry(shape);
    geo.rotateX(Math.PI / 2);
    g.add(new THREE.Mesh(geo, dark));
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 1), new THREE.LineBasicMaterial({ color: spec.accent }));
    edges.position.y = 0.03;
    g.add(edges);
    const profile = [[0.01, -L / 2], [R * 0.9, -L * 0.2], [R, 0], [R * 0.85, L * 0.3], [R * 0.4, L * 0.44], [0.01, L / 2]];
    const fus = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 28);
    fus.rotateX(Math.PI / 2);
    fus.scale(1, 0.55, 1);
    g.add(new THREE.Mesh(fus, body));
    const canopy = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), glass);
    canopy.scale.set(R * 0.55, R * 0.42, L * 0.16); canopy.position.set(0, R * 0.35, L * 0.2);
    g.add(canopy);
    addNavLights(g, s.span * 0.98, 0.05, -L * 0.42, navs);
    const exhaust = new THREE.Group();
    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.36, R * 0.42, 0.7, 14), dark);
    nozzle.rotation.x = Math.PI / 2; nozzle.position.set(0, 0, -L / 2 - 0.1); g.add(nozzle);
    const flame = new THREE.Mesh(flameGeometry(R * 0.5, 3.6), flameMaterial());
    flame.position.set(0, 0, -L / 2 - 0.5);
    exhaust.add(flame);
    g.add(exhaust);
    g.userData = { exhaust, navs };
    return g;
  }

  // Standard twin-or-single jet
  let profile;
  profile = [[0.01, -L / 2], [R * 0.85, -L / 2 + 0.3], [R, -L * 0.22], [R * 1.05, 0], [R * 0.92, L * 0.22], [R * 0.6, L * 0.36], [R * 0.2, L * 0.46], [0.01, L / 2]];
  const fus = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 28);
  fus.rotateX(Math.PI / 2);
  g.add(new THREE.Mesh(fus, body));
  // Air intakes on the flanks
  for (const side of [-1, 1]) {
    const intake = new THREE.Mesh(new THREE.BoxGeometry(R * 0.5, R * 0.7, L * 0.22), dark);
    intake.position.set(side * R * 0.86, -R * 0.12, L * 0.04);
    g.add(intake);
  }
  // Canopy
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), glass);
  canopy.scale.set(R * 0.62, R * 0.55, L * 0.17);
  canopy.position.set(0, R * 0.62, L * 0.18);
  g.add(canopy);
  // Accent stripe along the spine
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(R * 0.18, 0.05, L * 0.55), accent);
  stripe.position.set(0, R * 0.98, -L * 0.02);
  g.add(stripe);

  // Wings (flat planform in XZ, mirrored)
  const c = s.chord, sw = s.sweep, span = s.span;
  const wingShape = new THREE.Shape();
  const zLE = c * 0.55, zTE = -c * 0.45, tipC = c * 0.35;
  wingShape.moveTo(R * 0.6, zLE); wingShape.lineTo(span, zLE - sw); wingShape.lineTo(span, zLE - sw - tipC); wingShape.lineTo(R * 0.6, zTE); wingShape.closePath();
  const wingGeo = new THREE.ShapeGeometry(wingShape);
  wingGeo.rotateX(Math.PI / 2);
  const wingY = -R * 0.12, wingZ = -L * 0.06;
  const wingL = new THREE.Mesh(wingGeo, body), wingR = new THREE.Mesh(wingGeo, body);
  wingR.scale.x = -1;
  wingL.position.set(0, wingY, wingZ); wingR.position.set(0, wingY, wingZ);
  g.add(wingL, wingR);
  addNavLights(g, span * 0.98, wingY + 0.05, wingZ + zLE - sw - tipC * 0.5, navs);

  // Tails
  const t = L * 0.2, h = s.tailH;
  const tailShape = new THREE.Shape();
  tailShape.moveTo(0.7 * t, 0); tailShape.lineTo(-0.5 * t, 0); tailShape.lineTo(-0.5 * t - 0.25 * h, h); tailShape.lineTo(-0.5 * t - 0.25 * h + 0.4 * t, h); tailShape.closePath();
  const tailGeo = new THREE.ShapeGeometry(tailShape);
  tailGeo.applyMatrix4(new THREE.Matrix4().makeBasis(Z_AXIS, UP, X_AXIS));
  if (s.tail === 'single') {
    const tail = new THREE.Mesh(tailGeo, accent);
    tail.position.set(0, R * 0.7, -L * 0.36);
    g.add(tail);
  } else {
    const tailScale = s.tail === 'twin-small' ? 0.8 : 1;
    for (const side of [-1, 1]) {
      const tail = new THREE.Mesh(tailGeo, accent);
      tail.scale.setScalar(tailScale);
      tail.position.set(side * R * 0.9, R * 0.35, -L * 0.38);
      tail.rotation.z = side * -0.22;
      g.add(tail);
    }
  }

  // Special livery: gold T on the left flank, gold B on the right flank
  if (spec.decal) {
    const T = letterDecal('T', '#f2c94c', L * 0.3);
    T.position.set(-R * 1.02, 0.1, -L * 0.05); T.rotation.y = -Math.PI / 2;
    const B = letterDecal('B', '#f2c94c', L * 0.3);
    B.position.set(R * 1.02, 0.1, -L * 0.05); B.rotation.y = Math.PI / 2;
    g.add(T, B);
  }

  // Nozzles and exhaust flames
  const exhaust = new THREE.Group();
  const nozzleXs = s.nozzles === 2 ? [-R * 0.42, R * 0.42] : [0];
  const nozzleZ = -L / 2 + 0.1;
  for (const x of nozzleXs) {
    const noz = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.36, R * 0.42, 0.7, 14), dark);
    noz.rotation.x = Math.PI / 2; noz.position.set(x, 0, nozzleZ - 0.25); g.add(noz);
    const flame = new THREE.Mesh(flameGeometry(R * 0.5, 3.4), flameMaterial());
    flame.position.set(x, 0, nozzleZ - 0.5);
    exhaust.add(flame);
  }
  g.add(exhaust);
  g.userData = { exhaust, navs };
  return g;
}

function flameGeometry(radius, len) {
  const geo = new THREE.ConeGeometry(radius, len, 14, 1, true);
  geo.translate(0, len / 2, 0);
  geo.rotateX(-Math.PI / 2);
  return geo;
}
function flameMaterial() {
  return new THREE.MeshBasicMaterial({ color: 0xffa54d, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
}

// ---------- contrail (world space, cheap line) ----------
const TRAIL_N = 90;
const trailPos = new Float32Array(TRAIL_N * 3);
let trailCount = 0;
const trailGeo = new THREE.BufferGeometry();
trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPos, 3));
trailGeo.setDrawRange(0, 0);
const trailMat = new THREE.LineBasicMaterial({ color: 0xeaf6ff, transparent: true, opacity: 0, depthWrite: false });
const trailLine = new THREE.Line(trailGeo, trailMat);
trailLine.frustumCulled = false;
scene.add(trailLine);
function trailPush(p) {
  trailPos.copyWithin(0, 3);
  const i = (TRAIL_N - 1) * 3;
  trailPos[i] = p.x; trailPos[i + 1] = p.y; trailPos[i + 2] = p.z;
  trailCount = Math.min(TRAIL_N, trailCount + 1);
  trailGeo.setDrawRange(TRAIL_N - trailCount, trailCount);
  trailGeo.attributes.position.needsUpdate = true;
}
function trailClear() { trailCount = 0; trailGeo.setDrawRange(0, 0); }

// ---------- rings ----------
const ringGroup = new THREE.Group();
scene.add(ringGroup);
const ringGeo = new THREE.TorusGeometry(RING_R, 0.8, 12, 64);
let rings = [];

function makeRing(center, normal, index) {
  const mat = new THREE.MeshBasicMaterial({ color: 0x37f0ff, transparent: true, opacity: 0.9 });
  const mesh = new THREE.Mesh(ringGeo, mat);
  mesh.position.copy(center);
  mesh.lookAt(v1.copy(center).add(normal));
  ringGroup.add(mesh);
  return { mesh, c: center.clone(), n: normal.clone(), R: RING_R, passed: false, passedAt: 0, index, dead: false };
}
function clearRings() {
  for (const r of rings) { ringGroup.remove(r.mesh); r.mesh.material.dispose(); }
  rings = [];
}

function makeCourse(n) {
  const pts = [new THREE.Vector3(0, 0, 0)];
  let heading = Math.random() * Math.PI * 2;
  let y = 60;
  for (let i = 1; i <= n + 1; i++) {
    heading += (Math.random() - 0.5) * 0.9;
    const step = 90 + Math.random() * 35;
    const prev = pts[pts.length - 1];
    const x = prev.x + Math.cos(heading) * step;
    const z = prev.z + Math.sin(heading) * step;
    if (Math.abs(x) > WORLD_HALF - 120 || Math.abs(z) > WORLD_HALF - 120) heading += Math.PI * 0.5;
    const sx = clamp(x, -WORLD_HALF + 120, WORLD_HALF - 120), sz = clamp(z, -WORLD_HALF + 120, WORLD_HALF - 120);
    y = clamp(y + (Math.random() - 0.5) * 50, surfaceY(sx, sz) + 35, surfaceY(sx, sz) + 110);
    pts.push(new THREE.Vector3(sx, y, sz));
  }
  const out = [];
  for (let i = 1; i <= n; i++) {
    const n2 = new THREE.Vector3().subVectors(pts[i + 1], pts[i - 1]).normalize();
    out.push(makeRing(pts[i], n2, i - 1));
  }
  return { ringsOut: out, start: pts[0], startDir: new THREE.Vector3().subVectors(pts[1], pts[0]).normalize() };
}

function spawnFreeRing() {
  const f = v1.set(0, 0, 1).applyQuaternion(player.q);
  f.y = 0;
  if (f.lengthSq() < 0.01) f.set(0, 0, 1);
  f.normalize();
  const side = v2.set(-f.z, 0, f.x);
  const dist = 130 + Math.random() * 130;
  const lateral = (Math.random() - 0.5) * 240;
  const c = new THREE.Vector3(player.pos.x + f.x * dist + side.x * lateral, 0, player.pos.z + f.z * dist + side.z * lateral);
  c.x = clamp(c.x, -WORLD_HALF + 100, WORLD_HALF - 100);
  c.z = clamp(c.z, -WORLD_HALF + 100, WORLD_HALF - 100);
  c.y = clamp(surfaceY(c.x, c.z) + 40 + Math.random() * 110, 40, 360);
  const n = new THREE.Vector3(Math.random() - 0.5, (Math.random() - 0.5) * 0.4, Math.random() - 0.5).normalize();
  const r = makeRing(c, n, rings.length);
  rings.push(r);
  ringGroup.add(r.mesh);
}

// ---------- game state ----------
const keys = new Set();
const held = c => keys.has(c);

let selected = 0;
let mode = 'run';          // run | free | space
let destIndex = 0;         // planet index for space mode
let assistOn = true;
let camMode = 'chase';
let state = 'menu';        // menu | countdown | play | crash | pause | done
let stateTime = 0;
let elapsed = 0;
let freeLeft = FREE_SECONDS;
let passedCount = 0;
let score = 0;
let combo = 0;
let lastRingAt = -99;
let shake = 0;
let countdownShown = 0;
let nextRingIndex = 0;
let lastRespawn = null;
let jet = null;
let airbrakeOn = false;

const player = {
  q: new THREE.Quaternion(),
  pos: new THREE.Vector3(),
  speed: 0,
  throttle: 0.75,
};

function resetPlayer(pos, q, speed) {
  player.pos.copy(pos);
  player.q.copy(q);
  player.speed = speed;
  player.throttle = mode === 'space' ? 1 : 0.75;
  if (jet) { jet.position.copy(pos); jet.quaternion.copy(q); }
  trailClear();
}

function setJet(index) {
  selected = index;
  if (jet) scene.remove(jet);
  jet = buildJet(JETS[index]);
  jet.visible = false;
  scene.add(jet);
  renderJetCards();
}

function startFlight() {
  const spec = JETS[selected];
  clearRings();
  passedCount = 0; score = 0; combo = 0; lastRingAt = -99; elapsed = 0; freeLeft = FREE_SECONDS;
  nextRingIndex = 0; shake = 0; airbrakeOn = false;
  if (mode === 'run') {
    const course = makeCourse(RUN_RINGS);
    rings = course.ringsOut;
    for (const r of rings) ringGroup.add(r.mesh);
    const startPos = course.start.clone();
    startPos.y = Math.max(startPos.y, surfaceY(startPos.x, startPos.z) + 60);
    resetPlayer(startPos, quatFacing(course.startDir), spec.minSpeed * 1.4);
    lastRespawn = { pos: startPos.clone(), q: quatFacing(course.startDir) };
  } else if (mode === 'free') {
    resetPlayer(new THREE.Vector3(0, 90, 0), quatFacing(Z_AXIS), spec.minSpeed * 1.4);
    lastRespawn = { pos: player.pos.clone(), q: player.q.clone() };
    for (let i = 0; i < 4; i++) spawnFreeRing();
  } else {
    // Space Launch: straight up from the desert/plain near the origin
    const lx = 0, lz = 0;
    const launch = new THREE.Vector3(lx, surfaceY(lx, lz) + 3, lz);
    const up = UP.clone();
    resetPlayer(launch, quatFacing(up), Math.max(spec.minSpeed * 1.8, 110));
    lastRespawn = { pos: launch.clone(), q: quatFacing(up) };
  }
  jet.visible = camMode !== 'cockpit';
  setState('countdown');
  showHud(true);
  updateHud(true);
}

function spawnFromRespawn() {
  const r = lastRespawn || { pos: new THREE.Vector3(0, 90, 0), q: new THREE.Quaternion() };
  const spec = JETS[selected];
  const dir = v1.set(0, 0, 1).applyQuaternion(r.q);
  const p = r.pos.clone().addScaledVector(dir, -35);
  p.y = Math.max(p.y, surfaceY(p.x, p.z) + 60);
  resetPlayer(p, r.q, spec.minSpeed * 1.4);
  setState('countdown');
}

function setState(s) {
  state = s;
  stateTime = 0;
  document.getElementById('menu').classList.toggle('hidden', s !== 'menu');
  document.getElementById('pause').classList.toggle('hidden', s !== 'pause');
  document.getElementById('done').classList.toggle('hidden', s !== 'done');
}
function showHud(on) { document.getElementById('hud').classList.toggle('hidden', !on); }

function flashMsg(text, sub, ms = 1100) {
  const el = document.getElementById('hMsg');
  el.innerHTML = text + (sub ? `<small>${sub}</small>` : '');
  el.classList.add('show');
  clearTimeout(flashMsg.t);
  flashMsg.t = setTimeout(() => el.classList.remove('show'), ms);
}

function crash(reason) {
  if (state !== 'play') return;
  setState('crash');
  shake = 0.6;
  document.getElementById('flash').classList.add('on');
  setTimeout(() => document.getElementById('flash').classList.remove('on'), 250);
  flashMsg('CRASH', reason, 1500);
}

function ringPassed(r) {
  r.passed = true;
  r.passedAt = elapsed;
  r.mesh.material.color.set(0x7dff9b);
  passedCount++;
  const since = elapsed - lastRingAt;
  combo = since < 8 ? combo + 1 : 1;
  lastRingAt = elapsed;
  const pts = mode === 'run' ? 100 : 100 + (combo - 1) * 25;
  score += pts;
  lastRespawn = { pos: r.c.clone(), q: quatFacing(r.n) };
  if (mode === 'run') {
    nextRingIndex = r.index + 1;
    if (passedCount >= RUN_RINGS) finishRun();
    else flashMsg(`RING ${passedCount}`, combo > 1 ? `COMBO ×${combo}` : '');
  } else {
    flashMsg(`+${pts}`, combo > 1 ? `COMBO ×${combo}` : 'RING');
    spawnFreeRing();
  }
}

function finishRun() {
  const ms = Math.round(elapsed * 1000);
  const best = loadBest();
  best.run = best.run || {};
  const prev = best.run[JETS[selected].id];
  const isBest = prev == null || ms < prev;
  if (isBest) { best.run[JETS[selected].id] = ms; saveBest(best); }
  setState('done');
  showHud(false);
  document.getElementById('doneEyebrow').textContent = 'RING RUN COMPLETE';
  document.getElementById('doneTitle').textContent = `${(ms / 1000).toFixed(2)} s`;
  document.getElementById('doneBody').innerHTML =
    `${JETS[selected].name} · 20 of 20 rings<br>` +
    (isBest ? '<b>New best time</b>' : `Best: <b>${((prev) / 1000).toFixed(2)} s</b>`);
}

function finishFree() {
  const best = loadBest();
  best.free = best.free || {};
  const prev = best.free[JETS[selected].id] || 0;
  const isBest = score > prev;
  if (isBest) { best.free[JETS[selected].id] = score; saveBest(best); }
  setState('done');
  showHud(false);
  document.getElementById('doneEyebrow').textContent = 'FREE FLIGHT COMPLETE';
  document.getElementById('doneTitle').textContent = `${score} pts`;
  document.getElementById('doneBody').innerHTML =
    `${JETS[selected].name} · ${passedCount} rings<br>` +
    (isBest ? '<b>New best score</b>' : `Best: <b>${Math.max(prev, score)} pts</b>`);
}

function finishSpace() {
  const planet = planets[destIndex];
  const ms = Math.round(elapsed * 1000);
  const best = loadBest();
  best.space = best.space || {};
  const key = planet.id;
  best.space[key] = best.space[key] || {};
  const prev = best.space[key][JETS[selected].id];
  const isBest = prev == null || ms < prev;
  if (isBest) { best.space[key][JETS[selected].id] = ms; saveBest(best); }
  setState('done');
  showHud(false);
  document.getElementById('doneEyebrow').textContent = 'SPACE LAUNCH COMPLETE';
  document.getElementById('doneTitle').textContent = `Arrived at ${planet.name}`;
  document.getElementById('doneBody').innerHTML =
    `${JETS[selected].name} · ${(ms / 1000).toFixed(1)} s<br>` +
    (isBest ? '<b>New best for this destination</b>' : `Best: <b>${((prev) / 1000).toFixed(1)} s</b>`);
}

// ---------- flight model ----------
function flyStep(dt) {
  const spec = JETS[selected];
  const p = player;
  // Controls: W / Up = nose down, S / Down = nose up
  const pitchIn = (held('KeyS') || held('ArrowDown') ? 1 : 0) - (held('KeyW') || held('ArrowUp') ? 1 : 0);
  const rollIn = (held('KeyD') || held('ArrowRight') ? 1 : 0) - (held('KeyA') || held('ArrowLeft') ? 1 : 0);
  const boost = held('Space');
  airbrakeOn = held('KeyX');
  if (held('ShiftLeft') || held('ShiftRight')) p.throttle = Math.min(1, p.throttle + dt * 0.7);
  if (held('ControlLeft') || held('ControlRight')) p.throttle = Math.max(0, p.throttle - dt * 0.7);

  const fwd = v1.set(0, 0, 1).applyQuaternion(p.q);
  let right = bodyRight(p.q, v2);

  if (pitchIn) p.q.premultiply(axisQuat(right, pitchIn * spec.pitchRate * dt));
  if (rollIn) p.q.premultiply(axisQuat(fwd, rollIn * spec.rollRate * dt));

  fwd.set(0, 0, 1).applyQuaternion(p.q);
  right = bodyRight(p.q, v2);
  let bank = Math.asin(clamp(right.y, -1, 1));
  if (assistOn && !rollIn) {
    p.q.premultiply(axisQuat(fwd, bank * 1.6 * dt));
    fwd.set(0, 0, 1).applyQuaternion(p.q);
    right = bodyRight(p.q, v2);
    bank = Math.asin(clamp(right.y, -1, 1));
  }
  p.q.premultiply(axisQuat(UP, bank * spec.yawGain * 0.55 * dt));

  if (p.speed < spec.minSpeed) {
    fwd.set(0, 0, 1).applyQuaternion(p.q);
    right = bodyRight(p.q, v2);
    p.q.premultiply(axisQuat(right, -0.7 * dt));
  }
  p.q.normalize();
  fwd.set(0, 0, 1).applyQuaternion(p.q);

  // Air density: 1 at the ground, 0 in space. Gravity and drag only apply in air.
  const alt = p.pos.y - surfaceY(p.pos.x, p.pos.z);
  const air = clamp(1 - (alt - 300) / 1000, 0, 1);

  const thrust = p.throttle * spec.accel * (boost ? 1.5 : 1);
  const drag = spec.accel * Math.pow(p.speed / spec.maxSpeed, 2) * (0.25 + 0.75 * air);
  p.speed += (thrust - drag - 14 * fwd.y * air) * dt;
  if (airbrakeOn) p.speed -= (p.speed * 2.4 + 30) * dt;
  const cap = spec.maxSpeed * (boost ? 1.22 : 1);
  p.speed = clamp(p.speed, spec.minSpeed * 0.5, cap);

  p.pos.addScaledVector(fwd, p.speed * dt);

  if (mode !== 'space' && (Math.abs(p.pos.x) > WORLD_HALF || Math.abs(p.pos.z) > WORLD_HALF)) {
    crash('Turn back into the zone');
    return;
  }
  if (p.pos.y > 2400) p.pos.y = 2400;
  const surf = surfaceY(p.pos.x, p.pos.z);
  if (p.pos.y < surf + 2.5) {
    p.pos.y = surf + 2.5;
    crash('Terrain impact');
    return;
  }
  jet.position.copy(p.pos);
  jet.quaternion.copy(p.q);
  const ex = jet.userData.exhaust;
  ex.scale.set(1, 0.5 + p.throttle * 0.6 + (boost ? 0.7 : 0), 1);
  // Contrail when fast
  const frac = p.speed / spec.maxSpeed;
  trailMat.opacity = clamp((frac - 0.55) * 1.2, 0, 0.55) * (airbrakeOn ? 0.5 : 1);
  if (trailMat.opacity > 0.01) trailPush(p.pos);
}

function checkRings(prevPos) {
  for (const r of rings) {
    if (r.passed || r.dead) continue;
    if (mode === 'run' && r.index !== nextRingIndex) continue;
    if (mode === 'free' && r.c.distanceToSquared(player.pos) > 220 * 220) continue;
    const d0 = v1.subVectors(prevPos, r.c).dot(r.n);
    const d1 = v2.subVectors(player.pos, r.c).dot(r.n);
    if ((d0 < 0 && d1 >= 0) || (d0 > 0 && d1 <= 0)) {
      const t = d0 / (d0 - d1);
      const hit = v3.lerpVectors(prevPos, player.pos, t).sub(r.c);
      hit.addScaledVector(r.n, -hit.dot(r.n));
      if (hit.length() < r.R * 0.92) ringPassed(r);
    }
  }
}

function checkArrival() {
  const planet = planets[destIndex];
  if (planet.c.distanceTo(player.pos) < planet.r + 40) finishSpace();
}

// ---------- targets ----------
function currentTarget() {
  if (mode === 'space') return planets[destIndex];
  if (mode === 'run') return rings.find(r => !r.passed && !r.dead) || null;
  let best = null, bestD = Infinity;
  for (const r of rings) {
    if (r.passed || r.dead) continue;
    const d = r.c.distanceToSquared(player.pos);
    if (d < bestD) { bestD = d; best = r; }
  }
  return best;
}

// ---------- camera ----------
const camPos = new THREE.Vector3();
let fovNow = 65;
function updateCamera(dt) {
  const spec = JETS[selected];
  const fwd = v1.set(0, 0, 1).applyQuaternion(player.q);
  const speedT = clamp(player.speed / spec.maxSpeed, 0, 1.2);
  const targetFov = 62 + speedT * 20 + (airbrakeOn ? -4 : 0);
  fovNow += (targetFov - fovNow) * (1 - Math.exp(-dt * 4));
  if (Math.abs(camera.fov - fovNow) > 0.05) { camera.fov = fovNow; camera.updateProjectionMatrix(); }

  if (camMode === 'cockpit') {
    camPos.copy(player.pos).addScaledVector(fwd, 1.2).addScaledVector(UP, 0.9);
    camera.position.copy(camPos);
    camera.quaternion.copy(player.q).multiply(axisQuat(UP, Math.PI));
  } else {
    const back = v2.copy(fwd).multiplyScalar(-(24 + speedT * 8));
    const desired = v3.copy(player.pos).add(back).addScaledVector(UP, 7 + speedT * 2);
    camera.position.lerp(desired, 1 - Math.exp(-dt * 6));
    camera.lookAt(v2.copy(player.pos).addScaledVector(fwd, 14));
  }
  if (shake > 0) {
    shake = Math.max(0, shake - dt);
    camera.position.x += (Math.random() - 0.5) * shake * 4;
    camera.position.y += (Math.random() - 0.5) * shake * 4;
  }
}

// Atmosphere: sky fades to space as the rocket climbs
function updateAtmosphere() {
  const surf = surfaceY(player.pos.x, player.pos.z);
  const alt = player.pos.y - surf;
  const atm = clamp((alt - 250) / (SPACE_ALT - 250), 0, 1);
  skyMesh.visible = atm < 0.92;
  scene.fog.near = 500 + atm * 2000;
  scene.fog.far = 2000 + atm * 80000;
  stars.material.opacity = atm;
  stars.visible = atm > 0.01;
  return atm;
}

// ---------- HUD ----------
const $ = id => document.getElementById(id);
let lastHudText = {};
function setText(id, value) {
  if (lastHudText[id] !== value) { lastHudText[id] = value; $(id).textContent = value; }
}
function updateHud(force) {
  if (force) lastHudText = {};
  const kmh = Math.round(player.speed * 3.6);
  setText('hSpd', String(kmh));
  setText('hMach', (kmh / 1225).toFixed(2));
  const surf = surfaceY(player.pos.x, player.pos.z);
  const alt = Math.max(0, Math.round(player.pos.y - surf));
  setText('hAlt', mode === 'space' && alt > SPACE_ALT ? (alt / 1000).toFixed(1) + ' k' : String(alt));
  $('hThr').style.width = Math.round(player.throttle * 100) + '%';
  $('hBrake').classList.toggle('hidden', !airbrakeOn);
  if (mode === 'space') setText('hMode', `SPACE · TO ${planets[destIndex].name.toUpperCase()}`);
  else setText('hMode', mode === 'run' ? 'RING RUN' : 'FREE FLIGHT');
  setText('hTime', mode === 'free' ? Math.max(0, freeLeft).toFixed(0) : elapsed.toFixed(1));
  if (mode === 'run') {
    setText('hRings', `RINGS ${passedCount} / ${RUN_RINGS}`);
    setText('hScore', `GATE ${Math.min(passedCount + 1, RUN_RINGS)}`);
  } else if (mode === 'free') {
    setText('hRings', `RINGS ${passedCount}`);
    setText('hScore', `SCORE ${score}`);
  } else {
    const planet = planets[destIndex];
    setText('hRings', `DIST ${Math.round(Math.max(0, planet.c.distanceTo(player.pos) - planet.r)).toLocaleString('en-US')} km`);
    setText('hScore', `ALT ${(alt / 1000).toFixed(1)} k`);
  }
  setText('hRegion', mode === 'space' && alt > SPACE_ALT ? 'OUTER SPACE' : regionName(player.pos.x, player.pos.z));

  const target = currentTarget();
  const arrow = $('hArrow');
  if (target && state !== 'menu' && state !== 'done') {
    const v = target.c.clone().project(camera);
    let dx = v.x, dy = v.y;
    if (v.z > 1) { dx = -dx; dy = -dy; }
    const len = Math.hypot(dx, dy) || 1;
    dx /= len; dy /= len;
    const W = window.innerWidth, H = window.innerHeight;
    const onScreen = v.z < 1 && Math.abs(v.x) < 0.9 && Math.abs(v.y) < 0.9;
    arrow.classList.toggle('hidden', onScreen);
    if (!onScreen) {
      const rad = Math.min(W, H) * 0.42;
      const ax = W / 2 + dx * Math.min(rad, W * 0.46);
      const ay = H / 2 - dy * Math.min(rad, H * 0.42);
      arrow.style.left = ax + 'px';
      arrow.style.top = ay + 'px';
      const deg = Math.atan2(-dy, dx) * 180 / Math.PI;
      $('hArrowWrap').style.transform = `translate(-50%,-50%) rotate(${deg}deg)`;
      $('hDist').style.transform = `rotate(${-deg}deg)`;
      setText('hDist', Math.round(target.c.distanceTo(player.pos)).toLocaleString('en-US') + (mode === 'space' ? ' km' : ' m'));
    }
  } else {
    arrow.classList.add('hidden');
  }
}

// ---------- menu ----------
function renderJetCards() {
  const list = $('jetList');
  if (list.childElementCount) {
    [...list.children].forEach((btn, i) => btn.setAttribute('aria-pressed', String(i === selected)));
    return;
  }
  JETS.forEach((spec, i) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'jet-card';
    btn.setAttribute('aria-pressed', String(i === selected));
    const speedPct = Math.round((spec.maxSpeed - 130) / 120 * 100);
    const agilePct = Math.round(spec.rollRate / 2.6 * 100);
    btn.innerHTML = `${spec.special ? '<span class="tag">SPECIAL</span>' : ''}<b>${spec.name}</b><small>${spec.role}</small>
      <div class="stats"><span>SPEED</span><i style="width:${clamp(speedPct, 15, 100)}%"></i><span>AGILITY</span><i style="width:${clamp(agilePct, 15, 100)}%"></i></div>`;
    btn.addEventListener('click', () => { if (i !== selected) setJet(i); else renderJetCards(); });
    list.appendChild(btn);
  });
}

function setMode(m) {
  mode = m;
  $('modeRun').setAttribute('aria-pressed', String(m === 'run'));
  $('modeFree').setAttribute('aria-pressed', String(m === 'free'));
  $('modeSpace').setAttribute('aria-pressed', String(m === 'space'));
  $('destRow').classList.toggle('hidden', m !== 'space');
}
function setDest(i) {
  destIndex = i;
  document.querySelectorAll('#destRow button').forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)));
}

// ---------- input ----------
const GAME_KEYS = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'];
window.addEventListener('keydown', e => {
  const flying = state === 'play' || state === 'countdown' || state === 'crash';
  if (GAME_KEYS.includes(e.code) && flying) e.preventDefault();
  keys.add(e.code);
  if (e.repeat) return;
  if (e.code === 'KeyC' && flying) {
    camMode = camMode === 'chase' ? 'cockpit' : 'chase';
    jet.visible = camMode !== 'cockpit';
  }
  if ((e.code === 'KeyP' || e.code === 'Escape') && (state === 'play' || state === 'countdown')) setState('pause');
  else if ((e.code === 'KeyP' || e.code === 'Escape') && state === 'pause') resume();
  if (e.code === 'KeyR' && state !== 'menu') startFlight();
  if (e.code === 'KeyM' && state !== 'menu') goMenu();
});
window.addEventListener('keyup', e => keys.delete(e.code));
window.addEventListener('blur', () => keys.clear());

function resume() { setState('play'); showHud(true); }
function goMenu() { setState('menu'); showHud(false); $('hArrow').classList.add('hidden'); }

$('startBtn').addEventListener('click', () => startFlight());
$('modeRun').addEventListener('click', () => setMode('run'));
$('modeFree').addEventListener('click', () => setMode('free'));
$('modeSpace').addEventListener('click', () => setMode('space'));
document.querySelectorAll('#destRow button').forEach((b, k) => b.addEventListener('click', () => setDest(k)));
$('assistToggle').addEventListener('change', e => { assistOn = e.target.checked; });
$('resumeBtn').addEventListener('click', resume);
$('pauseRestart').addEventListener('click', () => startFlight());
$('pauseMenu').addEventListener('click', goMenu);
$('doneRestart').addEventListener('click', () => startFlight());
$('doneMenu').addEventListener('click', goMenu);

window.addEventListener('resize', applySize);

// ---------- main loop ----------
const clock = new THREE.Clock();
const prevPos = new THREE.Vector3();

function frame() {
  const rawDt = clock.getDelta();
  const dt = Math.min(rawDt, 1 / 30);
  adaptQuality(rawDt);
  stateTime += dt;

  if (state === 'countdown') {
    const n = Math.ceil(3 - stateTime);
    if (n !== countdownShown && n > 0) { countdownShown = n; flashMsg(String(n), '', 900); }
    updateCamera(dt);
    updateHud();
    if (stateTime >= 3) { countdownShown = 0; setState('play'); flashMsg('GO', '', 700); }
  } else if (state === 'play') {
    elapsed += dt;
    if (mode === 'free') {
      freeLeft -= dt;
      if (freeLeft <= 0) finishFree();
    }
    if (state === 'play') {
      prevPos.copy(player.pos);
      flyStep(dt);
      if (state === 'play') checkRings(prevPos);
      if (state === 'play' && mode === 'space') checkArrival();
      if (state === 'play' && mode === 'free') {
        for (const r of rings) if (!r.passed && r.c.distanceTo(player.pos) > 400) { r.dead = true; ringGroup.remove(r.mesh); }
        if (rings.some(r => r.dead)) rings = rings.filter(r => !r.dead);
      }
    }
    updateCamera(dt);
    updateHud();
  } else if (state === 'crash') {
    updateCamera(dt);
    if (stateTime > 1.6) spawnFromRespawn();
    updateHud();
  } else if (state === 'menu') {
    if (jet) jet.visible = false;
    const t = performance.now() / 1000;
    camera.position.set(Math.cos(t * 0.08) * 150, 110, Math.sin(t * 0.08) * 150);
    camera.lookAt(0, 60, 0);
  } else if (state === 'pause' || state === 'done') {
    updateCamera(0);
  }

  // Atmosphere and sky: fade to space when climbing
  updateAtmosphere();

  // Navigation lights blink
  const now = performance.now() / 1000;
  if (jet && jet.userData.navs) {
    const on = Math.sin(now * 7) > 0;
    const [red, green] = jet.userData.navs.length >= 2 ? [jet.userData.navs[0], jet.userData.navs[1]] : [null, null];
    if (red) { red.color.setHex(on ? 0xff3344 : 0x4a1520); green.color.setHex(on ? 0x2a4a33 : 0x33ff77); }
  }
  // Ring pulse and highlight
  const pulse = 1 + Math.sin(performance.now() / 160) * 0.05;
  const nextRing = mode === 'space' ? null : currentTarget();
  for (const r of rings) {
    if (r.dead) continue;
    if (r.passed) {
      const age = elapsed - r.passedAt;
      r.mesh.material.opacity = Math.max(0, 0.9 - age * 0.9);
      r.mesh.scale.setScalar(1 + age * 0.4);
      if (age > 1.2) r.mesh.visible = false;
      continue;
    }
    const isNext = r === nextRing;
    r.mesh.material.color.set(isNext ? 0xffd166 : 0x37f0ff);
    r.mesh.scale.setScalar(isNext ? pulse : 1);
  }
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

// ---------- boot ----------
(function boot() {
  if (window.matchMedia('(pointer: coarse)').matches && !window.matchMedia('(pointer: fine)').matches) {
    $('touchNotice').classList.remove('hidden');
  }
  applySize();
  setJet(0);
  setMode('run');
  setDest(0);
  setState('menu');
  showHud(false);
  window.__ascentJets = {
    jets: JETS.map(j => j.id),
    planets: planets.map(p => ({ id: p.id, c: p.c.toArray(), r: p.r })),
    get state() {
      const fwd = v1.set(0, 0, 1).applyQuaternion(player.q);
      return { state, mode, selected, destIndex, elapsed, passedCount, score, speed: player.speed, pos: player.pos.toArray(),
        fwd: fwd.toArray(), right: bodyRight(player.q, new THREE.Vector3()).toArray(),
        surf: surfaceY(player.pos.x, player.pos.z), rings: rings.length, camMode, assistOn, airbrakeOn, quality, throttle: player.throttle };
    },
    start(index, m, dest) { if (dest != null) setDest(dest); setMode(m); setJet(index); startFlight(); },
    setMode,
    setDest,
    setJet,
    setAssist(on) { assistOn = on; $('assistToggle').checked = on; },
    toMenu: goMenu,
    teleport(x, y, z, heading) {
      const pos = new THREE.Vector3(x, y, z);
      resetPlayer(pos, quatFacing(new THREE.Vector3(Math.sin(heading), 0, Math.cos(heading))), JETS[selected].minSpeed * 1.4);
      setState('play');
    },
    aim(pos, dir) {
      resetPlayer(new THREE.Vector3(...pos), quatFacing(new THREE.Vector3(...dir)), JETS[selected].minSpeed * 1.4);
      setState('play');
    },
    target() {
      const t = currentTarget();
      return t ? { c: t.c.toArray(), index: t.index ?? null, r: t.r ?? RING_R } : null;
    },
  };
  requestAnimationFrame(frame);
})();
