// ASCENT Versus lobby: a waiting scene "around the block" while the rival joins.
// Time keeps jumping forward (3 hours every few seconds), other game characters wait by a
// chest in the middle of the street, and the TB Phantom circles overhead.
import * as THREE from './vendor/three/three.module.min.js';

const JUMP_EVERY = 6;          // seconds between time jumps
const JUMP_HOURS = 3;          // hours skipped per jump
const START_HOUR = 16;         // the wait starts at 16:00
const TWEEN = 1.4;             // seconds to blend between two hours
const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const TIME_SCALE = reduceMotion ? 0.35 : 1;

const canvas = document.getElementById('waitCanvas');
const clockEl = document.getElementById('waitClock');
const jumpEl = document.getElementById('waitJump');
const wrap = document.getElementById('waitScene');

let renderer = null, scene = null, camera = null, root = null;
let running = false, rafId = 0, last = 0, elapsed = 0;
let sun = null, hemi = null, moon = null, winMat = null, lampMat = null;
let chestLid = null, chestGlow = null, jet = null;
const figures = [];
let lastJumpStep = -1, jumpFlashUntil = 0, shownClock = '';

const SKY_DAY = new THREE.Color('#8fd3ff');
const SKY_DUSK = new THREE.Color('#ff8a5c');
const SKY_NIGHT = new THREE.Color('#0a1330');
const GROUND_DAY = new THREE.Color('#3d7a4a');
const GROUND_NIGHT = new THREE.Color('#14261f');

// Characters from the other games: Crew Lab pilots and the guest sportsmen.
const CAST = [
  { name: 'NEIL ARMSTRONG', accent: '#ffb347', suit: '#eef1f4', skin: '#f2c6a0' },
  { name: 'LAIKA', accent: '#ffb347', suit: '#e9edf3', skin: '#c9a27a' },
  { name: 'VALENTINA T.', accent: '#ff8ad8', suit: '#f1ebff', skin: '#f2c6a0' },
  { name: 'CRISTIANO RONALDO', accent: '#ffd166', suit: '#f7f4e8', skin: '#e0a882' },
  { name: 'KHABIB', accent: '#e0a526', suit: '#f3f0e6', skin: '#d9a07a' },
  { name: 'BADR HARI', accent: '#e4572e', suit: '#eef2f6', skin: '#c58b62' },
  { name: 'HAKIM ZIYECH', accent: '#2fbf71', suit: '#eef6ef', skin: '#c99370' },
];

function labelSprite(text, color) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(3,8,21,0.72)';
  g.beginPath(); g.roundRect?.(4, 8, 248, 48, 14); if (!g.roundRect) g.rect(4, 8, 248, 48); g.fill();
  g.fillStyle = color; g.font = '900 26px Inter, system-ui, sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, 128, 33);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  sprite.scale.set(3.2, 0.8, 1);
  return sprite;
}

// box(width, height, depth, colour, material options, [x, y, z] position)
function box(w, h, d, color, opts = {}, pos = [0, 0, 0]) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...opts }));
  m.position.set(pos[0], pos[1], pos[2]);
  return m;
}

function buildWorld() {
  // street and grass (ground colour is tinted by time of day in update())
  scene.add(root);
  root.add(new THREE.Mesh(new THREE.CircleGeometry(60, 40).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: GROUND_DAY.clone(), roughness: 1, name: 'ground' })));
  root.children[0].userData.isGround = true;
  const road = new THREE.Mesh(new THREE.PlaneGeometry(60, 5).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#343a48', roughness: 0.95 }));
  road.position.y = 0.02; root.add(road);
  const road2 = road.clone(); road2.rotation.y = Math.PI / 2; root.add(road2);

  // houses in a ring around the middle
  const wallCols = ['#f3d9b1', '#c9e4f7', '#f6c6c6', '#d6f0d0', '#ffe9a8', '#e3d1f5'];
  winMat = new THREE.MeshStandardMaterial({ color: '#2a3550', emissive: '#ffd27a', emissiveIntensity: 0, roughness: 0.5 });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3;
    const x = Math.cos(a) * 17, z = Math.sin(a) * 17;
    const house = new THREE.Group();
    house.position.set(x, 0, z);
    house.rotation.y = -a + Math.PI / 2;
    house.add(box(4.2, 3.4, 3.6, wallCols[i], {}, [0, 1.7, 0]));
    const roof = new THREE.Mesh(new THREE.ConeGeometry(3.2, 1.9, 4).rotateY(Math.PI / 4), new THREE.MeshStandardMaterial({ color: '#7a3b2e', roughness: 0.9 }));
    roof.position.y = 4.3; house.add(roof);
    for (const wx of [-1.1, 1.1]) {
      const win = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9), winMat);
      win.position.set(wx, 1.9, 1.82); house.add(win);
    }
    house.add(box(0.9, 1.6, 0.1, '#3d2a1f', {}, [0, 0.8, 1.84]));
    root.add(house);
  }

  // trees between the houses
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + 0.7;
    const r = 24 + (i % 2) * 4;
    const t = new THREE.Group();
    t.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.35, 2.4, 8), new THREE.MeshStandardMaterial({ color: '#5a3b26' }));
    trunk.position.y = 1.2; t.add(trunk);
    const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(2.1, 0), new THREE.MeshStandardMaterial({ color: '#2f7a46', roughness: 0.9, flatShading: true }));
    crown.position.y = 3.6; t.add(crown);
    root.add(t);
  }

  // street lamps
  lampMat = new THREE.MeshStandardMaterial({ color: '#fff3c4', emissive: '#ffe08a', emissiveIntensity: 0 });
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const lamp = new THREE.Group();
    lamp.position.set(Math.cos(a) * 8.5, 0, Math.sin(a) * 8.5);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 3.4, 6), new THREE.MeshStandardMaterial({ color: '#2b2f3c' }));
    pole.position.y = 1.7; lamp.add(pole);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), lampMat);
    bulb.position.y = 3.5; lamp.add(bulb);
    root.add(lamp);
  }

  // the chest in the middle of the street
  const chest = new THREE.Group();
  chest.add(box(1.8, 0.9, 1.1, '#6b3e1f', {}, [0, 0.45, 0]));
  chest.add(box(1.84, 0.12, 1.14, '#d4af37', { metalness: 0.6, roughness: 0.35 }, [0, 0.5, 0]));
  const lidPivot = new THREE.Group();
  lidPivot.position.set(0, 0.9, -0.55);
  const lid = box(1.8, 0.4, 1.1, '#7d4a26', {}, [0, 0.2, 0.55]);
  lidPivot.add(lid);
  lidPivot.add(box(1.86, 0.1, 1.16, '#d4af37', { metalness: 0.6, roughness: 0.35 }, [0, 0.22, 0.55]));
  chest.add(lidPivot);
  chestLid = lidPivot;
  const glowCanvas = document.createElement('canvas');
  glowCanvas.width = glowCanvas.height = 128;
  const gg = glowCanvas.getContext('2d');
  const grad = gg.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255,220,120,1)'); grad.addColorStop(1, 'rgba(255,220,120,0)');
  gg.fillStyle = grad; gg.fillRect(0, 0, 128, 128);
  chestGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(glowCanvas), color: '#ffffff', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  chestGlow.scale.set(3.2, 3.2, 1); chestGlow.position.y = 1.4; chest.add(chestGlow);
  root.add(chest);

  // other-game characters waiting around the chest
  CAST.forEach((c, i) => {
    const a = (i / CAST.length) * Math.PI * 2 + 0.2;
    const r = 6.4 + (i % 2) * 1.2;
    const fig = new THREE.Group();
    fig.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
    fig.rotation.y = Math.atan2(-Math.cos(a), -Math.sin(a));
    fig.add(box(0.6, 1.0, 0.45, c.suit, {}, [0, 1.3, 0]));
    fig.add(box(0.62, 0.22, 0.47, c.accent, {}, [0, 1.1, 0]));
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.34, 14, 10), new THREE.MeshStandardMaterial({ color: c.skin, roughness: 0.7 }));
    head.position.y = 2.35; fig.add(head);
    const arm = new THREE.Group();
    arm.position.set(0.36, 1.7, 0);
    arm.add(box(0.2, 0.9, 0.2, c.suit, {}, [0, -0.45, 0]));
    fig.add(arm);
    const tag = labelSprite(c.name, c.accent);
    tag.position.y = 3.1; fig.add(tag);
    root.add(fig);
    figures.push({ fig, arm, phase: i * 0.9 });
  });

  // TB Phantom: dark livery with gold stripe, nose along +Z
  jet = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: '#2c3650', roughness: 0.45, metalness: 0.3, emissive: '#0d1424', emissiveIntensity: 1 });
  const goldMat = new THREE.MeshStandardMaterial({ color: '#d4af37', roughness: 0.3, metalness: 0.7 });
  const fuselage = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.55, 5.2, 14).rotateX(Math.PI / 2), bodyMat);
  jet.add(fuselage);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.4, 14).rotateX(Math.PI / 2), bodyMat);
  nose.position.z = 3.3; jet.add(nose);
  const wing = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.1, 1.5), bodyMat);
  wing.position.set(0, -0.05, -0.4); jet.add(wing);
  for (const s of [-1, 1]) {
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.2, 0.9), bodyMat);
    tail.position.set(s * 0.6, 0.6, -2.4); jet.add(tail);
  }
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.12, 4.6), goldMat);
  stripe.position.set(0, 0.45, 0); jet.add(stripe);
  const stripeR = stripe.clone(); stripeR.position.x = 0.45; jet.add(stripeR);
  // navigation lights at the wingtips, blinking red and green
  jet.userData.navs = [];
  for (const [s2, col] of [[-1, '#ff3b4e'], [1, '#49ff9a']]) {
    const nav = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), new THREE.MeshBasicMaterial({ color: col }));
    nav.position.set(s2 * 3.1, 0, -0.4);
    jet.add(nav);
    jet.userData.navs.push(nav);
  }
  jet.scale.setScalar(1.25);
  root.add(jet);
}

function smooth01(x) { return x * x * (3 - 2 * x); }

// Clock: hour advances by JUMP_HOURS every JUMP_EVERY seconds, with a short blend between hours.
function hourAt(t) {
  const step = Math.floor(t / JUMP_EVERY);
  const local = (t - step * JUMP_EVERY) / TWEEN;
  const from = START_HOUR + (step - 1) * JUMP_HOURS;
  const to = START_HOUR + step * JUMP_HOURS;
  if (step === 0) return START_HOUR;
  const k = Math.min(1, local);
  return ((from + (to - from) * smooth01(k)) % 24 + 24) % 24;
}

function fmtHour(h) {
  const hh = Math.floor(h), mm = Math.floor((h - hh) * 60);
  return String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0');
}

function update(dt, t) {
  const h = hourAt(t);
  // daylight: 1 at noon, 0 at night
  const sunAngle = ((h - 6) / 24) * Math.PI * 2;
  const sunH = Math.sin(sunAngle);
  const day = THREE.MathUtils.smoothstep(sunH, -0.18, 0.28);
  const dusk = Math.max(Math.exp(-Math.pow((h - 18.6) / 1.5, 2)), Math.exp(-Math.pow((h - 5.8) / 1.2, 2)));
  const night = 1 - day;

  const sky = SKY_NIGHT.clone().lerp(SKY_DAY, day).lerp(SKY_DUSK, Math.min(1, dusk * 0.9));
  scene.background.copy(sky);
  scene.fog.color.copy(sky);
  root.children[0].material.color.copy(GROUND_NIGHT).lerp(GROUND_DAY, day);

  sun.intensity = 0.4 + 1.3 * day + dusk * 0.4;
  sun.position.set(Math.cos(sunAngle) * 30, Math.max(4, sunH * 30), 12);
  hemi.intensity = 0.25 + 0.6 * day + 0.2 * dusk;
  moon.intensity = 0.25 * night;
  winMat.emissiveIntensity = 0.2 + 1.6 * night;
  lampMat.emissiveIntensity = 0.3 + 2.2 * night;

  // chest opens for a moment every 8 seconds, glowing gold
  const cyc = (t % 8) / 8;
  const open = cyc < 0.3 ? Math.sin((Math.PI * cyc) / 0.3) : 0;
  chestLid.rotation.x = -open * 1.9;
  chestGlow.material.opacity = 0.15 + open * 0.75;

  // other-game characters: idle wave and little bob
  for (const f of figures) {
    f.arm.rotation.x = -2.4 + Math.sin(t * 4 + f.phase) * 0.35;
    f.fig.position.y = Math.abs(Math.sin(t * 2 + f.phase)) * 0.06;
  }

  // TB Phantom circles the block at altitude
  const a = t * 0.22 * TIME_SCALE;
  const R = 13, alt = 9 + Math.sin(t * 0.6) * 0.6;
  jet.position.set(Math.cos(a) * R, alt, Math.sin(a) * R);
  const ta = a + 0.05;
  jet.lookAt(Math.cos(ta) * R, alt, Math.sin(ta) * R);
  jet.rotateZ(-0.35);
  jet.userData.navs.forEach((n, i) => n.visible = Math.sin(t * 6 + i * 3.14) > -0.2);

  // camera slowly orbits the chest
  const ca = t * 0.05 * TIME_SCALE + 0.6;
  camera.position.set(Math.cos(ca) * 27, 11, Math.sin(ca) * 27);
  camera.lookAt(0, 1.8, 0);

  // labels: flash the time jump
  const step = Math.floor(t / JUMP_EVERY);
  if (step !== lastJumpStep && step > 0) {
    lastJumpStep = step;
    jumpFlashUntil = t + 1.6;
  }
  const clock = fmtHour(h);
  if (clock !== shownClock) { shownClock = clock; clockEl.textContent = clock; }
  const jumping = t < jumpFlashUntil;
  jumpEl.textContent = jumping ? `TIME JUMP · +${JUMP_HOURS}H` : '';
  jumpEl.classList.toggle('is-on', jumping);
}

function resize() {
  if (!renderer || !wrap) return;
  const w = Math.max(1, wrap.clientWidth), hgt = Math.max(1, wrap.clientHeight);
  renderer.setSize(w, hgt, false);
  camera.aspect = w / hgt;
  camera.updateProjectionMatrix();
}

function frame(now) {
  if (!running) return;
  const dt = Math.min(0.1, last ? (now - last) / 1000 : 0.016);
  last = now;
  elapsed += dt * TIME_SCALE;
  update(dt, elapsed);
  renderer.render(scene, camera);
  rafId = requestAnimationFrame(frame);
}

function ensure() {
  if (renderer || !canvas) return !!renderer;
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  scene = new THREE.Scene();
  scene.background = SKY_DAY.clone();
  scene.fog = new THREE.Fog(SKY_DAY.clone(), 30, 80);
  camera = new THREE.PerspectiveCamera(46, 1, 0.1, 200);
  hemi = new THREE.HemisphereLight('#ffffff', '#334455', 0.8);
  scene.add(hemi);
  sun = new THREE.DirectionalLight('#fff4e0', 1.5);
  scene.add(sun);
  moon = new THREE.DirectionalLight('#9bb8ff', 0);
  moon.position.set(-12, 20, -8);
  scene.add(moon);
  root = new THREE.Group();
  buildWorld();
  resize();
  if (window.ResizeObserver) new ResizeObserver(resize).observe(wrap);
  return true;
}

function setActive(on) {
  if (!on && !renderer) return;
  if (!ensure()) return;
  if (on && !running) {
    running = true; last = 0;
    wrap?.classList.add('is-live');
    rafId = requestAnimationFrame(frame);
  } else if (!on && running) {
    running = false;
    cancelAnimationFrame(rafId);
    wrap?.classList.remove('is-live');
  }
}

window.AscentWaitScene = { setActive };
document.addEventListener('visibilitychange', () => {
  if (document.hidden && running) setActive(false);
  else if (!document.hidden && document.body.dataset.screen === 'lobby') setActive(true);
});
// Start only when the lobby is the visible screen.
if (document.body.dataset.screen === 'lobby') setActive(true);
