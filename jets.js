/*
 * ASCENT · Jet Run
 * Arcade 3D flight: pick a jet (or a rocket), fly through rings.
 * Three.js is vendored in vendor/three (MIT licence, see LICENSE-three.txt).
 */
import * as THREE from './vendor/three/three.module.min.js';

const BEST_KEY = 'ascent-jets-best-v1';
const RUN_RINGS = 20;
const FREE_SECONDS = 120;
const RING_R = 14;
const WORLD_HALF = 1100;

const JETS = [
  { id: 'fa18', name: 'F/A-18 Super Hornet', role: 'Carrier multirole', color: 0x9aa3ad, accent: 0x3a4a63,
    maxSpeed: 170, minSpeed: 38, accel: 58, pitchRate: 1.25, rollRate: 2.2, yawGain: 1.1,
    shape: { len: 13, rad: 0.85, span: 5.6, chord: 5.2, sweep: 2.4, tail: 'twin', tailH: 2.6, nozzles: 2 } },
  { id: 'f16', name: 'F-16 Fighting Falcon', role: 'Agile fighter', color: 0xb9bec4, accent: 0x52627a,
    maxSpeed: 175, minSpeed: 36, accel: 60, pitchRate: 1.45, rollRate: 2.6, yawGain: 1.2,
    shape: { len: 11.5, rad: 0.7, span: 5.0, chord: 4.4, sweep: 1.6, tail: 'single', tailH: 2.6, nozzles: 1 } },
  { id: 'f22', name: 'F-22 Raptor', role: 'Stealth air dominance', color: 0x4b5260, accent: 0x2a303b,
    maxSpeed: 200, minSpeed: 40, accel: 64, pitchRate: 1.2, rollRate: 2.0, yawGain: 1.0,
    shape: { len: 14, rad: 1.0, span: 6.2, chord: 6.0, sweep: 3.0, tail: 'twin', tailH: 2.9, nozzles: 2 } },
  { id: 'f35', name: 'F-35 Lightning II', role: 'Stealth multirole', color: 0x6f7f91, accent: 0x2c3b4d,
    maxSpeed: 185, minSpeed: 38, accel: 58, pitchRate: 1.3, rollRate: 2.3, yawGain: 1.05,
    shape: { len: 12.5, rad: 0.9, span: 6.4, chord: 5.0, sweep: 2.8, tail: 'twin-small', tailH: 2.0, nozzles: 1 } },
  { id: 'rocket', name: 'Sprint Rocket', role: 'Fastest, least agile', color: 0xe9edf2, accent: 0xff6677,
    maxSpeed: 240, minSpeed: 60, accel: 90, pitchRate: 0.9, rollRate: 1.6, yawGain: 0.7,
    shape: { len: 9, rad: 0.6, rocket: true } },
];

// ---------- terrain ----------
function groundH(x, z) {
  return 14 * Math.sin(x * 0.0045 + 1.3) * Math.cos(z * 0.0052)
    + 7 * Math.sin(x * 0.013 - z * 0.009 + 0.4)
    + 3.2 * Math.cos(z * 0.031 + x * 0.017)
    - 1;
}
function surfaceY(x, z) { return Math.max(groundH(x, z), 0); }

// ---------- helpers ----------
const UP = new THREE.Vector3(0, 1, 0);
const Z_AXIS = new THREE.Vector3(0, 0, 1);
const X_AXIS = new THREE.Vector3(1, 0, 0);
const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3();
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const axisQuat = (axis, angle) => new THREE.Quaternion().setFromAxisAngle(axis, angle);

function mulberry32(seed) {
  return function () {
    seed |= 0; seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

// The pilot's right-hand wing direction in world space (body axis, follows roll).
// The nose is local +Z, so the right wing is local -X.
function bodyRight(q, out) {
  return out.set(-1, 0, 0).applyQuaternion(q).normalize();
}

function loadBest() {
  try { return JSON.parse(localStorage.getItem(BEST_KEY)) || {}; } catch (e) { return {}; }
}
function saveBest(best) {
  try { localStorage.setItem(BEST_KEY, JSON.stringify(best)); } catch (e) {}
}

// ---------- renderer / scene ----------
const stage = document.getElementById('stage');
let renderer = null;
try {
  renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
} catch (e) {
  renderer = null;
}
if (!renderer) {
  document.getElementById('webglNotice').classList.remove('hidden');
  throw new Error('WebGL unavailable');
}
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xbfd9ef, 500, 2000);
const camera = new THREE.PerspectiveCamera(65, window.innerWidth / window.innerHeight, 0.3, 4000);

// Sky dome: vertex colours from deep blue (top) to pale horizon (bottom).
{
  const sky = new THREE.SphereGeometry(3500, 32, 16);
  const cols = new Float32Array(sky.attributes.position.count * 3);
  const top = new THREE.Color(0x1d5a9c), mid = new THREE.Color(0x8cc0ec), low = new THREE.Color(0xcfe7fb);
  const c = new THREE.Color();
  for (let i = 0; i < sky.attributes.position.count; i++) {
    const y = sky.attributes.position.getY(i) / 3500;
    if (y > 0) c.copy(mid).lerp(top, Math.min(1, y * 1.6));
    else c.copy(mid).lerp(low, Math.min(1, -y * 4));
    cols.set([c.r, c.g, c.b], i * 3);
  }
  sky.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  scene.add(new THREE.Mesh(sky, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false })));
}

scene.add(new THREE.HemisphereLight(0xdcefff, 0x3b5a2a, 1.05));
const sun = new THREE.DirectionalLight(0xffffff, 1.7);
sun.position.set(300, 500, 200);
scene.add(sun);

// Terrain
const TERRAIN = 2400;
{
  const tg = new THREE.PlaneGeometry(TERRAIN, TERRAIN, 150, 150);
  tg.rotateX(-Math.PI / 2);
  const pos = tg.attributes.position;
  const cols = new Float32Array(pos.count * 3);
  const sand = new THREE.Color(0xd8c48a), grass = new THREE.Color(0x5f8f3a), dark = new THREE.Color(0x46702c),
    rock = new THREE.Color(0x7a7468), snow = new THREE.Color(0xf2f5f7), water = new THREE.Color(0x1d5d8c);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i), h = groundH(x, z);
    pos.setY(i, h);
    if (h < 0.8) c.copy(h < 0 ? water : sand);
    else if (h < 8) c.copy(grass);
    else if (h < 16) c.copy(dark);
    else if (h < 23) c.copy(rock);
    else c.copy(snow);
    cols.set([c.r, c.g, c.b], i * 3);
  }
  tg.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  tg.computeVertexNormals();
  scene.add(new THREE.Mesh(tg, new THREE.MeshLambertMaterial({ vertexColors: true })));

  const sea = new THREE.PlaneGeometry(TERRAIN, TERRAIN);
  sea.rotateX(-Math.PI / 2);
  const seaMesh = new THREE.Mesh(sea, new THREE.MeshLambertMaterial({ color: 0x1d5d8c, transparent: true, opacity: 0.82 }));
  seaMesh.position.y = 0.05;
  scene.add(seaMesh);
}

// Clouds
{
  const rng = mulberry32(7);
  const cloudMat = new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.88 });
  for (let i = 0; i < 46; i++) {
    const g = new THREE.Group();
    const n = 4 + Math.floor(rng() * 4);
    for (let k = 0; k < n; k++) {
      const s = new THREE.Mesh(new THREE.SphereGeometry(14 + rng() * 14, 12, 8), cloudMat);
      s.position.set((rng() - 0.5) * 60, (rng() - 0.5) * 8, (rng() - 0.5) * 30);
      s.scale.y = 0.6;
      g.add(s);
    }
    g.position.set((rng() - 0.5) * 2200, 130 + rng() * 120, (rng() - 0.5) * 2200);
    scene.add(g);
  }
}

// ---------- jet models (nose along +Z, up +Y) ----------
function buildJet(spec) {
  const s = spec.shape;
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: spec.color, metalness: 0.35, roughness: 0.45, side: THREE.DoubleSide });
  const accentMat = new THREE.MeshStandardMaterial({ color: spec.accent, metalness: 0.2, roughness: 0.6, side: THREE.DoubleSide });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1a1d24, metalness: 0.5, roughness: 0.6 });
  const canopyMat = new THREE.MeshStandardMaterial({ color: 0x0d2a48, metalness: 0.8, roughness: 0.1, emissive: 0x06182c });
  const L = s.len, R = s.rad;

  // Fuselage (lathe around Y, rotated so the nose points to +Z)
  let profile;
  if (s.rocket) {
    profile = [[0.01, -L / 2], [R * 0.95, -L / 2 + 0.2], [R, -L * 0.15], [R, L * 0.2], [R * 0.9, L * 0.3], [R * 0.45, L * 0.42], [0.01, L / 2]];
  } else {
    profile = [[0.01, -L / 2], [R * 0.85, -L / 2 + 0.3], [R, -L * 0.22], [R * 1.05, 0], [R * 0.92, L * 0.22], [R * 0.6, L * 0.36], [R * 0.2, L * 0.46], [0.01, L / 2]];
  }
  const fus = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 28);
  fus.rotateX(Math.PI / 2);
  group.add(new THREE.Mesh(fus, s.rocket ? accentMat : bodyMat));

  if (s.rocket) {
    // Four fins and a nozzle
    const finShape = new THREE.Shape();
    finShape.moveTo(0.7 * R, 0); finShape.lineTo(-R * 1.6, 0); finShape.lineTo(-R * 1.9, R * 2.2); finShape.lineTo(-R * 0.9, R * 1.8); finShape.lineTo(0.2 * R, R * 0.5);
    const finGeo = new THREE.ShapeGeometry(finShape);
    finGeo.applyMatrix4(new THREE.Matrix4().makeBasis(Z_AXIS, UP, X_AXIS));
    for (let k = 0; k < 4; k++) {
      const f = new THREE.Mesh(finGeo, accentMat);
      f.rotation.z = k * Math.PI / 2;
      f.position.set(0, 0, -L * 0.3);
      group.add(f);
    }
  } else {
    // Canopy
    const canopy = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), canopyMat);
    canopy.scale.set(R * 0.62, R * 0.55, L * 0.17);
    canopy.position.set(0, R * 0.62, L * 0.18);
    group.add(canopy);

    // Wings (flat planform in XZ, mirrored)
    const c = s.chord, sw = s.sweep, span = s.span;
    const wingShape = new THREE.Shape();
    const zLE = c * 0.55, zTE = -c * 0.45, tipC = c * 0.35;
    wingShape.moveTo(R * 0.6, zLE);
    wingShape.lineTo(span, zLE - sw);
    wingShape.lineTo(span, zLE - sw - tipC);
    wingShape.lineTo(R * 0.6, zTE);
    wingShape.closePath();
    const wingGeo = new THREE.ShapeGeometry(wingShape);
    wingGeo.rotateX(Math.PI / 2); // shape y -> world z (chord), shape x -> world x (span)
    const wingL = new THREE.Mesh(wingGeo, bodyMat);
    const wingR = new THREE.Mesh(wingGeo, bodyMat);
    wingR.scale.x = -1;
    const wingY = -R * 0.12;
    wingL.position.set(0, wingY, -L * 0.06);
    wingR.position.set(0, wingY, -L * 0.06);
    group.add(wingL, wingR);

    // Tails
    const t = L * 0.2, h = s.tailH;
    const tailShape = new THREE.Shape();
    tailShape.moveTo(0.7 * t, 0);
    tailShape.lineTo(-0.5 * t, 0);
    tailShape.lineTo(-0.5 * t - 0.25 * h, h);
    tailShape.lineTo(-0.5 * t - 0.25 * h + 0.4 * t, h);
    tailShape.closePath();
    const tailGeo = new THREE.ShapeGeometry(tailShape);
    tailGeo.applyMatrix4(new THREE.Matrix4().makeBasis(Z_AXIS, UP, X_AXIS));
    const tailScale = s.tail === 'twin-small' ? 0.8 : 1;
    if (s.tail === 'single') {
      const tail = new THREE.Mesh(tailGeo, accentMat);
      tail.position.set(0, R * 0.7, -L * 0.36);
      group.add(tail);
    } else {
      for (const side of [-1, 1]) {
        const tail = new THREE.Mesh(tailGeo, accentMat);
        tail.scale.setScalar(tailScale);
        tail.position.set(side * R * 0.9, R * 0.35, -L * 0.38);
        tail.rotation.z = side * -0.22;
        group.add(tail);
      }
    }
  }

  // Engine nozzles and exhaust flame
  const exhaust = new THREE.Group();
  const nozzleXs = s.nozzles === 2 ? [-R * 0.42, R * 0.42] : [0];
  const flameGeo = new THREE.ConeGeometry(R * 0.5, 3.4, 14, 1, true);
  flameGeo.translate(0, 3.4 / 2, 0);
  flameGeo.rotateX(-Math.PI / 2);
  const flameMat = new THREE.MeshBasicMaterial({ color: 0xffa54d, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
  const nozzleZ = -L / 2 + 0.1;
  for (const x of nozzleXs) {
    const noz = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.36, R * 0.42, 0.7, 14), darkMat);
    noz.rotation.x = Math.PI / 2;
    noz.position.set(x, 0, nozzleZ - 0.25);
    group.add(noz);
    const flame = new THREE.Mesh(flameGeo, flameMat);
    flame.position.set(x, 0, nozzleZ - 0.5);
    exhaust.add(flame);
  }
  group.add(exhaust);
  group.userData.exhaust = exhaust;
  return group;
}

// ---------- rings ----------
const ringGroup = new THREE.Group();
scene.add(ringGroup);
const ringGeo = new THREE.TorusGeometry(RING_R, 0.8, 10, 56);
const ringMatBase = new THREE.MeshBasicMaterial({ color: 0x37f0ff, transparent: true, opacity: 0.9 });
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
  const ringsOut = [];
  for (let i = 1; i <= n; i++) {
    const c = pts[i];
    const n2 = v2.subVectors(pts[i + 1], pts[i - 1]).normalize().clone();
    ringsOut.push(makeRing(c, n2, i - 1));
  }
  return { ringsOut, start: pts[0], startDir: v3.subVectors(pts[1], pts[0]).normalize().clone() };
}

// ---------- game state ----------
const keys = new Set();
const held = c => keys.has(c);

let selected = 0;
let mode = 'run';
let assistOn = true;
let camMode = 'chase';
let state = 'menu'; // menu | countdown | play | crash | pause | done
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
let bestTimeMs = null;
let runRecord = null;

const player = {
  q: new THREE.Quaternion(),
  pos: new THREE.Vector3(),
  speed: 0,
  throttle: 0.75,
  respawnPos: new THREE.Vector3(),
  respawnQ: new THREE.Quaternion(),
};

function setJet(index) {
  selected = index;
  if (jet) scene.remove(jet);
  jet = buildJet(JETS[index]);
  jet.visible = false;
  scene.add(jet);
  renderJetCards();
}

function resetPlayer(pos, q, speed) {
  player.pos.copy(pos);
  player.q.copy(q);
  player.speed = speed;
  player.throttle = 0.75;
  jet.position.copy(pos);
  jet.quaternion.copy(q);
}

function quatFacing(dir) {
  return new THREE.Quaternion().setFromUnitVectors(Z_AXIS, dir.clone().normalize());
}

function startFlight() {
  const spec = JETS[selected];
  clearRings();
  passedCount = 0; score = 0; combo = 0; lastRingAt = -99; elapsed = 0; freeLeft = FREE_SECONDS;
  nextRingIndex = 0; shake = 0;
  if (mode === 'run') {
    const course = makeCourse(RUN_RINGS);
    rings = course.ringsOut;
    for (const r of rings) ringGroup.add(r.mesh);
    const startPos = course.start.clone();
    startPos.y = Math.max(startPos.y, surfaceY(startPos.x, startPos.z) + 60);
    resetPlayer(startPos, quatFacing(course.startDir), spec.minSpeed * 1.4);
    lastRespawn = { pos: startPos.clone(), q: quatFacing(course.startDir) };
  } else {
    resetPlayer(new THREE.Vector3(0, 90, 0), quatFacing(Z_AXIS), spec.minSpeed * 1.4);
    lastRespawn = { pos: player.pos.clone(), q: player.q.clone() };
    for (let i = 0; i < 4; i++) spawnFreeRing();
  }
  jet.visible = camMode !== 'cockpit';
  setState('countdown');
  showHud(true);
  updateHud(true);
}

function spawnFreeRing() {
  const f = v1.set(0, 0, 1).applyQuaternion(player.q);
  f.y = 0;
  if (f.lengthSq() < 0.01) f.set(0, 0, 1);
  f.normalize();
  const side = v2.set(-f.z, 0, f.x);
  const dist = 130 + Math.random() * 130;
  const lateral = (Math.random() - 0.5) * 240;
  const c = new THREE.Vector3(
    player.pos.x + f.x * dist + side.x * lateral,
    0,
    player.pos.z + f.z * dist + side.z * lateral
  );
  c.x = clamp(c.x, -WORLD_HALF + 100, WORLD_HALF - 100);
  c.z = clamp(c.z, -WORLD_HALF + 100, WORLD_HALF - 100);
  c.y = clamp(surfaceY(c.x, c.z) + 40 + Math.random() * 110, 40, 360);
  const n = new THREE.Vector3(Math.random() - 0.5, (Math.random() - 0.5) * 0.4, Math.random() - 0.5).normalize();
  const r = makeRing(c, n, rings.length);
  rings.push(r);
  ringGroup.add(r.mesh);
}

function setState(s) {
  state = s;
  stateTime = 0;
  document.getElementById('menu').classList.toggle('hidden', s !== 'menu');
  document.getElementById('pause').classList.toggle('hidden', s !== 'pause');
  document.getElementById('done').classList.toggle('hidden', s !== 'done');
}

function showHud(on) {
  document.getElementById('hud').classList.toggle('hidden', !on);
}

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

function respawn() {
  const r = lastRespawn || { pos: new THREE.Vector3(0, 90, 0), q: new THREE.Quaternion() };
  const spec = JETS[selected];
  const dir = v1.set(0, 0, 1).applyQuaternion(r.q);
  const p = r.pos.clone().addScaledVector(dir, -35);
  p.y = Math.max(p.y, surfaceY(p.x, p.z) + 60);
  resetPlayer(p, r.q, spec.minSpeed * 1.4);
  setState('countdown');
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
  if (mode === 'run') {
    lastRespawn = { pos: r.c.clone(), q: quatFacing(r.n) };
    nextRingIndex = r.index + 1;
    if (passedCount >= RUN_RINGS) finishRun();
    else flashMsg(`RING ${passedCount}`, combo > 1 ? `COMBO ×${combo}` : '');
  } else {
    lastRespawn = { pos: r.c.clone(), q: quatFacing(r.n) };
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
  bestTimeMs = isBest ? ms : prev;
  runRecord = { ms, isBest };
  setState('done');
  showHud(false);
  document.getElementById('doneEyebrow').textContent = 'RING RUN COMPLETE';
  document.getElementById('doneTitle').textContent = `${(ms / 1000).toFixed(2)} s`;
  document.getElementById('doneBody').innerHTML =
    `${JETS[selected].name} · 20 of 20 rings<br>` +
    (isBest ? '<b>New best time</b>' : `Best: <b>${(bestTimeMs / 1000).toFixed(2)} s</b>`);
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

// ---------- flight model ----------
function flyStep(dt) {
  const spec = JETS[selected];
  const p = player;
  const pitchIn = (held('KeyW') || held('ArrowUp') ? 1 : 0) - (held('KeyS') || held('ArrowDown') ? 1 : 0);
  const rollIn = (held('KeyD') || held('ArrowRight') ? 1 : 0) - (held('KeyA') || held('ArrowLeft') ? 1 : 0);
  const boost = held('Space');
  if (held('ShiftLeft') || held('ShiftRight')) p.throttle = Math.min(1, p.throttle + dt * 0.7);
  if (held('ControlLeft') || held('ControlRight')) p.throttle = Math.max(0, p.throttle - dt * 0.7);

  const fwd = v1.set(0, 0, 1).applyQuaternion(p.q);
  let right = bodyRight(p.q, v2);

  // Nose up/down about the wing axis
  if (pitchIn) p.q.premultiply(axisQuat(right, pitchIn * spec.pitchRate * dt));
  // Roll about the nose axis (D = right wing down)
  if (rollIn) p.q.premultiply(axisQuat(fwd, rollIn * spec.rollRate * dt));

  fwd.set(0, 0, 1).applyQuaternion(p.q);
  right = bodyRight(p.q, v2);
  let bank = Math.asin(clamp(right.y, -1, 1)); // > 0 = left bank? (right wing up)
  // Wing-leveling assist: ease the wings level when no roll input is held
  if (assistOn && !rollIn) {
    p.q.premultiply(axisQuat(fwd, bank * 1.6 * dt));
    fwd.set(0, 0, 1).applyQuaternion(p.q);
    right = bodyRight(p.q, v2);
    bank = Math.asin(clamp(right.y, -1, 1));
  }
  // Banked turn: the jet turns toward the lowered wing by itself
  p.q.premultiply(axisQuat(UP, bank * spec.yawGain * 0.55 * dt));

  // Stall: below minimum speed the nose drops
  if (p.speed < spec.minSpeed) {
    fwd.set(0, 0, 1).applyQuaternion(p.q);
    right = bodyRight(p.q, v2);
    p.q.premultiply(axisQuat(right, -0.7 * dt));
  }
  p.q.normalize();
  fwd.set(0, 0, 1).applyQuaternion(p.q);

  // Energy model: thrust vs drag, climbing costs speed
  const thrust = p.throttle * spec.accel * (boost ? 1.5 : 1);
  const drag = spec.accel * Math.pow(p.speed / spec.maxSpeed, 2);
  p.speed += (thrust - drag - 14 * fwd.y) * dt;
  const cap = spec.maxSpeed * (boost ? 1.22 : 1);
  p.speed = clamp(p.speed, spec.minSpeed * 0.5, cap);

  p.pos.addScaledVector(fwd, p.speed * dt);

  // Limits and ground
  if (Math.abs(p.pos.x) > WORLD_HALF || Math.abs(p.pos.z) > WORLD_HALF) {
    crash('Turn back into the zone');
    return;
  }
  if (p.pos.y > 520) p.pos.y = 520;
  const surf = surfaceY(p.pos.x, p.pos.z);
  if (p.pos.y < surf + 2.5) {
    p.pos.y = surf + 2.5;
    crash('Terrain impact');
    return;
  }
  jet.position.copy(p.pos);
  jet.quaternion.copy(p.q);
  jet.userData.exhaust.scale.set(1, 0.5 + p.throttle * 0.6 + (boost ? 0.7 : 0), 1);
  jet.userData.exhaust.visible = true;
}

// Ring crossing test: the jet's path crosses the ring plane inside the hoop.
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

// ---------- camera ----------
const camPos = new THREE.Vector3();
let fovNow = 65;
function updateCamera(dt) {
  const spec = JETS[selected];
  const fwd = v1.set(0, 0, 1).applyQuaternion(player.q);
  const speedT = clamp(player.speed / spec.maxSpeed, 0, 1.2);
  const targetFov = 62 + speedT * 20;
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

// ---------- HUD ----------
const $ = id => document.getElementById(id);
function currentTarget() {
  if (mode === 'run') return rings.find(r => !r.passed && !r.dead) || null;
  let best = null, bestD = Infinity;
  for (const r of rings) {
    if (r.passed || r.dead) continue;
    const d = r.c.distanceToSquared(player.pos);
    if (d < bestD) { bestD = d; best = r; }
  }
  return best;
}
let lastHudText = {};
function setText(id, value) {
  if (lastHudText[id] !== value) { lastHudText[id] = value; $(id).textContent = value; }
}
function updateHud(force) {
  if (force) lastHudText = {};
  const spec = JETS[selected];
  const kmh = Math.round(player.speed * 3.6);
  setText('hSpd', String(kmh));
  setText('hMach', (kmh / 1225).toFixed(2));
  const surf = surfaceY(player.pos.x, player.pos.z);
  setText('hAlt', String(Math.max(0, Math.round(player.pos.y - surf))));
  $('hThr').style.width = Math.round(player.throttle * 100) + '%';
  setText('hMode', mode === 'run' ? 'RING RUN' : 'FREE FLIGHT');
  setText('hTime', mode === 'run' ? elapsed.toFixed(1) : Math.max(0, freeLeft).toFixed(0));
  setText('hRings', mode === 'run' ? `RINGS ${passedCount} / ${RUN_RINGS}` : `RINGS ${passedCount}`);
  setText('hScore', mode === 'run' ? `GATE ${Math.min(passedCount + 1, RUN_RINGS)}` : `SCORE ${score}`);
  // Target arrow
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
      const dist = Math.round(target.c.distanceTo(player.pos));
      $('hDist').style.transform = `rotate(${-deg}deg)`;
      setText('hDist', dist + ' m');
    }
  } else {
    arrow.classList.add('hidden');
  }
}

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
    btn.innerHTML = `<b>${spec.name}</b><small>${spec.role}</small>
      <div class="stats"><span>SPEED</span><i style="width:${clamp(speedPct, 15, 100)}%"></i><span>AGILITY</span><i style="width:${clamp(agilePct, 15, 100)}%"></i></div>`;
    btn.addEventListener('click', () => { if (i !== selected) setJet(i); else renderJetCards(); });
    list.appendChild(btn);
  });
  renderJetCards.built = true;
}

function setMode(m) {
  mode = m;
  $('modeRun').setAttribute('aria-pressed', String(m === 'run'));
  $('modeFree').setAttribute('aria-pressed', String(m === 'free'));
}

// ---------- input ----------
window.addEventListener('keydown', e => {
  const game = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'];
  if (game.includes(e.code) && (state === 'play' || state === 'countdown' || state === 'crash')) e.preventDefault();
  keys.add(e.code);
  if (e.repeat) return;
  if (e.code === 'KeyC' && (state === 'play' || state === 'countdown' || state === 'crash')) {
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

function resume() {
  setState('play');
  showHud(true);
}
function goMenu() {
  setState('menu');
  showHud(false);
  $('hArrow').classList.add('hidden');
}

$('startBtn').addEventListener('click', () => startFlight());
$('modeRun').addEventListener('click', () => setMode('run'));
$('modeFree').addEventListener('click', () => setMode('free'));
$('assistToggle').addEventListener('change', e => { assistOn = e.target.checked; });
$('resumeBtn').addEventListener('click', resume);
$('pauseRestart').addEventListener('click', () => startFlight());
$('pauseMenu').addEventListener('click', goMenu);
$('doneRestart').addEventListener('click', () => startFlight());
$('doneMenu').addEventListener('click', goMenu);

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
});

// ---------- main loop ----------
const clock = new THREE.Clock();
const prevPos = new THREE.Vector3();

function frame() {
  const dt = Math.min(clock.getDelta(), 1 / 30);
  stateTime += dt;

  if (state === 'countdown') {
    // Physics frozen during the countdown; the camera still follows
    const n = Math.ceil(3 - stateTime);
    if (n !== countdownShown && n > 0) { countdownShown = n; flashMsg(String(n), '', 900); }
    updateCamera(dt);
    updateHud();
    if (stateTime >= 3) { countdownShown = 0; setState('play'); flashMsg('GO', '', 700); }
  } else if (state === 'play') {
    elapsed += dt;
    if (mode === 'free') {
      freeLeft -= dt;
      if (freeLeft <= 0) { finishFree(); }
    }
    if (state === 'play') {
      prevPos.copy(player.pos);
      flyStep(dt);
      if (state === 'play') checkRings(prevPos);
      if (mode === 'free') {
        // Drop rings that are far behind
        for (const r of rings) if (!r.passed && r.c.distanceTo(player.pos) > 400) { r.dead = true; ringGroup.remove(r.mesh); }
        if (rings.some(r => r.dead)) rings = rings.filter(r => !r.dead);
      }
    }
    updateCamera(dt);
    updateHud();
  } else if (state === 'crash') {
    updateCamera(dt);
    if (stateTime > 1.6) respawn();
    updateHud();
  } else if (state === 'menu' || state === 'pause' || state === 'done') {
    // Keep the scene alive behind the overlays
    if (jet) { jet.visible = false; }
    if (state === 'menu') {
      const t = performance.now() / 1000;
      camera.position.set(Math.cos(t * 0.08) * 140, 110, Math.sin(t * 0.08) * 140 + 0);
      camera.lookAt(0, 60, 0);
      if (!jet) setJet(selected);
    } else {
      updateCamera(0);
    }
  }

  // Pulse the next ring
  const pulse = 1 + Math.sin(performance.now() / 160) * 0.05;
  for (const r of rings) {
    if (r.dead) continue;
    if (r.passed) {
      const age = elapsed - r.passedAt;
      r.mesh.material.opacity = Math.max(0, 0.9 - age * 0.9);
      r.mesh.scale.setScalar(1 + age * 0.4);
      if (age > 1.2) r.mesh.visible = false;
      continue;
    }
    const isNext = r === currentTarget();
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
  setJet(0);
  setState('menu');
  showHud(false);
  // Hooks for automated tests
  window.__ascentJets = {
    jets: JETS.map(j => j.id),
    get state() {
      return { state, mode, selected, elapsed, passedCount, score, speed: player.speed, pos: player.pos.toArray(),
        fwd: v1.set(0, 0, 1).applyQuaternion(player.q).toArray(), right: bodyRight(player.q, new THREE.Vector3()).toArray(),
        surf: surfaceY(player.pos.x, player.pos.z), rings: rings.length, camMode, assistOn };
    },
    start(index, m) { setMode(m); setJet(index); startFlight(); },
    setMode,
    setJet,
    setAssist(on) { assistOn = on; $('assistToggle').checked = on; },
    toMenu: goMenu,
    target() {
      const t = currentTarget();
      return t ? { c: t.c.toArray(), n: t.n.toArray(), index: t.index } : null;
    },
    aim(pos, dir) {
      resetPlayer(new THREE.Vector3(...pos), quatFacing(new THREE.Vector3(...dir)), JETS[selected].minSpeed * 1.4);
      setState('play');
    },
    teleport(x, y, z, heading) {
      const pos = new THREE.Vector3(x, y, z);
      resetPlayer(pos, quatFacing(new THREE.Vector3(Math.sin(heading), 0, Math.cos(heading))), JETS[selected].minSpeed * 1.4);
      setState('play');
    },
  };
  requestAnimationFrame(frame);
})();
