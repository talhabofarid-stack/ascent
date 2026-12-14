/*
 * ASCENT · Jet Run
 * Arcade 3D flight: fighter jets, special jets and a rocket. Ring Run, Free Flight and Space Launch.
 * Three.js is vendored in vendor/three (MIT licence, see LICENSE-three.txt).
 */
import * as THREE from './vendor/three/three.module.min.js';

const BEST_KEY = 'ascent-jets-best-v2';
const RUN_RINGS = 20;
const FREE_SECONDS = 120;
const RING_R = 16;
const WORLD_HALF = 6000;         // 12 km × 12 km playing field
const TILE = 1500;
const TILES = 8;
const TILE_SEG = 64;
const SPACE_ALT = 1300;
const SUN_DIR = new THREE.Vector3(0.45, 0.8, 0.35).normalize();

const JETS = [
  { id: 'fa18', name: 'F/A-18 Super Hornet', role: 'Carrier multirole', kind: 'std', color: 0x9aa3ad, accent: 0x3a4a63,
    maxSpeed: 170, minSpeed: 38, accel: 58, pitchRate: 1.0, rollRate: 1.8, yawGain: 1.0,
    shape: { len: 13, rad: 0.85, span: 5.6, chord: 5.2, sweep: 2.4, tail: 'twin', tailH: 2.6, nozzles: 2 } },
  { id: 'f16', name: 'F-16 Fighting Falcon', role: 'Agile fighter', kind: 'std', color: 0xb9bec4, accent: 0x52627a,
    maxSpeed: 175, minSpeed: 36, accel: 60, pitchRate: 1.15, rollRate: 2.1, yawGain: 1.1,
    shape: { len: 11.5, rad: 0.7, span: 5.0, chord: 4.4, sweep: 1.6, tail: 'single', tailH: 2.6, nozzles: 1 } },
  { id: 'f22', name: 'F-22 Raptor', role: 'Stealth air dominance', kind: 'std', color: 0x4b5260, accent: 0x2a303b,
    maxSpeed: 200, minSpeed: 40, accel: 64, pitchRate: 0.95, rollRate: 1.7, yawGain: 0.95,
    shape: { len: 14, rad: 1.0, span: 6.2, chord: 6.0, sweep: 3.0, tail: 'twin', tailH: 2.9, nozzles: 2 } },
  { id: 'f35', name: 'F-35 Lightning II', role: 'Stealth multirole', kind: 'std', color: 0x6f7f91, accent: 0x2c3b4d,
    maxSpeed: 185, minSpeed: 38, accel: 58, pitchRate: 1.0, rollRate: 1.9, yawGain: 1.0,
    shape: { len: 12.5, rad: 0.9, span: 6.4, chord: 5.0, sweep: 2.8, tail: 'twin-small', tailH: 2.0, nozzles: 1 } },
  { id: 'tb', name: 'T·B Phantom', role: 'Special · signature livery', kind: 'std', special: true, decal: true,
    color: 0x1d2330, accent: 0xd4af37, maxSpeed: 195, minSpeed: 40, accel: 62, pitchRate: 1.0, rollRate: 1.9, yawGain: 1.0,
    shape: { len: 13.5, rad: 0.95, span: 6.0, chord: 5.6, sweep: 2.8, tail: 'twin', tailH: 2.8, nozzles: 2 } },
  { id: 'nova', name: 'Nova X', role: 'Special · experimental delta', kind: 'delta', special: true,
    color: 0x2b3442, accent: 0x37f0ff, maxSpeed: 215, minSpeed: 45, accel: 70, pitchRate: 1.05, rollRate: 2.0, yawGain: 1.0,
    shape: { len: 11, rad: 0.7, span: 7.5 } },
  { id: 'rocket', name: 'Sprint Rocket', role: 'Space-capable · fastest', kind: 'rocket', color: 0xe9edf2, accent: 0xff6677,
    maxSpeed: 240, minSpeed: 60, accel: 90, pitchRate: 0.8, rollRate: 1.4, yawGain: 0.7,
    shape: { len: 9, rad: 0.6 } },
];

// Destinations for Space Launch. Positions in metres. Planets float in the sky above the playing field.
const PLANET_DEFS = [
  { id: 'moon', name: 'the Moon', pos: [4200, 1500, 2400], r: 260, kind: 'moon', glow: 0xdfe6ef, spin: 0.01 },
  { id: 'venus', name: 'Venus', pos: [-5200, 1900, 3600], r: 330, kind: 'venus', glow: 0xffd98a, spin: -0.008 },
  { id: 'mars', name: 'Mars', pos: [7600, 2600, -4000], r: 380, kind: 'mars', glow: 0xff8a5c, spin: 0.012 },
  { id: 'saturn', name: 'Saturn', pos: [-8600, 2600, -6400], r: 900, kind: 'saturn', glow: 0xffe6b0, spin: 0.006, tilt: 0.42, rings: true },
  { id: 'jupiter', name: 'Jupiter', pos: [15000, 2200, 5200], r: 1200, kind: 'jupiter', glow: 0xffc38a, spin: 0.02 },
  { id: 'galaxy', name: 'the Milky Way', pos: [-9000, 2800, 9000], r: 1500, kind: 'galaxy', glow: 0xbfd4ff, spin: 0 },
];
const LAUNCH = new THREE.Vector3(0, 0, 0);

// ---------- helpers ----------
const UP = new THREE.Vector3(0, 1, 0);
const Z_AXIS = new THREE.Vector3(0, 0, 1);
const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3();
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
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

// ---------- world: terrain height, biomes ----------
function ridgeMask(x, z) {
  return smooth(0.2, 0.7, 0.5 + 0.5 * Math.sin(x * 0.00045 + z * 0.00031 + 1.1) * Math.cos(z * 0.00052 - x * 0.00027));
}
function groundH(x, z) {
  const base = 12 * Math.sin(x * 0.00095 + 1.3) * Math.cos(z * 0.0012)
    + 7 * Math.sin(x * 0.0026 - z * 0.0021 + 0.4)
    + 2.6 * Math.cos(z * 0.0067 + x * 0.0049)
    + 0.9 * Math.sin(x * 0.021 + z * 0.017);
  const ridge = 1 - Math.abs(Math.sin(x * 0.0016 + z * 0.0009 + 0.5));
  const mountains = ridgeMask(x, z) * (10 + 105 * ridge * ridge * ridge);
  let h = base + mountains + 2.5;
  // Flat launch pad at the origin
  const pad = smooth(520, 260, Math.hypot(x, z));
  h += (6 - h) * pad;
  return h;
}
function surfaceY(x, z) { return Math.max(groundH(x, z), 0); }
function biomeAt(x, z) {
  return Math.sin(x * 0.0012 + 0.7) * Math.cos(z * 0.0016 - 0.3) + 0.5 * Math.sin(x * 0.0031 + z * 0.0024);
}
function regionName(x, z) {
  const h = groundH(x, z);
  if (h < 0.5) return 'OPEN SEA';
  if (h > 40) return 'ATLAS-STYLE MOUNTAINS';
  if (biomeAt(x, z) > 0.3) return 'SAHARA · MOROCCO-STYLE';
  return 'GREEN PLAINS';
}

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
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.setClearColor(0x000006, 1);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xa9cde9, 800, 6500);
const camera = new THREE.PerspectiveCamera(65, window.innerWidth / window.innerHeight, 0.5, 90000);

// Resolution: full device pixel ratio up to 2×. Only drop a little when frames are slow, so the picture stays sharp.
let quality = 1;
const basePixelRatio = () => Math.min(window.devicePixelRatio || 1, 2);
function applySize() {
  renderer.setPixelRatio(basePixelRatio() * quality);
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
}
let frameAcc = 0, frameN = 0;
function adaptQuality(rawDt) {
  frameAcc += rawDt; frameN++;
  if (frameN < 90) return;
  const avg = frameAcc / frameN;
  frameAcc = 0; frameN = 0;
  let q = quality;
  if (avg > 1 / 35 && quality > 0.85) q = Math.max(0.85, quality - 0.05);
  else if (avg < 1 / 56 && quality < 1) q = Math.min(1, quality + 0.05);
  if (q !== quality) { quality = q; applySize(); }
}

// Lights: hemisphere sky light and a sun with soft shadows that follow the aircraft
scene.add(new THREE.HemisphereLight(0xdbeeff, 0x52703a, 1.15));
const sun = new THREE.DirectionalLight(0xfff1dc, 2.4);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -160, right: 160, top: 160, bottom: -160, near: 10, far: 1400 });
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.5;
scene.add(sun);
scene.add(sun.target);

// Sky dome: follows the camera
const skyMesh = (() => {
  const geo = new THREE.SphereGeometry(4000, 48, 24);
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
  sprite.scale.set(1800, 1800, 1);
  sprite.position.copy(SUN_DIR).multiplyScalar(30000);
  scene.add(sprite);
}

// Stars (visible in space)
const stars = (() => {
  const rng = mulberry32(99);
  const n = 5000, p = new Float32Array(n * 3);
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

// ---------- terrain: tiles with per-vertex colour and analytic normals ----------
const TC = {
  beach: new THREE.Color(0xd9c68f), snow: new THREE.Color(0xf1f5fa), rock: new THREE.Color(0x8c7f63),
  sand1: new THREE.Color(0xe0bd78), sand2: new THREE.Color(0xc09455),
  green1: new THREE.Color(0x6f9e45), green2: new THREE.Color(0x3f6e2e), farm: new THREE.Color(0x9db85a),
};
function terrainColor(x, z, h, ny, c) {
  const slope = 1 - ny;
  const jit = 0.93 + 0.14 * hash(x * 0.37, z * 0.41);
  if (h < 1.6) c.copy(TC.beach);
  else if (h > 60 || (slope > 0.3 && h > 8)) c.copy(TC.rock).lerp(TC.snow, 0.55 * smooth(118, 140, h));
  else if (biomeAt(x, z) > 0.3) {
    const rip = 0.5 + 0.5 * Math.sin(x * 0.09 + z * 0.05 + 2.5 * Math.sin(x * 0.011 + z * 0.007));
    c.copy(TC.sand1).lerp(TC.sand2, rip);
  } else if (hash(Math.floor(x / 140), Math.floor(z / 140)) > 0.62) {
    c.copy(TC.farm);
  } else {
    c.copy(TC.green1).lerp(TC.green2, 0.5 + 0.5 * Math.sin(x * 0.03) * Math.cos(z * 0.027));
  }
  c.multiplyScalar(jit);
}

const terrainMat = new THREE.MeshLambertMaterial({ vertexColors: true });
function buildTile(ix, iz) {
  const x0 = -WORLD_HALF + ix * TILE, z0 = -WORLD_HALF + iz * TILE;
  const N = TILE_SEG, M = N + 1, step = TILE / N;
  const H = new Float32Array(M * M);
  for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) H[j * M + i] = groundH(x0 + i * step, z0 + j * step);
  const pos = new Float32Array(M * M * 3), nor = new Float32Array(M * M * 3), col = new Float32Array(M * M * 3);
  const c = new THREE.Color();
  for (let j = 0; j < M; j++) {
    for (let i = 0; i < M; i++) {
      const idx = j * M + i;
      const x = x0 + i * step, z = z0 + j * step, h = H[idx];
      const il = Math.max(i - 1, 0), ir = Math.min(i + 1, N), jd = Math.max(j - 1, 0), ju = Math.min(j + 1, N);
      const dx = (H[j * M + ir] - H[j * M + il]) / ((ir - il) * step);
      const dz = (H[ju * M + i] - H[jd * M + i]) / ((ju - jd) * step);
      const n = v1.set(-dx, 1, -dz).normalize();
      pos.set([x, h, z], idx * 3);
      nor.set([n.x, n.y, n.z], idx * 3);
      terrainColor(x, z, h, n.y, c);
      col.set([c.r, c.g, c.b], idx * 3);
    }
  }
  const index = [];
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      const a = j * M + i, b = a + 1, cc = a + M, d = cc + 1;
      index.push(a, cc, b, b, cc, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setIndex(index);
  const mesh = new THREE.Mesh(geo, terrainMat);
  mesh.receiveShadow = true;
  scene.add(mesh);
}
for (let ix = 0; ix < TILES; ix++) for (let iz = 0; iz < TILES; iz++) buildTile(ix, iz);

// Sea
{
  const sea = new THREE.PlaneGeometry(WORLD_HALF * 2 + 6000, WORLD_HALF * 2 + 6000);
  sea.rotateX(-Math.PI / 2);
  const seaMesh = new THREE.Mesh(sea, new THREE.MeshPhongMaterial({ color: 0x1b6b9b, shininess: 70, specular: 0x6fa8cc }));
  seaMesh.position.y = 0.05;
  scene.add(seaMesh);
}

// Trees: trunk + crown, instanced, with shadows
{
  const rng = mulberry32(21);
  const MAX = 2600;
  const crownGeo = new THREE.ConeGeometry(3.4, 12, 7); crownGeo.translate(0, 8, 0);
  const trunkGeo = new THREE.CylinderGeometry(0.45, 0.6, 4, 5); trunkGeo.translate(0, 2, 0);
  const crowns = new THREE.InstancedMesh(crownGeo, new THREE.MeshLambertMaterial({ color: 0xffffff }), MAX);
  const trunks = new THREE.InstancedMesh(trunkGeo, new THREE.MeshLambertMaterial({ color: 0x5a3d24 }), MAX);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), col = new THREE.Color();
  let n = 0;
  for (let tries = 0; tries < 60000 && n < MAX; tries++) {
    const x = (rng() * 2 - 1) * (WORLD_HALF - 40), z = (rng() * 2 - 1) * (WORLD_HALF - 40);
    const h = groundH(x, z);
    if (h < 2.5 || h > 40 || biomeAt(x, z) > 0.05 || hash(Math.floor(x / 140), Math.floor(z / 140)) > 0.62) continue;
    if (Math.hypot(x, z) < 380) continue;
    const e = 2;
    const ny = v1.set(-(groundH(x + e, z) - groundH(x - e, z)) / (2 * e), 1, -(groundH(x, z + e) - groundH(x, z - e)) / (2 * e)).normalize().y;
    if (ny < 0.85) continue;
    p.set(x, h - 0.2, z);
    q.setFromAxisAngle(UP, rng() * Math.PI * 2);
    const sc = 0.7 + rng() * 0.7;
    s.set(sc, sc * (0.8 + rng() * 0.5), sc);
    m.compose(p, q, s);
    crowns.setMatrixAt(n, m);
    trunks.setMatrixAt(n, m);
    col.setHSL(0.25 + rng() * 0.06, 0.45, 0.2 + rng() * 0.12);
    crowns.setColorAt(n, col);
    n++;
  }
  crowns.count = n; trunks.count = n;
  crowns.instanceMatrix.needsUpdate = true; trunks.instanceMatrix.needsUpdate = true;
  if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;
  crowns.castShadow = trunks.castShadow = true;
  crowns.receiveShadow = trunks.receiveShadow = true;
  scene.add(crowns, trunks);
}

// Villages, a city and roads
const villages = [];
{
  const rng = mulberry32(333);
  let tries = 0;
  while (villages.length < 18 && tries < 6000) {
    tries++;
    const x = (rng() * 2 - 1) * (WORLD_HALF - 700), z = (rng() * 2 - 1) * (WORLD_HALF - 700);
    const h = groundH(x, z);
    if (h < 2.5 || h > 14 || Math.hypot(x, z) < 500) continue;
    if (villages.some(v => Math.hypot(v.x - x, v.z - z) < 900)) continue;
    villages.push({ x, z, desert: biomeAt(x, z) > 0.3, size: villages.length === 0 ? 3 : 1 });
  }
  const palette = [0xf4ead8, 0xe3c7a0, 0xd9896b, 0xfafafa, 0xb9c7d6, 0xe9d8b4];
  const houseGeo = new THREE.BoxGeometry(1, 1, 1); houseGeo.translate(0, 0.5, 0);
  const max = 900;
  const houses = new THREE.InstancedMesh(houseGeo, new THREE.MeshLambertMaterial({ color: 0xffffff }), max);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), col = new THREE.Color();
  let n = 0;
  for (const v of villages) {
    const count = (v.size === 3 ? 70 : 10 + Math.floor(rng() * 8));
    const radius = v.size === 3 ? 260 : 90;
    for (let k = 0; k < count && n < max; k++) {
      const a = rng() * Math.PI * 2, r = Math.sqrt(rng()) * radius;
      const x = v.x + Math.cos(a) * r, z = v.z + Math.sin(a) * r;
      const w = 6 + rng() * 5, d = 6 + rng() * 5;
      const hgt = v.desert ? 4 + rng() * 3 : 5 + rng() * 8;
      p.set(x, groundH(x, z) - 0.4, z);
      s.set(w, hgt, d);
      m.compose(p, q, s);
      houses.setMatrixAt(n, m);
      houses.setColorAt(n, col.set(palette[Math.floor(rng() * palette.length)]));
      n++;
    }
    if (v.size === 3) {
      // Towers in the city centre
      for (let t = 0; t < 4; t++) {
        const a = t * Math.PI / 2 + 0.4;
        const x = v.x + Math.cos(a) * 60, z = v.z + Math.sin(a) * 60;
        const hgt = 40 + t * 14;
        p.set(x, groundH(x, z) - 0.4, z);
        s.set(12, hgt, 12);
        m.compose(p, q, s);
        if (n < max) { houses.setMatrixAt(n, m); houses.setColorAt(n, col.set(0xcfd8e3)); n++; }
      }
    }
  }
  houses.count = n;
  houses.instanceMatrix.needsUpdate = true;
  if (houses.instanceColor) houses.instanceColor.needsUpdate = true;
  houses.castShadow = true; houses.receiveShadow = true;
  scene.add(houses);

  // Roads: each village connects to its two nearest neighbours
  const pairs = new Map();
  for (const v of villages) {
    const near = villages.filter(o => o !== v).sort((a, b) => Math.hypot(a.x - v.x, a.z - v.z) - Math.hypot(b.x - v.x, b.z - v.z)).slice(0, 2);
    for (const o of near) {
      const key = [villages.indexOf(v), villages.indexOf(o)].sort().join('-');
      if (!pairs.has(key)) pairs.set(key, [v, o]);
    }
  }
  const pos = [], idx = [];
  let base = 0;
  for (const [a, b] of pairs.values()) {
    const L = Math.hypot(b.x - a.x, b.z - a.z);
    const steps = Math.max(2, Math.ceil(L / 14));
    const dx = (b.x - a.x) / L, dz = (b.z - a.z) / L;
    const px = -dz, pz = dx, W = 5;
    for (let st = 0; st <= steps; st++) {
      const t = st / steps;
      const x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t;
      const h = Math.max(groundH(x, z), 0.2) + 0.5;
      pos.push(x + px * W, h, z + pz * W, x - px * W, h, z - pz * W);
    }
    for (let st = 0; st < steps; st++) {
      const i0 = base + st * 2, i1 = i0 + 1, i2 = i0 + 2, i3 = i0 + 3;
      idx.push(i0, i2, i1, i1, i2, i3);
    }
    base += (steps + 1) * 2;
  }
  const roadGeo = new THREE.BufferGeometry();
  roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  roadGeo.setIndex(idx);
  roadGeo.computeVertexNormals();
  const roads = new THREE.Mesh(roadGeo, new THREE.MeshLambertMaterial({ color: 0x3a3f46, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 }));
  roads.receiveShadow = true;
  scene.add(roads);
}

// Clouds
{
  const rng = mulberry32(7);
  const clusters = 36, perCluster = 7;
  const cloud = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x6f7f90, transparent: true, opacity: 0.85 }), clusters * perCluster);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
  let k = 0;
  for (let c = 0; c < clusters; c++) {
    const cx = (rng() - 0.5) * WORLD_HALF * 2.2, cy = 300 + rng() * 160, cz = (rng() - 0.5) * WORLD_HALF * 2.2;
    for (let j = 0; j < perCluster; j++) {
      p.set(cx + (rng() - 0.5) * 80, cy + (rng() - 0.5) * 10, cz + (rng() - 0.5) * 40);
      const r = 16 + rng() * 18;
      s.set(r, r * 0.55, r);
      m.compose(p, q, s);
      cloud.setMatrixAt(k++, m);
    }
  }
  cloud.frustumCulled = false;
  scene.add(cloud);
}

// Find a spot that matches a rule, searching outward from a point
function findSpot(pred, cx, cz) {
  for (let r = 0; r < 2000; r += 25) {
    for (let a = 0; a < 16; a++) {
      const x = cx + Math.cos(a * Math.PI / 8) * r, z = cz + Math.sin(a * Math.PI / 8) * r;
      if (Math.abs(x) > WORLD_HALF - 200 || Math.abs(z) > WORLD_HALF - 200) continue;
      if (pred(x, z, groundH(x, z))) return { x, z };
    }
  }
  return { x: cx, z: cz };
}

// ---------- landmarks ----------
let LANDMARKS = {};
const stoneMat = new THREE.MeshStandardMaterial({ color: 0xd9b57a, roughness: 0.9, metalness: 0 });
const ironMat = new THREE.MeshStandardMaterial({ color: 0x4a3d31, roughness: 0.55, metalness: 0.35 });
const UNIT_CYL = (() => { const g = new THREE.CylinderGeometry(1, 1, 1, 6); g.translate(0, 0.5, 0); return g; })();

// A strut from a to b with radius r, drawn with a shared unit cylinder
function strut(g, a, b, r, mat) {
  const d = new THREE.Vector3().subVectors(b, a);
  const len = d.length();
  const m = new THREE.Mesh(UNIT_CYL, mat);
  m.scale.set(r, len, r);
  m.position.copy(a);
  m.quaternion.setFromUnitVectors(UP, d.normalize());
  m.castShadow = true;
  g.add(m);
  return m;
}

// Eiffel Tower: four curved legs, lattice bracing, three platforms and a spire
function buildEiffel() {
  const g = new THREE.Group();
  const H = 300, W0 = 64, WT = 4;
  const halfW = h => WT + (W0 - WT) * Math.pow(1 - h / H, 1.7);
  const corner = (h, i) => {
    const w = halfW(h);
    return new THREE.Vector3([w, -w, -w, w][i], h, [w, w, -w, -w][i]);
  };
  const K = 14;
  // Legs
  for (let i = 0; i < 4; i++) {
    let prev = null;
    for (let k = 0; k <= K; k++) {
      const p = corner(H * k / K, i);
      if (prev) strut(g, prev, p, 0.55, ironMat);
      prev = p;
    }
  }
  // Lattice bracing on each face
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    for (let k = 0; k < K; k++) {
      const h0 = H * k / K, h1 = H * (k + 1) / K;
      if (k % 2 === 0) strut(g, corner(h0, i), corner(h1, j), 0.28, ironMat);
      else strut(g, corner(h0, j), corner(h1, i), 0.28, ironMat);
    }
  }
  // Platforms
  for (const h of [57, 116, 276]) {
    for (let i = 0; i < 4; i++) strut(g, corner(h, i), corner(h, (i + 1) % 4), 0.45, ironMat);
  }
  // Observation decks and spire
  const deck1 = new THREE.Mesh(new THREE.CylinderGeometry(7.5, 8.5, 3, 20), ironMat);
  deck1.position.y = 277; deck1.castShadow = true; g.add(deck1);
  const deck2 = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 4.5, 2.5, 16), ironMat);
  deck2.position.y = 302; deck2.castShadow = true; g.add(deck2);
  strut(g, new THREE.Vector3(0, 303, 0), new THREE.Vector3(0, 336, 0), 0.5, ironMat);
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
    pyr.castShadow = pyr.receiveShadow = true;
    g.add(pyr);
  }
  return g;
}

{
  const eiffelSpot = findSpot((x, z, h) => h > 2.5 && h < 9 && biomeAt(x, z) < 0 && hash(Math.floor(x / 140), Math.floor(z / 140)) <= 0.62, -1500, -900);
  const eiffel = buildEiffel();
  eiffel.position.set(eiffelSpot.x, groundH(eiffelSpot.x, eiffelSpot.z) - 0.5, eiffelSpot.z);
  scene.add(eiffel);
  const pyrSpot = findSpot((x, z, h) => h > 3 && h < 12 && biomeAt(x, z) > 0.4, 1800, 1500);
  const pyr = buildPyramids();
  pyr.position.set(pyrSpot.x, groundH(pyrSpot.x, pyrSpot.z), pyrSpot.z);
  scene.add(pyr);
  LANDMARKS = { eiffel: eiffelSpot, pyramids: pyrSpot, city: villages[0] ? { x: villages[0].x, z: villages[0].z } : null };
}

// ---------- planets (space destinations) ----------
// Sum of sines over the 3D direction: seamless on a sphere
const WAVES = (() => {
  const rng = mulberry32(4242);
  const out = [];
  for (let i = 0; i < 9; i++) {
    const k = 1.2 + rng() * 4.2;
    const d = new THREE.Vector3(rng() - 0.5, rng() - 0.5, rng() - 0.5).normalize();
    out.push([d.x * k, d.y * k, d.z * k, rng() * 6.283, 1 / (1 + i * 0.35)]);
  }
  return out;
})();
function sn(x, y, z) {
  let s = 0;
  for (let i = 0; i < WAVES.length; i++) { const w = WAVES[i]; s += w[4] * Math.sin(w[0] * x + w[1] * y + w[2] * z + w[3]); }
  return s * 0.4;
}

function planetTexture(kind) {
  const W = 768, H = 384;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d');
  const img = ctx.createImageData(W, H); const d = img.data;
  const GRS = [Math.cos(-0.36) * Math.cos(1.0), Math.sin(-0.36), Math.cos(-0.36) * Math.sin(1.0)];
  for (let y = 0; y < H; y++) {
    const lat = (0.5 - (y + 0.5) / H) * Math.PI, cl = Math.cos(lat), sl = Math.sin(lat);
    for (let x = 0; x < W; x++) {
      const lon = (x + 0.5) / W * Math.PI * 2;
      const X = cl * Math.cos(lon), Y = sl, Z = cl * Math.sin(lon);
      const n = sn(X * 1.6, Y * 1.6, Z * 1.6);
      let r, g, b;
      if (kind === 'moon') {
        let m = 0.62 + 0.14 * n;
        if (n < -0.3) m *= 0.74;
        m += 0.07 * sn(X * 9, Y * 9, Z * 9);
        r = m * 255; g = m * 252; b = m * 246;
      } else if (kind === 'mars') {
        const dark = clamp((n - 0.15) * 2.2, 0, 1) * 0.55;
        r = 200 - 80 * dark; g = 108 - 50 * dark; b = 68 - 28 * dark;
        const cap = clamp((Math.abs(Y) - 0.86) * 9, 0, 1);
        r += (238 - r) * cap; g += (234 - g) * cap; b += (228 - b) * cap;
        const sp = 1 + 0.06 * sn(X * 8, Y * 8, Z * 8); r *= sp; g *= sp; b *= sp;
      } else if (kind === 'venus') {
        const t = 0.5 + 0.5 * Math.sin(lat * 10 + 1.8 * n);
        r = 236 - 26 * t; g = 210 - 40 * t; b = 146 - 42 * t;
        const sw = 1 + 0.05 * sn(X * 5, Y * 5, Z * 5); r *= sw; g *= sw; b *= sw;
      } else if (kind === 'jupiter') {
        const k = 0.5 + 0.5 * Math.sin(lat * 24 + 1.4 * n);
        r = 170 + (240 - 170) * k; g = 118 + (216 - 118) * k; b = 84 + (182 - 84) * k;
        const dd = 1 - (X * GRS[0] + Y * GRS[1] + Z * GRS[2]);
        const spot = clamp(1 - dd / 0.014, 0, 1);
        r += (196 - r) * spot * 0.9; g += (92 - g) * spot * 0.9; b += (70 - b) * spot * 0.9;
        const sw = 1 + 0.05 * sn(X * 7, Y * 7, Z * 7); r *= sw; g *= sw; b *= sw;
      } else {
        const k = 0.5 + 0.5 * Math.sin(lat * 15 + 0.8 * n);
        r = 232 - 26 * k; g = 208 - 24 * k; b = 160 - 34 * k;
      }
      const i = (y * W + x) * 4;
      d[i] = clamp(r, 0, 255); d[i + 1] = clamp(g, 0, 255); d[i + 2] = clamp(b, 0, 255); d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

// Spiral galaxy seen face-on, drawn as a sprite
function galaxyTexture() {
  const S = 512;
  const cv = document.createElement('canvas'); cv.width = cv.height = S;
  const ctx = cv.getContext('2d');
  const img = ctx.createImageData(S, S); const d = img.data;
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const u = (x + 0.5) / S * 2 - 1, v = (y + 0.5) / S * 2 - 1;
      const r = Math.hypot(u, v);
      let a = 0, R = 0, G = 0, B = 0;
      if (r < 1) {
        const phi = Math.atan2(v, u) + 2.6 * Math.log(r + 0.03);
        const arms = Math.pow(0.5 + 0.5 * Math.cos(2 * phi), 2.5) * (1 - smooth(0.55, 1, r));
        const dust = 0.85 + 0.15 * (0.5 + 0.5 * Math.cos(2 * phi + 0.9));
        const core = Math.exp(-r * r * 22);
        const glow = Math.exp(-r * r * 3) * 0.3;
        const intensity = clamp((arms * 0.7 + core + glow) * dust, 0, 1);
        const cc = clamp(core * 2, 0, 1);
        R = 170 + 85 * cc; G = 200 + 30 * cc; B = 255 - 65 * cc;
        a = intensity;
      }
      if (hash(x * 1.3, y * 0.7) > 0.992) { a = Math.max(a, 0.9); R = 255; G = 255; B = 255; }
      const i = (y * S + x) * 4;
      d[i] = R; d[i + 1] = G; d[i + 2] = B; d[i + 3] = Math.round(clamp(a, 0, 1) * 255);
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function ringTexture() {
  const S = 512;
  const cv = document.createElement('canvas'); cv.width = cv.height = S;
  const ctx = cv.getContext('2d');
  const img = ctx.createImageData(S, S); const d = img.data;
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const u = (x + 0.5) / S * 2 - 1, v = (y + 0.5) / S * 2 - 1;
      const rr = Math.hypot(u, v);
      const band = 0.5 + 0.5 * Math.sin(rr * 140 + 0.7 * Math.sin(rr * 31));
      const a = (0.2 + 0.45 * band) * smooth(0.54, 0.6, rr) * (1 - smooth(0.9, 1, rr));
      const i = (y * S + x) * 4;
      d[i] = 226; d[i + 1] = 210; d[i + 2] = 180; d[i + 3] = Math.round(clamp(a, 0, 1) * 255);
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const planets = PLANET_DEFS.map(def => {
  const group = new THREE.Group();
  group.position.set(...def.pos);
  group.rotation.z = def.tilt || 0;
  if (def.kind === 'galaxy') {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: galaxyTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    sprite.scale.set(22000, 22000, 1);
    group.add(sprite);
    scene.add(group);
    return { id: def.id, name: def.name, r: def.r, c: group.position, group, mesh: sprite, spin: 0 };
  }
  const mat = new THREE.MeshStandardMaterial({ map: planetTexture(def.kind), roughness: 0.88, metalness: 0 });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(def.r, 72, 48), mat);
  mesh.castShadow = false; mesh.receiveShadow = true;
  group.add(mesh);
  // Atmosphere glow: back faces of a slightly larger sphere, additive
  const glow = new THREE.Mesh(new THREE.SphereGeometry(def.r * 1.06, 48, 32), new THREE.MeshBasicMaterial({
    color: def.glow, transparent: true, opacity: def.kind === 'moon' ? 0.06 : 0.2, side: THREE.BackSide,
    blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
  }));
  group.add(glow);
  if (def.rings) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(def.r * 1.25, def.r * 2.3, 192), new THREE.MeshBasicMaterial({
      map: ringTexture(), transparent: true, side: THREE.DoubleSide, depthWrite: false,
    }));
    ring.rotation.x = -Math.PI / 2;
    group.add(ring);
  }
  scene.add(group);
  return { id: def.id, name: def.name, r: def.r, c: group.position, group, mesh, spin: def.spin || 0 };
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
  const body = new THREE.MeshStandardMaterial({ color: spec.color, metalness: 0.2, roughness: 0.4, side: THREE.DoubleSide });
  const accent = new THREE.MeshStandardMaterial({ color: spec.accent, metalness: 0.15, roughness: 0.45, side: THREE.DoubleSide, emissive: spec.kind === 'delta' ? spec.accent : 0x000000, emissiveIntensity: spec.kind === 'delta' ? 0.25 : 0 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x14161b, metalness: 0.4, roughness: 0.5 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x0b2a48, metalness: 0.6, roughness: 0.08, emissive: 0x06182c });
  const L = s.len, R = s.rad;

  if (spec.kind === 'rocket') {
    const profile = [[0.01, -L / 2], [R * 0.95, -L / 2 + 0.2], [R, -L * 0.15], [R, L * 0.2], [R * 0.9, L * 0.3], [R * 0.45, L * 0.42], [0.01, L / 2]];
    const fus = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 40);
    fus.rotateX(Math.PI / 2);
    g.add(new THREE.Mesh(fus, accent));
    const band = new THREE.Mesh(new THREE.CylinderGeometry(R * 1.01, R * 1.01, 0.4, 28), dark);
    band.rotation.x = Math.PI / 2; band.position.z = L * 0.05; g.add(band);
    const winMat = new THREE.MeshBasicMaterial({ color: 0x9ff3ff });
    const win = new THREE.Mesh(new THREE.SphereGeometry(R * 0.32, 14, 10), winMat);
    win.scale.set(1, 1, 0.8); win.position.set(0, R * 0.25, L * 0.36); g.add(win);
    const finShape = new THREE.Shape();
    finShape.moveTo(0.7 * R, 0); finShape.lineTo(-R * 1.6, 0); finShape.lineTo(-R * 1.9, R * 2.2); finShape.lineTo(-R * 0.9, R * 1.8); finShape.lineTo(0.2 * R, R * 0.5);
    const finGeo = new THREE.ShapeGeometry(finShape);
    finGeo.applyMatrix4(new THREE.Matrix4().makeBasis(Z_AXIS, UP, new THREE.Vector3(1, 0, 0)));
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
    const wing = new THREE.Mesh(geo, dark);
    wing.receiveShadow = true;
    g.add(wing);
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 1), new THREE.LineBasicMaterial({ color: spec.accent }));
    edges.position.y = 0.03;
    g.add(edges);
    const profile = [[0.01, -L / 2], [R * 0.9, -L * 0.2], [R, 0], [R * 0.85, L * 0.3], [R * 0.4, L * 0.44], [0.01, L / 2]];
    const fus = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 36);
    fus.rotateX(Math.PI / 2);
    fus.scale(1, 0.55, 1);
    g.add(new THREE.Mesh(fus, body));
    const canopy = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), glass);
    canopy.scale.set(R * 0.55, R * 0.42, L * 0.16); canopy.position.set(0, R * 0.35, L * 0.2);
    g.add(canopy);
    addNavLights(g, s.span * 0.98, 0.05, -L * 0.42, navs);
    const exhaust = new THREE.Group();
    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.36, R * 0.42, 0.7, 16), dark);
    nozzle.rotation.x = Math.PI / 2; nozzle.position.set(0, 0, -L / 2 - 0.1); g.add(nozzle);
    const flame = new THREE.Mesh(flameGeometry(R * 0.5, 3.6), flameMaterial());
    flame.position.set(0, 0, -L / 2 - 0.5);
    exhaust.add(flame);
    g.add(exhaust);
    g.userData = { exhaust, navs };
    return g;
  }

  // Standard twin-or-single jet
  const profile = [[0.01, -L / 2], [R * 0.85, -L / 2 + 0.3], [R, -L * 0.22], [R * 1.05, 0], [R * 0.92, L * 0.22], [R * 0.6, L * 0.36], [R * 0.2, L * 0.46], [0.01, L / 2]];
  const fus = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 36);
  fus.rotateX(Math.PI / 2);
  g.add(new THREE.Mesh(fus, body));
  // Air intakes on the flanks
  for (const side of [-1, 1]) {
    const intake = new THREE.Mesh(new THREE.BoxGeometry(R * 0.5, R * 0.7, L * 0.22), dark);
    intake.position.set(side * R * 0.86, -R * 0.12, L * 0.04);
    g.add(intake);
  }
  // Canopy
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), glass);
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
  tailGeo.applyMatrix4(new THREE.Matrix4().makeBasis(Z_AXIS, UP, new THREE.Vector3(1, 0, 0)));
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
    const noz = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.36, R * 0.42, 0.7, 16), dark);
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

// ---------- contrail ----------
const TRAIL_N = 120;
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
const ringGeo = new THREE.TorusGeometry(RING_R, 0.9, 14, 72);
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
    const step = 170 + Math.random() * 60;
    const prev = pts[pts.length - 1];
    const x = prev.x + Math.cos(heading) * step;
    const z = prev.z + Math.sin(heading) * step;
    if (Math.abs(x) > WORLD_HALF - 200 || Math.abs(z) > WORLD_HALF - 200) heading += Math.PI * 0.5;
    const sx = clamp(x, -WORLD_HALF + 200, WORLD_HALF - 200), sz = clamp(z, -WORLD_HALF + 200, WORLD_HALF - 200);
    y = clamp(y + (Math.random() - 0.5) * 60, surfaceY(sx, sz) + 35, surfaceY(sx, sz) + 130);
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
  const dist = 200 + Math.random() * 180;
  const lateral = (Math.random() - 0.5) * 320;
  const c = new THREE.Vector3(player.pos.x + f.x * dist + side.x * lateral, 0, player.pos.z + f.z * dist + side.z * lateral);
  c.x = clamp(c.x, -WORLD_HALF + 150, WORLD_HALF - 150);
  c.z = clamp(c.z, -WORLD_HALF + 150, WORLD_HALF - 150);
  c.y = clamp(surfaceY(c.x, c.z) + 40 + Math.random() * 130, 40, 400);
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
let duel = null;          // Duel mode: two pilots on one screen
let duelT = 0;
let netMenu = false;     // online lobby panel is open
let netPending = false;  // a create or join request is in flight
let online = null;       // online duel session, see the online block below
let stopIdx = 0;          // Space Launch: index of the next planet on the route
let routeScore = 0;
let stopStart = 0;        // elapsed time when the current stop started
let fuel = 100;           // Space Launch fuel, 0..100
const ctl = { pitch: 0, roll: 0, pitchRate: 0, rollRate: 0 };   // rotation rates (rad/s) ease in and out, so the jet has weight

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
  ctl.pitch = 0; ctl.roll = 0; ctl.pitchRate = 0; ctl.rollRate = 0;
  if (jet) { jet.position.copy(pos); jet.quaternion.copy(q); }
  trailClear();
}

function setJet(index) {
  selected = index;
  if (jet) scene.remove(jet);
  jet = buildJet(JETS[index]);
  jet.traverse(o => { if (o.isMesh) o.castShadow = true; });
  jet.visible = false;
  scene.add(jet);
  renderJetCards();
}

function startFlight() {
  if (online) return;
  if (mode === 'duel') { startDuel(); return; }
  $('hudBottom').textContent = BOTTOM_SINGLE;
  $('duelDivider').classList.add('hidden');
  $('dTag1').classList.add('hidden');
  $('dTag2').classList.add('hidden');
  $('hudRight').classList.remove('hidden');
  $('hudRings').classList.remove('hidden');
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
    // Space Launch: straight up from the flat launch pad at the origin
    const launch = new THREE.Vector3(0, surfaceY(0, 0) + 3, 0);
    const up = UP.clone();
    resetPlayer(launch, quatFacing(up), Math.max(spec.minSpeed * 1.8, 110));
    lastRespawn = { pos: launch.clone(), q: quatFacing(up) };
    stopIdx = destIndex; routeScore = 0; stopStart = 0; fuel = 100;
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
  const ms = Math.round(elapsed * 1000);
  const best = loadBest();
  best.space = best.space || {};
  const prev = best.space[JETS[selected].id];
  const isBest = prev == null || routeScore > prev;
  if (isBest) { best.space[JETS[selected].id] = routeScore; saveBest(best); }
  setState('done');
  showHud(false);
  document.getElementById('doneEyebrow').textContent = 'SPACE ROUTE COMPLETE';
  document.getElementById('doneTitle').textContent = `${routeScore} pts`;
  document.getElementById('doneBody').innerHTML =
    `${JETS[selected].name} · ${planets.length - destIndex} stop${planets.length - destIndex === 1 ? '' : 's'} in ${(ms / 1000).toFixed(1)} s<br>` +
    (isBest ? '<b>New best route score</b>' : `Best: <b>${prev} pts</b>`);
}

// ---------- flight model ----------
// Inputs are smoothed (inertia), so the jet responds with weight instead of snapping.
// Pitch and roll rates drop a little at low speed. The wing-leveling assist is soft and fades out while you roll.
function flyStep(dt) {
  const spec = JETS[selected];
  const p = player;
  // Controls: S / Down = nose up, W / Up = nose down, D / Right = roll right, A / Left = roll left
  const pitchIn = (held('KeyS') || held('ArrowDown') ? 1 : 0) - (held('KeyW') || held('ArrowUp') ? 1 : 0);
  const rollIn = (held('KeyD') || held('ArrowRight') ? 1 : 0) - (held('KeyA') || held('ArrowLeft') ? 1 : 0);
  // Rates ease toward the stick position with a lag (about 0.45 s for roll, 0.35 s for pitch)
  ctl.pitch = pitchIn; ctl.roll = rollIn;
  ctl.pitchRate += (pitchIn * spec.pitchRate * 0.8 - ctl.pitchRate) * (1 - Math.exp(-dt / 0.35));
  ctl.rollRate += (rollIn * spec.rollRate * 0.75 - ctl.rollRate) * (1 - Math.exp(-dt / 0.45));
  const fuelOk = mode !== 'space' || fuel > 0;
  const boost = held('Space') && fuelOk;
  airbrakeOn = held('KeyX');
  if (held('ShiftLeft') || held('ShiftRight')) p.throttle = Math.min(1, p.throttle + dt * 0.7);
  if (held('ControlLeft') || held('ControlRight')) p.throttle = Math.max(0, p.throttle - dt * 0.7);

  const fwd = v1.set(0, 0, 1).applyQuaternion(p.q);
  let right = bodyRight(p.q, v2);
  const sf = clamp(0.55 + 0.45 * p.speed / spec.maxSpeed, 0.55, 1);

  if (Math.abs(ctl.pitchRate) > 0.001) p.q.premultiply(axisQuat(right, ctl.pitchRate * sf * dt));
  if (Math.abs(ctl.rollRate) > 0.001) p.q.premultiply(axisQuat(fwd, ctl.rollRate * dt));

  fwd.set(0, 0, 1).applyQuaternion(p.q);
  right = bodyRight(p.q, v2);
  let bank = Math.asin(clamp(right.y, -1, 1));
  if (assistOn) {
    const level = 1 - clamp(Math.abs(ctl.roll) * 3, 0, 1);
    if (level > 0) {
      p.q.premultiply(axisQuat(fwd, bank * 0.6 * level * dt));
      fwd.set(0, 0, 1).applyQuaternion(p.q);
      right = bodyRight(p.q, v2);
      bank = Math.asin(clamp(right.y, -1, 1));
    }
  }
  // Bank turns the nose (coordinated turn)
  p.q.premultiply(axisQuat(UP, bank * spec.yawGain * 0.42 * dt));

  if (p.speed < spec.minSpeed) {
    fwd.set(0, 0, 1).applyQuaternion(p.q);
    right = bodyRight(p.q, v2);
    p.q.premultiply(axisQuat(right, -0.6 * dt));
  }
  p.q.normalize();
  fwd.set(0, 0, 1).applyQuaternion(p.q);

  // Air density: 1 at the ground, 0 in space. Gravity and drag only apply in air.
  const alt = p.pos.y - surfaceY(p.pos.x, p.pos.z);
  const air = clamp(1 - (alt - 300) / 1000, 0, 1);

  const thrust = fuelOk ? p.throttle * spec.accel * (boost ? 1.5 : 1) : 0;
  if (mode === 'space') fuel = Math.max(0, fuel - (p.throttle * 0.35 + (boost ? 0.9 : 0)) * dt);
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

const prevPos = new THREE.Vector3();
function checkRings(from) {
  for (const r of rings) {
    if (r.passed || r.dead) continue;
    if (mode === 'run' && r.index !== nextRingIndex) continue;
    if (mode === 'free' && r.c.distanceToSquared(player.pos) > 260 * 260) continue;
    const d0 = v1.subVectors(from, r.c).dot(r.n);
    const d1 = v2.subVectors(player.pos, r.c).dot(r.n);
    if ((d0 < 0 && d1 >= 0) || (d0 > 0 && d1 <= 0)) {
      const t = d0 / (d0 - d1);
      const hit = v3.lerpVectors(from, player.pos, t).sub(r.c);
      hit.addScaledVector(r.n, -hit.dot(r.n));
      if (hit.length() < r.R * 0.92) ringPassed(r);
    }
  }
}

// Each planet on the route is a stop: arrive to score points and refuel.
function checkArrival() {
  const planet = planets[stopIdx];
  if (!planet || planet.c.distanceTo(player.pos) >= planet.r + 40) return;
  const pts = Math.max(100, 1000 - Math.round((elapsed - stopStart) * 4));
  routeScore += pts;
  stopStart = elapsed;
  fuel = 100;
  stopIdx++;
  if (stopIdx >= planets.length) { finishSpace(); return; }
  const next = planets[stopIdx].name.replace(/^the /, '');
  flashMsg(`${planet.name.replace(/^the /, '').toUpperCase()} REACHED`, `+${pts} pts · refuelled · next: ${next}`, 2400);
}

// ---------- targets ----------
function currentTarget() {
  if (mode === 'space') return planets[stopIdx] || null;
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

// Atmosphere: sky and fog fade to space as the rocket climbs
function updateAtmosphere() {
  if (mode === 'duel') { skyMesh.visible = true; stars.visible = false; scene.fog.near = 800; scene.fog.far = 7000; return 0; }
  const surf = surfaceY(player.pos.x, player.pos.z);
  const alt = player.pos.y - surf;
  const atm = clamp((alt - 250) / (SPACE_ALT - 250), 0, 1);
  skyMesh.visible = atm < 0.92;
  scene.fog.near = 800 + atm * 2000;
  scene.fog.far = 7000 + atm * 80000;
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
  if (mode === 'duel' && duel) { updateDuelHud(); return; }
  if (force) lastHudText = {};
  const kmh = Math.round(player.speed * 3.6);
  setText('hSpd', String(kmh));
  setText('hMach', (kmh / 1225).toFixed(2));
  const surf = surfaceY(player.pos.x, player.pos.z);
  const alt = Math.max(0, Math.round(player.pos.y - surf));
  setText('hAlt', alt >= 10000 ? (alt / 1000).toFixed(1) : String(alt));
  setText('hAltUnit', alt >= 10000 ? 'km' : 'm');
  $('hThr').style.width = Math.round(player.throttle * 100) + '%';
  $('hBrake').classList.toggle('hidden', !airbrakeOn);
  $('hFuel').style.width = (mode === 'space' ? Math.round(fuel) : 100) + '%';
  if (mode === 'space') {
    const pl = planets[Math.min(stopIdx, planets.length - 1)];
    setText('hMode', `ROUTE · STOP ${stopIdx - destIndex + 1}/${planets.length - destIndex} · TO ${pl.name.replace(/^the /, '').toUpperCase()}`);
  } else setText('hMode', mode === 'run' ? 'RING RUN' : 'FREE FLIGHT');
  setText('hTime', mode === 'free' ? Math.max(0, freeLeft).toFixed(0) : elapsed.toFixed(1));
  if (mode === 'run') {
    setText('hRings', `RINGS ${passedCount} / ${RUN_RINGS}`);
    setText('hScore', `GATE ${Math.min(passedCount + 1, RUN_RINGS)}`);
  } else if (mode === 'free') {
    setText('hRings', `RINGS ${passedCount}`);
    setText('hScore', `SCORE ${score}`);
  } else {
    const pl = planets[Math.min(stopIdx, planets.length - 1)];
    setText('hRings', `DIST ${(Math.max(0, pl.c.distanceTo(player.pos) - pl.r) / 1000).toFixed(1)} km`);
    setText('hScore', `${routeScore} PTS`);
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
      setText('hDist', Math.round(target.c.distanceTo(player.pos)).toLocaleString('en-US') + (mode === 'space' ? ' m' : ' m'));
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
    const agilePct = Math.round(spec.rollRate / 2.1 * 100);
    btn.innerHTML = `${spec.special ? '<span class="tag">SPECIAL</span>' : ''}<b>${spec.name}</b><small>${spec.role}</small>
      <div class="stats"><span>SPEED</span><i style="width:${clamp(speedPct, 15, 100)}%"></i><span>AGILITY</span><i style="width:${clamp(agilePct, 15, 100)}%"></i></div>`;
    btn.addEventListener('click', () => { if (i !== selected) setJet(i); else renderJetCards(); });
    list.appendChild(btn);
  });
}

function setMode(m) {
  if (online && !online.raceStarted) stopOnline();
  netMenu = false;
  mode = m;
  $('modeNet').setAttribute('aria-pressed', 'false');
  $('netRow').classList.add('hidden');
  $('startBtn').classList.remove('hidden');
  $('modeRun').setAttribute('aria-pressed', String(m === 'run'));
  $('modeFree').setAttribute('aria-pressed', String(m === 'free'));
  $('modeSpace').setAttribute('aria-pressed', String(m === 'space'));
  $('modeDuel').setAttribute('aria-pressed', String(m === 'duel'));
  $('destRow').classList.toggle('hidden', m !== 'space');
}

function buildDestButtons() {
  const box = $('destButtons');
  box.innerHTML = '';
  planets.forEach((p, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'dest-btn';
    b.setAttribute('aria-pressed', String(i === destIndex));
    const km = Math.round(p.c.distanceTo(LAUNCH) / 1000);
    b.innerHTML = `${p.name.replace(/^the /, '').toUpperCase()}<small>≈ ${km.toLocaleString('en-US')} km</small>`;
    b.addEventListener('click', () => setDest(i));
    box.appendChild(b);
  });
}

function setDest(i) {
  destIndex = i;
  document.querySelectorAll('#destButtons button').forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)));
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
function goMenu() { stopOnline(); setState('menu'); showHud(false); $('hArrow').classList.add('hidden'); $('duelDivider').classList.add('hidden'); }

$('startBtn').addEventListener('click', () => startFlight());
$('modeRun').addEventListener('click', () => setMode('run'));
$('modeFree').addEventListener('click', () => setMode('free'));
$('modeSpace').addEventListener('click', () => setMode('space'));
$('modeDuel').addEventListener('click', () => setMode('duel'));
$('assistToggle').addEventListener('change', e => { assistOn = e.target.checked; });
$('resumeBtn').addEventListener('click', resume);
$('pauseRestart').addEventListener('click', () => startFlight());
$('pauseMenu').addEventListener('click', goMenu);
$('doneRestart').addEventListener('click', () => (online ? goMenu() : startFlight()));
$('doneMenu').addEventListener('click', goMenu);

window.addEventListener('resize', applySize);

// ---------- duel: two pilots, one screen, first to finish 20 rings ----------
const DUEL_KEYS_1 = { pitchUp: 'KeyS', pitchDown: 'KeyW', rollRight: 'KeyD', rollLeft: 'KeyA', thrUp: 'ShiftLeft', thrDn: 'ControlLeft', boost: 'Space', brake: 'KeyX' };
const DUEL_KEYS_2 = { pitchUp: 'ArrowDown', pitchDown: 'ArrowUp', rollRight: 'ArrowRight', rollLeft: 'ArrowLeft', thrUp: 'ShiftRight', thrDn: 'ControlRight', boost: 'Numpad0', brake: 'NumpadDecimal' };
const BOTTOM_SINGLE = 'S/W pitch · A/D roll · Shift/Ctrl throttle · X airbrake · Space afterburner · C camera · P pause · R restart · M menu';
const BOTTOM_DUEL = 'P1: W/S pitch · A/D roll · Shift/Ctrl · Space · X    P2: ↑/↓ · ←/→ · Right Shift/Ctrl · Num 0 · Num . · P pause · M menu';

function makePilot(idx, label, keys, pos, dir) {
  const jetMesh = buildJet(JETS[idx]);
  jetMesh.traverse(o => { if (o.isMesh) o.castShadow = true; });
  scene.add(jetMesh);
  const q = quatFacing(dir);
  return {
    idx, label, keys, jet: jetMesh, cam: new THREE.PerspectiveCamera(65, 1, 0.5, 90000),
    pos: pos.clone(), q, speed: JETS[idx].minSpeed * 1.4, throttle: 0.75,
    ctl: { pitchRate: 0, rollRate: 0 }, airbrake: false,
    next: 0, passed: 0, finishMs: null, crashAt: -1,
    last: { pos: pos.clone(), q: q.clone() }, fov: 65, camInit: false,
  };
}

// One flight step for a duel pilot. Returns a crash reason or null.
function stepPilot(P, dt) {
  const spec = JETS[P.idx];
  const k = P.keys;
  const pitchIn = (held(k.pitchUp) ? 1 : 0) - (held(k.pitchDown) ? 1 : 0);
  const rollIn = (held(k.rollRight) ? 1 : 0) - (held(k.rollLeft) ? 1 : 0);
  P.ctl.pitchRate += (pitchIn * spec.pitchRate * 0.8 - P.ctl.pitchRate) * (1 - Math.exp(-dt / 0.35));
  P.ctl.rollRate += (rollIn * spec.rollRate * 0.75 - P.ctl.rollRate) * (1 - Math.exp(-dt / 0.45));
  const boost = held(k.boost);
  P.airbrake = held(k.brake);
  if (held(k.thrUp)) P.throttle = Math.min(1, P.throttle + dt * 0.7);
  if (held(k.thrDn)) P.throttle = Math.max(0, P.throttle - dt * 0.7);

  const q = P.q, p = P.pos;
  const fwd = v1.set(0, 0, 1).applyQuaternion(q);
  let right = bodyRight(q, v2);
  const sf = clamp(0.55 + 0.45 * P.speed / spec.maxSpeed, 0.55, 1);
  if (Math.abs(P.ctl.pitchRate) > 0.001) q.premultiply(axisQuat(right, P.ctl.pitchRate * sf * dt));
  if (Math.abs(P.ctl.rollRate) > 0.001) q.premultiply(axisQuat(fwd, P.ctl.rollRate * dt));
  fwd.set(0, 0, 1).applyQuaternion(q);
  right = bodyRight(q, v2);
  let bank = Math.asin(clamp(right.y, -1, 1));
  if (assistOn) {
    const level = 1 - clamp(Math.abs(rollIn) * 3, 0, 1);
    if (level > 0) {
      q.premultiply(axisQuat(fwd, bank * 0.6 * level * dt));
      fwd.set(0, 0, 1).applyQuaternion(q);
      right = bodyRight(q, v2);
      bank = Math.asin(clamp(right.y, -1, 1));
    }
  }
  q.premultiply(axisQuat(UP, bank * spec.yawGain * 0.42 * dt));
  if (P.speed < spec.minSpeed) {
    fwd.set(0, 0, 1).applyQuaternion(q);
    right = bodyRight(q, v2);
    q.premultiply(axisQuat(right, -0.6 * dt));
  }
  q.normalize();
  fwd.set(0, 0, 1).applyQuaternion(q);

  const alt = p.y - surfaceY(p.x, p.z);
  const air = clamp(1 - (alt - 300) / 1000, 0, 1);
  const thrust = P.throttle * spec.accel * (boost ? 1.5 : 1);
  const drag = spec.accel * Math.pow(P.speed / spec.maxSpeed, 2) * (0.25 + 0.75 * air);
  P.speed += (thrust - drag - 14 * fwd.y * air) * dt;
  if (P.airbrake) P.speed -= (P.speed * 2.4 + 30) * dt;
  P.speed = clamp(P.speed, spec.minSpeed * 0.5, spec.maxSpeed * (boost ? 1.22 : 1));
  p.addScaledVector(fwd, P.speed * dt);

  if (Math.abs(p.x) > WORLD_HALF || Math.abs(p.z) > WORLD_HALF) return 'Turn back into the zone';
  const surf = surfaceY(p.x, p.z);
  if (p.y < surf + 2.5) { p.y = surf + 2.5; return 'Terrain impact'; }
  P.jet.position.copy(p);
  P.jet.quaternion.copy(q);
  P.jet.userData.exhaust.scale.set(1, 0.5 + P.throttle * 0.6 + (boost ? 0.7 : 0), 1);
  return null;
}

// A pilot counts a ring only when they pass it in order
function checkDuelRings(P, from) {
  const r = rings[P.next];
  if (!r) return;
  const d0 = v1.subVectors(from, r.c).dot(r.n);
  const d1 = v2.subVectors(P.pos, r.c).dot(r.n);
  if ((d0 < 0 && d1 >= 0) || (d0 > 0 && d1 <= 0)) {
    const t = d0 / (d0 - d1);
    const hit = v3.lerpVectors(from, P.pos, t).sub(r.c);
    hit.addScaledVector(r.n, -hit.dot(r.n));
    if (hit.length() < r.R * 0.92) {
      P.next++;
      P.passed++;
      P.last = { pos: r.c.clone(), q: quatFacing(r.n) };
      r.hits = (r.hits || 0) + 1;
      if (r.hits >= 2) r.mesh.material.color.set(0x7dff9b);
      if (P.next >= RUN_RINGS && P.finishMs == null) P.finishMs = Math.round(duelT * 1000);
    }
  }
}

function respawnPilot(P) {
  const dir = v1.set(0, 0, 1).applyQuaternion(P.last.q);
  P.pos.copy(P.last.pos).addScaledVector(dir, -35);
  P.pos.y = Math.max(P.pos.y, surfaceY(P.pos.x, P.pos.z) + 60);
  P.q.copy(P.last.q);
  P.speed = JETS[P.idx].minSpeed * 1.4;
  P.throttle = 0.75;
  P.ctl.pitchRate = 0; P.ctl.rollRate = 0;
  P.crashAt = -1;
  P.camInit = false;
}

function startDuel(netInfo) {
  clearRings();
  if (duel) for (const P of duel.p) scene.remove(P.jet);
  const course = netInfo ? withSeed(netInfo.seed, () => makeCourse(RUN_RINGS)) : makeCourse(RUN_RINGS);
  rings = course.ringsOut;
  for (const r of rings) ringGroup.add(r.mesh);
  const dir = course.startDir.clone();
  const side = new THREE.Vector3(-dir.z, 0, dir.x);
  const base = course.start.clone();
  base.y = Math.max(base.y, surfaceY(base.x, base.z) + 60);
  const me = netInfo ? netInfo.seat - 1 : 0;
  const idx = [selected, (selected + 1) % JETS.length];
  if (netInfo) { idx[me] = selected; idx[1 - me] = netInfo.remoteIdx; }
  const labels = netInfo ? (me === 0 ? ['YOU', 'FRIEND'] : ['FRIEND', 'YOU']) : ['P1', 'P2'];
  const keys = netInfo ? [DUEL_KEYS_1, DUEL_KEYS_1] : [DUEL_KEYS_1, DUEL_KEYS_2];
  duel = {
    done: false,
    net: netInfo ? { me } : null,
    p: [
      makePilot(idx[0], labels[0], keys[0], base.clone().addScaledVector(side, 9), dir),
      makePilot(idx[1], labels[1], keys[1], base.clone().addScaledVector(side, -9), dir),
    ],
  };
  duelT = 0;
  jet.visible = false;
  if (!netInfo) $('duelDivider').classList.remove('hidden');
  $('dTag1').classList.remove('hidden');
  $('dTag2').classList.remove('hidden');
  $('hudBottom').textContent = netInfo ? BOTTOM_ONLINE : BOTTOM_DUEL;
  setState('countdown');
  showHud(true);
  updateHud(true);
}

function updateDuel(dt) {
  duelT += dt;
  if (duel.net) { updateNetDuel(dt); return; }
  for (const P of duel.p) {
    if (P.finishMs != null) continue;
    if (P.crashAt >= 0) { if (duelT - P.crashAt > 1.5) respawnPilot(P); continue; }
    const prev = P.pos.clone();
    const reason = stepPilot(P, dt);
    if (reason) { P.crashAt = duelT; flashMsg(`${P.label} CRASH`, reason, 1200); continue; }
    checkDuelRings(P, prev);
  }
  const fin = duel.p.filter(P => P.finishMs != null);
  if (!duel.done && fin.length && (fin.length === duel.p.length || duelT - fin[0].finishMs / 1000 > 20)) endDuel();
}

function endDuel() {
  duel.done = true;
  const fin = duel.p.filter(P => P.finishMs != null).sort((a, b) => a.finishMs - b.finishMs);
  const lines = duel.p.map(P => `${P.label} · ${JETS[P.idx].name}: ${P.finishMs != null ? (P.finishMs / 1000).toFixed(2) + ' s' : 'not finished'}`);
  $('duelDivider').classList.add('hidden');
  $('dTag1').classList.add('hidden');
  $('dTag2').classList.add('hidden');
  setState('done');
  showHud(false);
  document.getElementById('doneEyebrow').textContent = 'DUEL COMPLETE';
  document.getElementById('doneTitle').textContent = `${fin[0].label} wins`;
  document.getElementById('doneBody').innerHTML = lines.join('<br>');
}

function updateDuelCams(dt) { for (const P of duel.p) updateChase(P, dt); }

function updateChase(P, dt) {
  const spec = JETS[P.idx];
  const fwd = v1.set(0, 0, 1).applyQuaternion(P.q);
  const speedT = clamp(P.speed / spec.maxSpeed, 0, 1.2);
  const back = v2.copy(fwd).multiplyScalar(-(24 + speedT * 8));
  const desired = v3.copy(P.pos).add(back).addScaledVector(UP, 7 + speedT * 2);
  if (!P.camInit) { P.cam.position.copy(desired); P.camInit = true; }
  else P.cam.position.lerp(desired, 1 - Math.exp(-dt * 6));
  P.cam.lookAt(v2.copy(P.pos).addScaledVector(fwd, 14));
  P.fov += (62 + speedT * 20 - P.fov) * (1 - Math.exp(-dt * 4));
  if (Math.abs(P.cam.fov - P.fov) > 0.05) { P.cam.fov = P.fov; P.cam.updateProjectionMatrix(); }
}

function updateDuelHud() {
  setText('hMode', 'DUEL · RING RUN');
  setText('hTime', duelT.toFixed(1));
  setText('hRegion', duel.net ? 'ONLINE · FIRST TO 20 RINGS WINS' : 'FIRST TO 20 RINGS WINS');
  $('hudRight').classList.add('hidden');
  $('hudRings').classList.add('hidden');
  $('hArrow').classList.add('hidden');
  duel.p.forEach((P, i) => setText(`dTag${i + 1}`, `${P.label} · ${JETS[P.idx].name} · ${Math.round(P.speed * 3.6)} km/h · RING ${P.passed}/${RUN_RINGS}${P.crashAt >= 0 ? ' · CRASHED' : ''}`));
}

function renderDuel() {
  const W = window.innerWidth, H = window.innerHeight, half = H / 2;
  if (duel.net) {
    const P = duel.p[duel.net.me];
    renderer.setViewport(0, 0, W, H);
    P.cam.aspect = W / H;
    P.cam.updateProjectionMatrix();
    skyMesh.position.copy(P.cam.position);
    stars.position.copy(P.cam.position);
    renderer.render(scene, P.cam);
    return;
  }
  renderer.setScissorTest(true);
  duel.p.forEach((P, i) => {
    const y = i === 0 ? half : 0;
    renderer.setViewport(0, y, W, half);
    renderer.setScissor(0, y, W, half);
    P.cam.aspect = W / half;
    P.cam.updateProjectionMatrix();
    skyMesh.position.copy(P.cam.position);
    stars.position.copy(P.cam.position);
    renderer.render(scene, P.cam);
  });
  renderer.setScissorTest(false);
  renderer.setViewport(0, 0, W, H);
}

// ---------- online duel: two friends, one 6-letter room code ----------
// Each player flies on their own screen. The server (Supabase RPC ascent_jet_sync) keeps
// the latest state of both players and decides the winner: the first finish report wins.
const BOTTOM_ONLINE = 'W/S pitch · A/D roll · Shift/Ctrl throttle · X airbrake · Space afterburner · P pause · M menu';
const netV = new THREE.Vector3(), netQ = new THREE.Quaternion();

function withSeed(seed, fn) {
  const real = Math.random;
  Math.random = mulberry32(seed);
  try { return fn(); } finally { Math.random = real; }
}

// Random token per tab. Only its hash is stored on the server.
function netToken() {
  let t = null;
  try { t = sessionStorage.getItem('ascent-jet-token-v1'); } catch (e) {}
  if (!t || t.length < 32) {
    const b = new Uint8Array(24);
    crypto.getRandomValues(b);
    t = Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
    try { sessionStorage.setItem('ascent-jet-token-v1', t); } catch (e) {}
  }
  return t;
}

function netRpc(fn, args) {
  const c = window.ASCENT_MULTIPLAYER;
  if (!c || !c.url || !c.anonKey) return Promise.reject(new Error('Online play is not set up on this site yet.'));
  return fetch(c.url + '/rest/v1/rpc/' + fn, {
    method: 'POST',
    headers: { apikey: c.anonKey, 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(args),
  }).catch(() => { throw new Error('Could not reach the room server. Check your connection.'); })
    .then(async res => {
      const text = await res.text();
      let data = null;
      try { data = text ? JSON.parse(text) : null; } catch (e) { data = text; }
      if (!res.ok) throw new Error((data && (data.message || data.hint)) || 'The room did not respond. Try again.');
      return data;
    });
}

function newOnline(r, token) {
  return {
    code: r.code, seat: r.seat, seed: r.seed, token,
    status: 'waiting', guestJoined: false, remote: null,
    startAsk: false, raceStarted: false, closed: false, winner: null,
    busy: false, fails: 0, err: '', timer: null,
  };
}

// Local pilot's state, sent to the friend every tick
function netLocalState() {
  const s = { j: selected };
  if (duel && duel.net) {
    const P = duel.p[duel.net.me];
    s.p = P.pos.toArray().map(v => +v.toFixed(1));
    s.q = P.q.toArray().map(v => +v.toFixed(4));
    s.s = Math.round(P.speed);
    s.n = P.next;
    s.c = P.crashAt >= 0 ? 1 : 0;
    if (P.finishMs != null) s.f = P.finishMs;
  }
  return s;
}

function setNetInfo(text, isErr) {
  const el = $('netInfo');
  el.textContent = text;
  el.classList.toggle('err', !!isErr);
}

function updateNetUi() {
  const o = online;
  $('netIdle').classList.toggle('hidden', !!o);
  $('netCodeBox').classList.toggle('hidden', !o);
  $('netStart').classList.toggle('hidden', !(o && o.seat === 1));
  if (!o) { setNetInfo('Create a room and send the code to your friend, or type their code.'); return; }
  $('netCodeBox').textContent = `ROOM ${o.code}`;
  $('netStart').disabled = o.startAsk || o.status !== 'ready';
  let info;
  if (o.seat === 1) {
    info = o.status === 'ready' ? 'Your friend is in. Press START RACE when you are ready.'
      : 'Send this code to your friend. Waiting for them to join…';
    if (o.startAsk) info = 'Starting the race…';
  } else {
    info = o.status === 'waiting' ? 'Joined. Waiting for the host to start…' : 'Joined. Get ready to fly.';
  }
  if (o.err) { setNetInfo(o.err, true); return; }
  setNetInfo(info);
}

async function netCreate() {
  if (online || netPending) return;
  netPending = true;
  setNetInfo('Creating a room…');
  const token = netToken();
  try {
    const r = await netRpc('ascent_jet_create', { p_token: token });
    online = newOnline(r, token);
    online.timer = setInterval(netTick, 250);
  } catch (e) {
    setNetInfo(e.message, true);
  } finally {
    netPending = false;
    if (online) updateNetUi();
  }
}

async function netJoinClick() {
  if (online || netPending) return;
  const code = $('netCode').value.trim().toUpperCase();
  if (!/^[A-Z2-9]{6}$/.test(code)) { setNetInfo('Enter the 6-character room code (letters and digits, no 0, 1, I or O).', true); return; }
  netPending = true;
  setNetInfo('Joining…');
  const token = netToken();
  try {
    const r = await netRpc('ascent_jet_join', { p_code: code, p_token: token });
    online = newOnline(r, token);
    online.timer = setInterval(netTick, 250);
  } catch (e) {
    setNetInfo(e.message, true);
  } finally {
    netPending = false;
    if (online) updateNetUi();
  }
}

async function netTick() {
  const o = online;
  if (!o || o.busy || o.closed) return;
  o.busy = true;
  try {
    const r = await netRpc('ascent_jet_sync', {
      p_code: o.code, p_token: o.token, p_state: netLocalState(), p_start: o.startAsk,
    });
    if (online !== o) return;
    o.fails = 0;
    o.err = '';
    o.status = r.status;
    o.guestJoined = r.guestJoined;
    o.remote = r.remote || null;
    if (r.status === 'racing' && !o.raceStarted) beginNetRace(o, r);
    if (r.winner != null && o.raceStarted && !o.closed) endNetDuel(o, r.winner, r.winnerMs);
    updateNetUi();
  } catch (e) {
    if (online !== o) return;
    o.fails++;
    o.err = e.message;
    if (o.fails >= 12) {
      o.closed = true;
      clearInterval(o.timer);
      o.err = 'Lost the connection to the room. ' + e.message;
    }
    updateNetUi();
  } finally {
    o.busy = false;
  }
}

function beginNetRace(o, r) {
  o.raceStarted = true;
  const remoteIdx = r.remote && typeof r.remote.j === 'number' ? r.remote.j : (selected + 1) % JETS.length;
  $('netRow').classList.add('hidden');
  $('pauseRestart').classList.add('hidden');
  startDuel({ seed: r.seed, seat: o.seat, remoteIdx });
  $('dTag2').style.top = '196px';
  $('hudBottom').textContent = BOTTOM_ONLINE;
}

// Remote pilot is driven by the friend's reported state. The local pilot is simulated as usual.
function updateNetDuel(dt) {
  const me = duel.net.me;
  const P = duel.p[me];
  if (P.finishMs == null) {
    if (P.crashAt >= 0) {
      if (duelT - P.crashAt > 1.5) respawnPilot(P);
    } else {
      const prev = P.pos.clone();
      const reason = stepPilot(P, dt);
      if (reason) { P.crashAt = duelT; flashMsg('CRASH', reason, 1200); }
      else checkDuelRings(P, prev);
    }
  }
  const R = duel.p[1 - me];
  const rs = online && online.remote;
  if (rs) {
    if (typeof rs.s === 'number') R.speed = rs.s;
    if (typeof rs.n === 'number') { R.next = rs.n; R.passed = rs.n; }
    if (rs.c) { if (R.crashAt < 0) R.crashAt = duelT; }
    else R.crashAt = -1;
    if (typeof rs.f === 'number' && R.finishMs == null) R.finishMs = rs.f;
    if (Array.isArray(rs.p) && rs.p.length === 3 && Array.isArray(rs.q) && rs.q.length === 4) {
      duel.net.target = { p: rs.p, q: rs.q };
    }
  }
  const tg = duel.net.target;
  if (tg) {
    if (!duel.net.placed) {
      R.pos.set(tg.p[0], tg.p[1], tg.p[2]);
      R.q.set(tg.q[0], tg.q[1], tg.q[2], tg.q[3]).normalize();
      duel.net.placed = true;
    } else {
      const k = 1 - Math.exp(-dt * 9);
      R.pos.lerp(netV.set(tg.p[0], tg.p[1], tg.p[2]), k);
      R.q.slerp(netQ.set(tg.q[0], tg.q[1], tg.q[2], tg.q[3]).normalize(), k);
    }
    R.jet.position.copy(R.pos);
    R.jet.quaternion.copy(R.q);
  }
}

function endNetDuel(o, winnerSeat, winnerMs) {
  o.closed = true;
  o.winner = winnerSeat;
  clearInterval(o.timer);
  duel.done = true;
  const me = duel.net.me;
  const youWin = winnerSeat === o.seat;
  const mine = duel.p[me], theirs = duel.p[1 - me];
  const theirRings = o.remote && typeof o.remote.n === 'number' ? o.remote.n : theirs.passed;
  const myLine = `You · ${JETS[mine.idx].name}: ${youWin ? (winnerMs / 1000).toFixed(2) + ' s' : mine.passed + ' / ' + RUN_RINGS + ' rings'}`;
  const theirLine = `Friend · ${JETS[theirs.idx].name}: ${youWin ? theirRings + ' / ' + RUN_RINGS + ' rings' : (winnerMs / 1000).toFixed(2) + ' s'}`;
  $('duelDivider').classList.add('hidden');
  $('dTag1').classList.add('hidden');
  $('dTag2').classList.add('hidden');
  setState('done');
  showHud(false);
  $('doneEyebrow').textContent = 'ONLINE DUEL COMPLETE';
  $('doneTitle').textContent = youWin ? 'You win' : 'Your friend wins';
  $('doneBody').innerHTML = [myLine, theirLine].join('<br>');
  $('doneRestart').textContent = 'BACK TO MENU';
}

function stopOnline() {
  if (!online) return;
  clearInterval(online.timer);
  online = null;
  if (duel && duel.net) { for (const P of duel.p) scene.remove(P.jet); duel = null; }
  $('pauseRestart').classList.remove('hidden');
  $('doneRestart').textContent = 'FLY AGAIN';
  $('netRow').classList.toggle('hidden', !netMenu);
  updateNetUi();
}

function selectNet() {
  setMode('duel');
  netMenu = true;
  $('modeDuel').setAttribute('aria-pressed', 'false');
  $('modeNet').setAttribute('aria-pressed', 'true');
  $('netRow').classList.remove('hidden');
  $('startBtn').classList.add('hidden');
  updateNetUi();
}

$('modeNet').addEventListener('click', selectNet);
$('netCreate').addEventListener('click', netCreate);
$('netJoin').addEventListener('click', netJoinClick);
$('netCode').addEventListener('input', e => { e.target.value = e.target.value.toUpperCase(); });
$('netCode').addEventListener('keydown', e => { if (e.key === 'Enter') netJoinClick(); });
$('netStart').addEventListener('click', () => {
  if (online && online.seat === 1 && online.status === 'ready' && !online.startAsk) { online.startAsk = true; updateNetUi(); }
});

// ---------- main loop ----------
const clock = new THREE.Clock();
const sunTarget = new THREE.Vector3();

function updateSun() {
  sunTarget.copy(mode === 'duel' && duel ? duel.p[0].pos : player.pos);
  sun.target.position.copy(sunTarget);
  sun.position.copy(sunTarget).addScaledVector(SUN_DIR, 500);
}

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
  } else if (state === 'play' && mode === 'duel') {
    updateDuel(dt);
    updateHud();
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
        for (const r of rings) if (!r.passed && r.c.distanceTo(player.pos) > 500) { r.dead = true; ringGroup.remove(r.mesh); }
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

  // Sky, stars and sun follow the camera and aircraft
  skyMesh.position.copy(camera.position);
  stars.position.copy(camera.position);
  updateSun();
  updateAtmosphere();

  // Planets turn slowly
  for (const p of planets) p.mesh.rotation.y += p.spin * dt;

  // Navigation lights blink
  const now = performance.now() / 1000;
  if (jet && jet.userData.navs && jet.userData.navs.length >= 2) {
    const navs = jet.userData.navs;
    const on = Math.sin(now * 7) > 0;
    navs[0].color.setHex(on ? 0xff3344 : 0x4a1520);
    navs[1].color.setHex(on ? 0x2a4a33 : 0x33ff77);
  }
  if (mode === 'duel' && duel) updateDuelCams(dt);
  // Ring pulse and highlight (single player and space; duel colours its own rings)
  const pulse = 1 + Math.sin(performance.now() / 160) * 0.05;
  const nextRing = mode === 'space' ? null : currentTarget();
  for (const r of (mode === 'duel' ? [] : rings)) {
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
  if (mode === 'duel' && duel) renderDuel();
  else renderer.render(scene, camera);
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
  buildDestButtons();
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
        surf: surfaceY(player.pos.x, player.pos.z), rings: rings.length, camMode, assistOn, airbrakeOn, quality, throttle: player.throttle,
        stop: stopIdx, routeScore, fuel };
    },
    start(index, m, dest) { if (dest != null) setDest(dest); setMode(m); setJet(index); startFlight(); },
    setMode,
    setDest,
    setJet,
    setAssist(on) { assistOn = on; $('assistToggle').checked = on; },
    toMenu: goMenu,
    scene,
    skyMesh,
    duelState: () => (duel ? duel.p.map(P => ({ label: P.label, next: P.next, passed: P.passed, pos: P.pos.toArray(), crashAt: P.crashAt, finishMs: P.finishMs, speed: P.speed })) : null),
    duelRing: i => (rings[i] ? { c: rings[i].c.toArray(), n: rings[i].n.toArray() } : null),
    duelPlace: (i, pos, dir) => { const P = duel.p[i]; P.pos.set(...pos); P.q.copy(quatFacing(new THREE.Vector3(...dir))); P.speed = JETS[P.idx].minSpeed * 1.4; P.crashAt = -1; P.camInit = false; },
    duelSetNext: (i, n) => { duel.p[i].next = n; },
    netState: () => (online ? { code: online.code, seat: online.seat, status: online.status, raceStarted: online.raceStarted, winner: online.winner, remoteJ: online.remote && online.remote.j, err: online.err } : null),
    camera: () => camera.position.toArray(),
    fwdCam: () => camera.getWorldDirection(new THREE.Vector3()).toArray(),
    landmarks: LANDMARKS,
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
