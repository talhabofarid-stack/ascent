/* ASCENT Crew Lab — pilot picker, 18 minigames, solo and same-device duel. */
(() => {
'use strict';

/* ---------- Crew roster (illustrated portraits, not photographs) ---------- */
const CREW = [
  { id:'bofarid',   name:'Talha Bofarid',        tag:'THE GOAT', role:'Moroccan-Dutch legend · maker of this game',           fact:'Moroccan-Dutch legend and maker of this game. Your pilot profile in the ASCENT Crew Lab.', code:'ASC', initials:'TB', suit:'#f3f7fb', accent:'#81eaf0', visor:['#b4f7ff','#0c8ca6'] },
  { id:'armstrong', name:'Neil Armstrong',       role:'American astronaut',    fact:'First person on the Moon · Apollo 11, 20 July 1969.', code:'US', initials:'NA', suit:'#eef1f4', accent:'#ffb347', visor:['#7fd8ff','#2b6cff'] },
  { id:'gagarin',   name:'Yuri Gagarin',         role:'Soviet cosmonaut',      fact:'First human in space · Vostok 1, 12 April 1961.', code:'RU', initials:'YG', suit:'#e9edf3', accent:'#ff5a6e', visor:['#ffd27a','#ff6a2a'] },
  { id:'kuipers',   name:'André Kuipers',        role:'Dutch ESA astronaut',   fact:'Two ISS missions · 204 days in orbit in total.', code:'NL', initials:'AK', suit:'#eef3f8', accent:'#ff9a3c', visor:['#ffd1a6','#ff6a2a'] },
  { id:'laika', name:'Laika', role:'Soviet space dog', fact:'First living being to orbit Earth · Sputnik 2, 3 November 1957.', code:'DOG', initials:'LA', suit:'#e9edf3', accent:'#ffb347', visor:['#ffe0b8','#6b4a2a'], dog:true },
  { id:'tereshkova',name:'Valentina Tereshkova', role:'Soviet cosmonaut',      fact:'First woman in space · Vostok 6, 16 June 1963.', code:'RU', initials:'VT', suit:'#f1ebff', accent:'#ff8ad8', visor:['#ffb3e6','#8b5cf6'] },
  { id:'glenn',     name:'John Glenn',           role:'American astronaut',    fact:'First American to orbit Earth · Friendship 7, 1962.', code:'US', initials:'JG', suit:'#dfe7ef', accent:'#7fd1ff', visor:['#9be7ff','#1f8fbf'] },
  { id:'ride',      name:'Sally Ride',           role:'American astronaut',    fact:'First American woman in space · STS-7, 1983.', code:'US', initials:'SR', suit:'#e7efe9', accent:'#8ff0b0', visor:['#c5f5b8','#2f9e6b'] },
  { id:'jemison',   name:'Mae Jemison',          role:'American astronaut',    fact:'First Black woman in space · STS-47, 1992.', code:'US', initials:'MJ', suit:'#f6f0df', accent:'#ffd15c', visor:['#ffe59b','#e0a100'] },
  { id:'sharman',   name:'Helen Sharman',        role:'British astronaut',     fact:'First Briton in space · Soyuz TM-12, 1991.', code:'GB', initials:'HS', suit:'#e9edff', accent:'#9fb4ff', visor:['#c3d0ff','#4a5fd6'] },
  { id:'hadfield',  name:'Chris Hadfield',       role:'Canadian astronaut',    fact:'Commanded the International Space Station in 2013.', code:'CA', initials:'CH', suit:'#f5eeee', accent:'#ff6b6b', visor:['#ffc2c2','#d62839'] },
  { id:'ronaldo',   name:'Cristiano Ronaldo',    tag:'THE GOAT', role:'Football legend · guest', fact:'5× Ballon d\'Or · 5× Champions League · record breaker, all-time top scorer for Portugal · fan pick: best player ever. Not an astronaut: a guest crew member.', code:'GUEST', initials:'CR7', suit:'#f7f4e8', accent:'#ffd166', visor:['#fff0b3','#d4a017'] },
  { id:'cristoforetti', name:'Samantha Cristoforetti', role:'Italian ESA astronaut', fact:'First Italian woman in space.', code:'IT', initials:'SC', suit:'#eef8f4', accent:'#5eead4', visor:['#d9ffe6','#10b981'] },
  { id:'khabib', name:'Khabib Nurmagomedov', tag:'UNDEFEATED', role:'MMA legend · guest', fact:'UFC lightweight champion · 29–0 pro MMA record · retired undefeated in 2020. Guest crew member, not an astronaut.', code:'GUEST', initials:'KN', suit:'#f3f0e6', accent:'#e0a526', visor:['#fff4cc','#b7791f'] },
  { id:'badr', name:'Badr Hari', tag:'GUEST', role:'Kickboxing legend · guest', fact:'Dutch-Moroccan kickboxer from Amsterdam · a star of K-1 and the Glory rings · guest crew member, not an astronaut.', code:'GUEST', initials:'BH', suit:'#eef2f6', accent:'#e4572e', visor:['#ffe2d6','#b83a14'] },
  { id:'ziyech', name:'Hakim Ziyech', tag:'GUEST', role:'Football winger · guest', fact:'Dutch-Moroccan winger · Ajax and Chelsea · Champions League winner with Chelsea · Morocco international. Guest crew member, not an astronaut.', code:'GUEST', initials:'HZ', suit:'#eef6ef', accent:'#2fbf71', visor:['#d9ffe9','#17813f'] },
];
const CREW_BY_ID = Object.fromEntries(CREW.map(c => [c.id, c]));

const W = 640, H = 400, PY = 334;
const BEST_KEY = 'ascent-crew-best-v2', PICK_KEY = 'ascent-crew-pick-v1', MODE_KEY = 'ascent-crew-mode-v1';

const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function loadJSON(key, fallback){ try { const v = JSON.parse(localStorage.getItem(key)); return v == null ? fallback : v; } catch(e){ return fallback; } }
function saveJSON(key, value){ try { localStorage.setItem(key, JSON.stringify(value)); } catch(e){} }
function loadSessionJSON(key, fallback){ try { const v = JSON.parse(sessionStorage.getItem(key)); return v == null ? fallback : v; } catch(e){ return fallback; } }
function saveSessionJSON(key, value){ try { sessionStorage.setItem(key, JSON.stringify(value)); } catch(e){} }

let best = loadJSON(BEST_KEY, {});
let pickId = CREW_BY_ID[loadJSON(PICK_KEY, null)] ? loadJSON(PICK_KEY, null) : CREW[0].id;
let mode = ['solo', 'duel', 'online'].includes(loadJSON(MODE_KEY, 'solo')) ? loadJSON(MODE_KEY, 'solo') : 'solo';

/* ---------- Canvas + drawing helpers ---------- */
const DPR = Math.min(2, window.devicePixelRatio || 1);
function prep(canvas, w, h){
  canvas.width = Math.round(w * DPR);
  canvas.height = Math.round(h * DPR);
  const c = canvas.getContext('2d');
  c.setTransform(DPR, 0, 0, DPR, 0, 0);
  return c;
}
function rr(ctx, x, y, w, h, r){
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function starPath(ctx, cx, cy, R, r, n, rot){
  ctx.beginPath();
  for (let i = 0; i < n * 2; i++){
    const rad = i % 2 === 0 ? R : r;
    const a = rot + i * Math.PI / n;
    const x = cx + Math.cos(a) * rad, y = cy + Math.sin(a) * rad;
    i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  }
  ctx.closePath();
}
function label(ctx, s, x, y, size, color, align, weight){
  ctx.fillStyle = color;
  ctx.font = `${weight || 800} ${size}px Inter, system-ui, sans-serif`;
  ctx.textAlign = align || 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(s, x, y);
}
function drawAvatar(ctx, a, cx, cy, s, t){
  if (t === undefined) t = performance.now() / 1000;
  const TAU = Math.PI * 2, INK = '#0b1a2e', SKIN = '#f2c6a0';
  const lw = Math.max(1, s * 0.07);
  ctx.save();
  // flat backdrop disc in the pilot's accent colour
  ctx.fillStyle = a.accent + '26';
  ctx.beginPath(); ctx.arc(cx, cy, s * 2.35, 0, TAU); ctx.fill();
  // torso (flat suit with an ink outline)
  ctx.fillStyle = a.suit; ctx.strokeStyle = INK; ctx.lineWidth = lw;
  rr(ctx, cx - s * 0.85, cy + s * 0.85, s * 1.7, s * 1.5, s * 0.45); ctx.fill(); ctx.stroke();
  // chest panel with the initials
  ctx.fillStyle = a.accent;
  rr(ctx, cx - s * 0.45, cy + s * 1.1, s * 0.9, s * 0.5, s * 0.12); ctx.fill();
  ctx.fillStyle = INK;
  ctx.font = `900 ${Math.max(7, s * 0.3)}px Inter, system-ui, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(a.initials, cx, cy + s * 1.36);
  // waving arm: raised, swaying back and forth
  const sx = cx + s * 0.72, sy = cy + s * 1.0;
  const ang = -0.85 + Math.sin(t * 5) * 0.4;
  const ex = sx + Math.cos(ang) * s * 1.3, ey = sy + Math.sin(ang) * s * 1.3;
  ctx.lineCap = 'round';
  ctx.strokeStyle = INK; ctx.lineWidth = s * 0.5;
  ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.stroke();
  ctx.strokeStyle = a.suit; ctx.lineWidth = s * 0.36;
  ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.stroke();
  // hand
  ctx.fillStyle = SKIN; ctx.strokeStyle = INK; ctx.lineWidth = lw;
  ctx.beginPath(); ctx.arc(ex, ey, s * 0.25, 0, TAU); ctx.fill(); ctx.stroke();
  // wave marks next to the hand
  ctx.strokeStyle = a.accent; ctx.lineWidth = Math.max(1, s * 0.08);
  for (let i = 0; i < 2; i++){
    ctx.globalAlpha = (0.85 - i * 0.35) * (0.55 + 0.45 * Math.sin(t * 5));
    ctx.beginPath(); ctx.arc(ex, ey, s * (0.5 + 0.28 * i), ang - 0.7, ang + 0.7); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // helmet (flat white shell) and visor
  ctx.fillStyle = '#eef1f4'; ctx.strokeStyle = INK; ctx.lineWidth = lw;
  ctx.beginPath(); ctx.arc(cx, cy, s, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.fillStyle = a.visor[1];
  ctx.beginPath(); ctx.ellipse(cx, cy + s * 0.05, s * 0.7, s * 0.55, 0, 0, TAU); ctx.fill();
  if (a.dog){
    // flat dog face inside the visor: ears, head, muzzle, eyes, nose
    ctx.fillStyle = '#8a5a2b';
    ctx.beginPath(); ctx.ellipse(cx - s * 0.36, cy - s * 0.2, s * 0.17, s * 0.3, -0.35, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(cx + s * 0.36, cy - s * 0.2, s * 0.17, s * 0.3, 0.35, 0, TAU); ctx.fill();
    ctx.fillStyle = '#c98a4b';
    ctx.beginPath(); ctx.arc(cx, cy + s * 0.08, s * 0.42, 0, TAU); ctx.fill();
    ctx.fillStyle = '#f6e3c8';
    ctx.beginPath(); ctx.ellipse(cx, cy + s * 0.22, s * 0.22, s * 0.16, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = INK;
    ctx.beginPath(); ctx.arc(cx - s * 0.15, cy - s * 0.02, s * 0.05, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(cx + s * 0.15, cy - s * 0.02, s * 0.05, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(cx, cy + s * 0.15, s * 0.07, 0, TAU); ctx.fill();
  }
  ctx.fillStyle = a.visor[0];
  ctx.beginPath(); ctx.ellipse(cx - s * 0.12, cy - s * 0.12, s * 0.38, s * 0.22, -0.3, 0, TAU); ctx.fill();
  ctx.restore();
}
const gameStars = Array.from({length: 110}, (_, i) => ({ x: (i * 97.31) % W, y: (i * 53.77) % H, r: i % 5 === 0 ? 1.7 : 0.8, p: i * 0.37 }));
function drawSpace(ctx, t){
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#0b1b38'); g.addColorStop(1, '#03060f');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#dff6ff';
  for (const s of gameStars){
    ctx.globalAlpha = 0.45 + 0.4 * Math.sin(t * 1.6 + s.p);
    ctx.beginPath();
    ctx.arc(s.x, (s.y + t * 8 * (s.r + 0.2)) % H, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/* ---------- Seeded randomness: duels replay the same route ---------- */
function mulberry32(a){
  return function(){
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function shuffle(arr, rng){
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--){
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/* ---------- Game framework ---------- */
// Every game is a factory: make(rng, pilot) -> sim
// sim.state: 'ready' | 'play' | 'ended' | 'over'
// update(dt) and key/pointer may return 'done' to finish the turn.
function base(id, rng, astro){
  const d = DEF_BY_ID[id];
  return {
    id, rng, astro, title: d.title, intro: d.intro, controls: d.controls,
    state: 'ready', score: 0, t: 0,
    R(a, b){ return a + (b - a) * this.rng(); },
    begin(){ this.state = 'play'; },
    key(){ return null; },
    pointer(){ return null; },
    update(){ return null; },
    draw(){},
    hud(){ return { l: ['—', '—'], r: ['—', '—'] }; }
  };
}

/* ===== 1. Orbit Catch ===== */
function makeOrbit(rng, astro){
  return Object.assign(base('orbit', rng, astro), {
    left: false, right: false, px: W / 2, items: [], spawn: 0, time: 30, lives: 3, flash: 0, bursts: [],
    key(k, down){
      if (k === 'ArrowLeft' || k === 'a' || k === 'A') this.left = down;
      if (k === 'ArrowRight' || k === 'd' || k === 'D') this.right = down;
      return null;
    },
    pointer(x, y, type){ if (type !== 'up') this.px = clamp(x, 36, W - 36); return null; },
    update(dt){
      this.t += dt;
      if (this.left) this.px -= 460 * dt;
      if (this.right) this.px += 460 * dt;
      this.px = clamp(this.px, 36, W - 36);
      this.time -= dt;
      this.flash = Math.max(0, this.flash - dt);
      this.spawn -= dt;
      if (this.spawn <= 0){
        this.spawn = Math.max(0.32, 0.85 - this.score / 500) * this.R(0.8, 1.2);
        const comet = this.rng() < 0.28;
        this.items.push({ x: this.R(30, W - 30), y: -20, vy: (this.R(150, 210) + this.score * 0.25) * (comet ? 1.1 : 1), comet, r: comet ? 14 : 11, spin: this.rng() * 6 });
      }
      for (const it of this.items){ it.y += it.vy * dt; it.spin += dt * 3; }
      const keep = [];
      for (const it of this.items){
        const hit = Math.abs(it.x - this.px) < 36 + it.r * 0.5 && Math.abs(it.y - PY) < 30 + it.r * 0.5;
        if (hit){
          if (it.comet){ this.lives--; this.flash = 0.5; this.bursts.push({ x: it.x, y: it.y, t: 0, c: '#ff425d' }); }
          else { this.score += 10; this.bursts.push({ x: it.x, y: it.y, t: 0, c: '#ffe27a' }); }
          continue;
        }
        if (it.y < H + 30) keep.push(it);
      }
      this.items = keep;
      for (const b of this.bursts) b.t += dt;
      this.bursts = this.bursts.filter(b => b.t < 0.45);
      if (this.time <= 0 || this.lives <= 0) return 'done';
      return null;
    },
    draw(ctx, t){
      drawSpace(ctx, t);
      for (const it of this.items){
        if (it.comet){
          ctx.fillStyle = 'rgba(255,66,93,.32)';
          ctx.beginPath(); ctx.moveTo(it.x - it.r * 0.6, it.y); ctx.lineTo(it.x + it.r * 0.6, it.y); ctx.lineTo(it.x, it.y - it.r * 3.4); ctx.fill();
          ctx.fillStyle = '#ff5b72'; ctx.shadowColor = '#ff425d'; ctx.shadowBlur = 16;
          ctx.beginPath(); ctx.arc(it.x, it.y, it.r, 0, Math.PI * 2); ctx.fill();
        } else {
          ctx.fillStyle = '#ffe27a'; ctx.shadowColor = '#ffd15c'; ctx.shadowBlur = 14;
          starPath(ctx, it.x, it.y, it.r, it.r * 0.45, 5, it.spin); ctx.fill();
        }
        ctx.shadowBlur = 0;
      }
      for (const b of this.bursts){
        ctx.globalAlpha = 1 - b.t / 0.45;
        ctx.strokeStyle = b.c; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(b.x, b.y, 10 + b.t * 70, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.globalAlpha = 1;
      if (this.flash > 0){ ctx.fillStyle = `rgba(255,66,93,${this.flash * 0.35})`; ctx.fillRect(0, 0, W, H); }
      drawAvatar(ctx, this.astro, this.px, PY, 18);
    },
    hud(){ return { l: ['TIME', Math.max(0, Math.ceil(this.time)) + 's'], r: ['LIVES', '♥'.repeat(Math.max(0, this.lives)) || '—'] }; }
  });
}

/* ===== 2. Docking Dance ===== */
function makeDock(rng, astro){
  return Object.assign(base('dock', rng, astro), {
    round: 0, rounds: 5, zc: 320, half: 70, locked: false, lockedPos: 0, hold: 0, label: '', labelPts: 0, labelT: 0, lastLabel: '—',
    newRound(){ this.zc = this.R(140, 500); this.half = Math.max(30, 72 - this.round * 9); this.locked = false; },
    begin(){ this.state = 'play'; this.newRound(); },
    markerPos(){ return 320 + 250 * Math.sin(this.t * (2.0 + this.round * 0.35)); },
    lock(){
      if (this.state !== 'play' || this.locked) return;
      const pos = this.markerPos();
      const d = Math.abs(pos - this.zc);
      let pts = 0, text = 'MISSED';
      if (d <= this.half * 0.2){ pts = 100; text = 'PERFECT DOCK'; }
      else if (d <= this.half * 0.6){ pts = 60; text = 'GOOD LOCK'; }
      else if (d <= this.half){ pts = 30; text = 'CAUGHT'; }
      this.score += pts;
      this.label = text; this.labelPts = pts; this.labelT = 1.2; this.lastLabel = text;
      this.locked = true; this.lockedPos = pos; this.hold = 1.1;
    },
    key(k, down){ if (down && (k === ' ' || k === 'Spacebar')) this.lock(); return null; },
    pointer(x, y, type){ if (type === 'down') this.lock(); return null; },
    update(dt){
      this.t += dt;
      this.labelT = Math.max(0, this.labelT - dt);
      if (this.locked){
        this.hold -= dt;
        if (this.hold <= 0){
          this.round++;
          if (this.round >= this.rounds) return 'done';
          this.newRound();
        }
      }
      return null;
    },
    draw(ctx, t){
      drawSpace(ctx, t);
      ctx.strokeStyle = 'rgba(160,210,255,.35)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(60, 220); ctx.lineTo(580, 220); ctx.stroke();
      ctx.fillStyle = 'rgba(160,210,255,.5)';
      for (let x = 60; x <= 580; x += 40) ctx.fillRect(x, 214, 2, 12);
      const zx = this.zc - this.half;
      ctx.fillStyle = 'rgba(111,255,170,.22)'; ctx.fillRect(zx, 196, this.half * 2, 48);
      ctx.strokeStyle = '#6fffaa'; ctx.lineWidth = 2; ctx.strokeRect(zx, 196, this.half * 2, 48);
      const pos = this.locked ? this.lockedPos : this.markerPos();
      ctx.strokeStyle = this.locked ? '#ffe27a' : '#81eaf0'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(pos, 190); ctx.lineTo(pos, 220); ctx.stroke();
      drawAvatar(ctx, this.astro, pos, 150, 14);
      label(ctx, `ROUND ${Math.min(this.round + 1, this.rounds)} / ${this.rounds}`, 22, 34, 13, '#91b5cb', 'left');
      if (this.labelT > 0){
        ctx.globalAlpha = Math.min(1, this.labelT * 2);
        label(ctx, this.label, W / 2, 310, 30, this.labelPts >= 60 ? '#6fffaa' : this.labelPts > 0 ? '#ffe27a' : '#ff8091', 'center', 900);
        label(ctx, `+${this.labelPts}`, W / 2, 342, 18, '#f6f8ff', 'center', 700);
        ctx.globalAlpha = 1;
      }
    },
    hud(){ return { l: ['ROUND', `${Math.min(this.round + 1, this.rounds)}/${this.rounds}`], r: ['LAST DOCK', this.lastLabel] }; }
  });
}

/* ===== 3. Constellation Memory ===== */
const CSTARS = [{x:150,y:130},{x:470,y:118},{x:320,y:222},{x:170,y:306},{x:488,y:300}];
function makeConst(rng, astro){
  return Object.assign(base('const', rng, astro), {
    level: 0, seq: [], input: [], phase: 'idle', step: 0, stepT: 0, waitT: 0, flashIdx: -1, flashT: 0, flashOk: true,
    begin(){ this.state = 'play'; this.level = 0; this.seq = []; this.beginLevel(); },
    beginLevel(){
      if (this.level === 0) this.seq = [0, 1, 2].map(() => Math.floor(this.R(0, CSTARS.length)));
      else this.seq.push(Math.floor(this.R(0, CSTARS.length)));
      this.phase = 'show'; this.step = 0; this.stepT = 0; this.input = [];
    },
    hitStar(x, y){
      for (let i = 0; i < CSTARS.length; i++) if (Math.hypot(x - CSTARS[i].x, y - CSTARS[i].y) <= 42) return i;
      return -1;
    },
    pointer(x, y, type){
      if (type !== 'down' || this.phase !== 'input') return null;
      const idx = this.hitStar(x, y);
      if (idx < 0) return null;
      if (idx === this.seq[this.input.length]){
        this.input.push(idx);
        this.flashIdx = idx; this.flashT = 0.25; this.flashOk = true;
        if (this.input.length === this.seq.length){
          this.score += this.seq.length * 10;
          this.level++;
          this.phase = 'wait'; this.waitT = 0.9;
        }
        return null;
      }
      this.flashIdx = idx; this.flashT = 0.45; this.flashOk = false;
      return 'done';
    },
    update(dt){
      this.t += dt;
      this.flashT = Math.max(0, this.flashT - dt);
      if (this.phase === 'show'){
        this.stepT += dt;
        if (this.stepT >= 0.85){
          this.step++; this.stepT = 0;
          if (this.step >= this.seq.length) this.phase = 'input';
        }
      } else if (this.phase === 'wait'){
        this.waitT -= dt;
        if (this.waitT <= 0) this.beginLevel();
      }
      return null;
    },
    draw(ctx, t){
      drawSpace(ctx, t);
      const lit = this.phase === 'show' && this.stepT < 0.6 && this.step < this.seq.length ? this.seq[this.step] : -1;
      ctx.strokeStyle = 'rgba(129,234,240,.12)'; ctx.lineWidth = 1.5;
      ctx.beginPath();
      CSTARS.forEach((s, i) => i ? ctx.lineTo(s.x, s.y) : ctx.moveTo(s.x, s.y));
      ctx.stroke();
      CSTARS.forEach((s, i) => {
        const isLit = i === lit || (i === this.flashIdx && this.flashT > 0);
        const color = i === this.flashIdx && this.flashT > 0 ? (this.flashOk ? '#6fffaa' : '#ff425d') : '#81eaf0';
        const r = isLit ? 26 : 18;
        ctx.save();
        ctx.shadowColor = isLit ? color : '#3c5a80'; ctx.shadowBlur = isLit ? 30 : 10;
        ctx.fillStyle = isLit ? color : '#2a4a72';
        ctx.beginPath(); ctx.arc(s.x, s.y, r, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        ctx.strokeStyle = 'rgba(200,235,255,.5)'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(s.x, s.y, 36, 0, Math.PI * 2); ctx.stroke();
      });
      const phaseText = this.phase === 'show' ? 'WATCH THE CONSTELLATION' : this.phase === 'input' ? `YOUR TURN · ${this.input.length} / ${this.seq.length}` : this.phase === 'wait' ? 'NICE · NEXT PATTERN' : 'READY';
      label(ctx, phaseText, W / 2, 40, 14, this.phase === 'input' ? '#6fffaa' : '#91b5cb', 'center', 900);
      drawAvatar(ctx, this.astro, 320, 354, 13);
    },
    hud(){ return { l: ['LEVEL', String(this.level + 1)], r: ['PATTERN', String(this.seq.length)] }; }
  });
}

/* ===== 4. Meteor Dodge ===== */
function makeMeteor(rng, astro){
  return Object.assign(base('meteor', rng, astro), {
    px: W / 2, left: false, right: false, items: [], spawn: 0,
    key(k, d){ if (k === 'ArrowLeft' || k === 'a' || k === 'A') this.left = d; if (k === 'ArrowRight' || k === 'd' || k === 'D') this.right = d; return null; },
    pointer(x, y, type){ if (type !== 'up') this.px = clamp(x, 30, W - 30); return null; },
    update(dt){
      this.t += dt;
      if (this.left) this.px -= 380 * dt;
      if (this.right) this.px += 380 * dt;
      this.px = clamp(this.px, 30, W - 30);
      this.spawn -= dt;
      if (this.spawn <= 0){
        this.spawn = this.R(0.22, 0.55) * Math.max(0.45, 1 - this.t / 70);
        this.items.push({ x: this.R(20, W - 20), y: -30, vy: this.R(150, 230) + this.t * 3, r: this.R(9, 20), rot: this.rng() * 6 });
      }
      for (const m of this.items){ m.y += m.vy * dt; m.rot += dt * 2; }
      for (const m of this.items){
        if (Math.abs(m.x - this.px) < 22 + m.r * 0.6 && Math.abs(m.y - PY) < 26 + m.r * 0.6) return 'done';
      }
      this.items = this.items.filter(m => m.y < H + 40);
      this.score = Math.floor(this.t) * 10;
      if (this.t >= 60) return 'done';
      return null;
    },
    draw(ctx, t){
      drawSpace(ctx, t);
      for (const m of this.items){
        ctx.fillStyle = 'rgba(160,140,130,.22)';
        ctx.beginPath(); ctx.moveTo(m.x - m.r * 0.4, m.y); ctx.lineTo(m.x + m.r * 0.4, m.y); ctx.lineTo(m.x, m.y - m.r * 2.6); ctx.fill();
        ctx.fillStyle = '#8c7b70';
        ctx.beginPath(); ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#5d4f47';
        ctx.beginPath(); ctx.arc(m.x + m.r * 0.3, m.y - m.r * 0.2, m.r * 0.25, 0, Math.PI * 2); ctx.fill();
      }
      drawAvatar(ctx, this.astro, this.px, PY, 18);
    },
    hud(){ return { l: ['SURVIVED', Math.floor(this.t) + 's'], r: ['GOAL', '60s'] }; }
  });
}

/* ===== 5. Fuel Gauge ===== */
function makeFuel(rng, astro){
  return Object.assign(base('fuel', rng, astro), {
    rounds: 6, round: 0, g: 0, holding: false, zc: 50, half: 10, resT: 0, lastPts: 0, phaseRes: false,
    newRound(){ this.zc = this.R(20, 80); this.half = Math.max(4, 10 - this.round); this.g = 0; this.phaseRes = false; },
    begin(){ this.state = 'play'; this.round = 0; this.newRound(); },
    release(){
      if (!this.holding || this.phaseRes) return;
      this.holding = false;
      const d = Math.abs(this.g - this.zc);
      this.lastPts = d <= this.half ? Math.max(0, 100 - Math.floor(d * 6)) : 0;
      this.score += this.lastPts;
      this.phaseRes = true; this.resT = 1.0;
    },
    key(k, down){
      if (k !== ' ' && k !== 'Spacebar') return null;
      if (down && !this.holding && !this.phaseRes){ this.holding = true; }
      else if (!down) this.release();
      return null;
    },
    pointer(x, y, type){
      if (type === 'down' && !this.holding && !this.phaseRes) this.holding = true;
      else if (type === 'up') this.release();
      return null;
    },
    update(dt){
      this.t += dt;
      if (this.phaseRes){
        this.resT -= dt;
        if (this.resT <= 0){
          this.round++;
          if (this.round >= this.rounds) return 'done';
          this.newRound();
        }
        return null;
      }
      if (this.holding){
        this.g += 70 * dt;
        if (this.g >= 100){ this.g = 100; this.holding = false; this.lastPts = 0; this.phaseRes = true; this.resT = 1.0; }
      }
      return null;
    },
    draw(ctx, t){
      drawSpace(ctx, t);
      const x0 = 80, w = 480, y0 = 200, h = 44;
      ctx.fillStyle = '#071b31'; rr(ctx, x0 - 6, y0 - 6, w + 12, h + 12, 10); ctx.fill();
      ctx.fillStyle = 'rgba(111,255,170,.28)';
      ctx.fillRect(x0 + (this.zc - this.half) / 100 * w, y0, this.half * 2 / 100 * w, h);
      ctx.strokeStyle = '#6fffaa'; ctx.lineWidth = 2;
      ctx.strokeRect(x0 + (this.zc - this.half) / 100 * w, y0, this.half * 2 / 100 * w, h);
      const gw = this.g / 100 * w;
      const grad = ctx.createLinearGradient(x0, 0, x0 + w, 0);
      grad.addColorStop(0, '#ff9a3c'); grad.addColorStop(1, '#ffe27a');
      ctx.fillStyle = grad; ctx.fillRect(x0, y0, gw, h);
      ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.strokeRect(x0, y0, w, h);
      drawAvatar(ctx, this.astro, x0 + gw, y0 - 36, 12);
      label(ctx, `ROUND ${Math.min(this.round + 1, this.rounds)} / ${this.rounds}`, 22, 34, 13, '#91b5cb', 'left');
      label(ctx, this.holding ? 'HOLD · RELEASE IN THE GREEN' : this.phaseRes ? (this.lastPts ? `+${this.lastPts}` : 'MISSED') : 'HOLD SPACE OR TAP-HOLD', W / 2, 300, 20, this.phaseRes && !this.lastPts ? '#ff8091' : '#f6f8ff', 'center', 900);
    },
    hud(){ return { l: ['ROUND', `${Math.min(this.round + 1, this.rounds)}/${this.rounds}`], r: ['LAST', this.phaseRes ? (this.lastPts ? '+' + this.lastPts : 'MISS') : '—'] }; }
  });
}

/* ===== 6. Asteroid Breaker ===== */
function makeBreaker(rng, astro){
  const bricks = [];
  for (let r = 0; r < 4; r++) for (let c = 0; c < 8; c++) bricks.push({ x: 8 + c * 78, y: 60 + r * 24, w: 72, h: 18, alive: true, hue: ['#ff6b6b','#ffb347','#ffe27a','#6fffaa'][r] });
  return Object.assign(base('breaker', rng, astro), {
    bricks, px: W / 2, left: false, right: false, bx: W / 2, by: 360, vx: 0, vy: 0, lives: 3, relaunch: 0.8, time: 90,
    speed: 280,
    key(k, d){ if (k === 'ArrowLeft' || k === 'a' || k === 'A') this.left = d; if (k === 'ArrowRight' || k === 'd' || k === 'D') this.right = d; return null; },
    pointer(x, y, type){ if (type !== 'up') this.px = clamp(x, 50, W - 50); return null; },
    update(dt){
      this.t += dt;
      if (this.left) this.px -= 480 * dt;
      if (this.right) this.px += 480 * dt;
      this.px = clamp(this.px, 50, W - 50);
      this.time -= dt;
      if (this.time <= 0) return 'done';
      if (this.vy === 0){
        this.bx = this.px; this.by = 360;
        this.relaunch -= dt;
        if (this.relaunch <= 0){ this.vy = -this.speed; this.vx = this.R(-110, 110); }
        return null;
      }
      this.bx += this.vx * dt; this.by += this.vy * dt;
      const r = 7;
      if (this.bx < r){ this.bx = r; this.vx = Math.abs(this.vx); }
      if (this.bx > W - r){ this.bx = W - r; this.vx = -Math.abs(this.vx); }
      if (this.by < r){ this.by = r; this.vy = Math.abs(this.vy); }
      if (this.vy > 0 && this.by + r >= 372 && this.by + r <= 386 && Math.abs(this.bx - this.px) <= 52){
        const off = (this.bx - this.px) / 52;
        this.vx = off * 300; this.vy = -Math.sqrt(Math.max(1, this.speed * this.speed - this.vx * this.vx));
        this.by = 372 - r;
      }
      for (const b of this.bricks){
        if (!b.alive) continue;
        if (this.bx + r > b.x && this.bx - r < b.x + b.w && this.by + r > b.y && this.by - r < b.y + b.h){
          b.alive = false; this.score += 10;
          const dx = Math.min(this.bx + r - b.x, b.x + b.w - (this.bx - r));
          const dy = Math.min(this.by + r - b.y, b.y + b.h - (this.by - r));
          if (dx < dy) this.vx = -this.vx; else this.vy = -this.vy;
          break;
        }
      }
      if (this.bricks.every(b => !b.alive)) return 'done';
      if (this.by > H + 10){
        this.lives--;
        this.vx = 0; this.vy = 0; this.relaunch = 0.8;
        if (this.lives <= 0) return 'done';
      }
      return null;
    },
    draw(ctx, t){
      drawSpace(ctx, t);
      for (const b of this.bricks){
        if (!b.alive) continue;
        ctx.fillStyle = b.hue; ctx.shadowColor = b.hue; ctx.shadowBlur = 8;
        rr(ctx, b.x, b.y, b.w, b.h, 4); ctx.fill();
      }
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#e8f7ff'; ctx.shadowColor = '#81eaf0'; ctx.shadowBlur = 14;
      rr(ctx, this.px - 50, 378, 100, 10, 5); ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#ffffff'; ctx.shadowColor = '#ffffff'; ctx.shadowBlur = 12;
      ctx.beginPath(); ctx.arc(this.bx, this.by, 7, 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 0;
    },
    hud(){ return { l: ['LIVES', '♥'.repeat(Math.max(0, this.lives)) || '—'], r: ['BRICKS', String(this.bricks.filter(b => b.alive).length)] }; }
  });
}

/* ===== 7. Rocket Math ===== */
function makeMath(rng, astro){
  return Object.assign(base('math', rng, astro), {
    a: 0, b: 0, op: '+', answer: 0, typed: '', flash: 0, flashOk: true, streak: 0, correct: 0, time: 45,
    newQ(){
      const k = Math.floor(this.R(0, 3));
      if (k === 0){ this.op = '+'; this.a = Math.floor(this.R(10, 99)); this.b = Math.floor(this.R(10, 99)); this.answer = this.a + this.b; }
      else if (k === 1){ this.op = '−'; this.a = Math.floor(this.R(20, 99)); this.b = Math.floor(this.R(2, this.a)); this.answer = this.a - this.b; }
      else { this.op = '×'; this.a = Math.floor(this.R(2, 12)); this.b = Math.floor(this.R(2, 12)); this.answer = this.a * this.b; }
      this.typed = '';
    },
    begin(){ this.state = 'play'; this.newQ(); },
    key(k, down){
      if (!down) return null;
      if (/^[0-9]$/.test(k) && this.typed.length < 4) this.typed += k;
      else if (k === 'Backspace') this.typed = this.typed.slice(0, -1);
      else if (k === 'Enter' && this.typed !== ''){
        if (parseInt(this.typed, 10) === this.answer){
          this.score += 10; this.correct++; this.streak++; this.flash = 0.25; this.flashOk = true; this.newQ();
        } else { this.streak = 0; this.flash = 0.4; this.flashOk = false; this.typed = ''; }
      }
      return null;
    },
    update(dt){
      this.t += dt; this.time -= dt; this.flash = Math.max(0, this.flash - dt);
      return this.time <= 0 ? 'done' : null;
    },
    draw(ctx, t){
      drawSpace(ctx, t);
      label(ctx, `${this.a} ${this.op} ${this.b} = ?`, W / 2, 150, 60, '#f6f8ff', 'center', 900);
      const box = this.typed || ' ';
      ctx.fillStyle = this.flash > 0 ? (this.flashOk ? 'rgba(111,255,170,.22)' : 'rgba(255,66,93,.25)') : '#071b31';
      rr(ctx, W / 2 - 110, 200, 220, 66, 10); ctx.fill();
      ctx.strokeStyle = this.flash > 0 ? (this.flashOk ? '#6fffaa' : '#ff425d') : '#81eaf0'; ctx.lineWidth = 2; ctx.stroke();
      label(ctx, box, W / 2, 233, 40, '#ffe27a', 'center', 900);
      label(ctx, 'TYPE THE ANSWER · ENTER TO LOCK IN', W / 2, 300, 13, '#91b5cb', 'center', 800);
      label(ctx, `STREAK ${this.streak}`, W / 2, 340, 16, '#81eaf0', 'center', 900);
    },
    hud(){ return { l: ['TIME', Math.max(0, Math.ceil(this.time)) + 's'], r: ['SOLVED', String(this.correct)] }; }
  });
}

/* ===== 8. Planet Match (memory pairs) ===== */
const PLANET_COLORS = ['#ff7a59', '#ffd15c', '#6fffaa', '#81eaf0', '#b28cff', '#ff8ad8'];
function makeMatch(rng, astro){
  const deck = shuffle([0, 1, 2, 3, 4, 5, 0, 1, 2, 3, 4, 5], rng);
  return Object.assign(base('match', rng, astro), {
    cards: deck.map(v => ({ v, open: false, done: false })),
    first: -1, second: -1, hideT: 0, lock: false, misses: 0, matched: 0,
    cellAt(i){ const c = i % 4, r = Math.floor(i / 4); return { x: 80 + c * 120, y: 60 + r * 100, w: 108, h: 88 }; },
    indexAt(x, y){
      for (let i = 0; i < this.cards.length; i++){
        const c = this.cellAt(i);
        if (x >= c.x && x <= c.x + c.w && y >= c.y && y <= c.y + c.h) return i;
      }
      return -1;
    },
    pointer(x, y, type){
      if (type !== 'down' || this.lock) return null;
      const i = this.indexAt(x, y);
      if (i < 0) return null;
      const card = this.cards[i];
      if (card.open || card.done) return null;
      card.open = true;
      if (this.first < 0){ this.first = i; return null; }
      this.second = i; this.lock = true; this.hideT = 0.8;
      return null;
    },
    update(dt){
      this.t += dt;
      if (this.second >= 0){
        this.hideT -= dt;
        if (this.hideT <= 0){
          const a = this.cards[this.first], b = this.cards[this.second];
          if (a.v === b.v){ a.done = true; b.done = true; this.matched++; this.score = Math.max(0, this.matched * 100 - this.misses * 10); }
          else { a.open = false; b.open = false; this.misses++; this.score = Math.max(0, this.matched * 100 - this.misses * 10); }
          this.first = -1; this.second = -1; this.lock = false;
          if (this.matched === 6) return 'done';
        }
      }
      return null;
    },
    draw(ctx, t){
      drawSpace(ctx, t);
      this.cards.forEach((card, i) => {
        const c = this.cellAt(i);
        const show = card.open || card.done;
        ctx.fillStyle = card.done ? 'rgba(111,255,170,.12)' : '#0b2442';
        ctx.strokeStyle = card.done ? '#6fffaa' : '#81eaf0'; ctx.lineWidth = 2;
        rr(ctx, c.x, c.y, c.w, c.h, 10); ctx.fill(); ctx.stroke();
        if (show){
          const col = PLANET_COLORS[card.v];
          ctx.save(); ctx.shadowColor = col; ctx.shadowBlur = 18; ctx.fillStyle = col;
          ctx.beginPath(); ctx.arc(c.x + c.w / 2, c.y + c.h / 2, 22, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
          ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.ellipse(c.x + c.w / 2, c.y + c.h / 2, 34, 9, -0.3, 0, Math.PI * 2); ctx.stroke();
        } else {
          label(ctx, '?', c.x + c.w / 2, c.y + c.h / 2, 28, '#3c5a80', 'center', 900);
        }
      });
    },
    hud(){ return { l: ['PAIRS', `${this.matched}/6`], r: ['MISSES', String(this.misses)] }; }
  });
}

/* ===== 9. Space Snake ===== */
function makeSnake(rng, astro){
  const COLS = 32, ROWS = 20, CELL = 20;
  return Object.assign(base('snake', rng, astro), {
    body: [{x:10,y:10},{x:9,y:10},{x:8,y:10}], dir: {x:1,y:0}, nextDir: {x:1,y:0}, stepT: 0, food: null, dead: false,
    placeFood(){
      const occupied = new Set(this.body.map(p => p.x + ',' + p.y));
      let f;
      do { f = { x: Math.floor(this.rng() * COLS), y: Math.floor(this.rng() * ROWS) }; } while (occupied.has(f.x + ',' + f.y));
      this.food = f;
    },
    begin(){ this.state = 'play'; this.placeFood(); },
    key(k, down){
      if (!down) return null;
      const map = { ArrowUp:{x:0,y:-1}, w:{x:0,y:-1}, W:{x:0,y:-1}, ArrowDown:{x:0,y:1}, s:{x:0,y:1}, S:{x:0,y:1}, ArrowLeft:{x:-1,y:0}, a:{x:-1,y:0}, A:{x:-1,y:0}, ArrowRight:{x:1,y:0}, d:{x:1,y:0}, D:{x:1,y:0} };
      const d = map[k];
      if (d && !(d.x === -this.dir.x && d.y === -this.dir.y)) this.nextDir = d;
      return null;
    },
    update(dt){
      this.t += dt;
      this.stepT += dt;
      const interval = Math.max(0.07, 0.14 - this.body.length * 0.0015);
      if (this.stepT < interval) return null;
      this.stepT = 0;
      this.dir = this.nextDir;
      const head = { x: this.body[0].x + this.dir.x, y: this.body[0].y + this.dir.y };
      if (head.x < 0 || head.y < 0 || head.x >= COLS || head.y >= ROWS) return 'done';
      if (this.body.some(p => p.x === head.x && p.y === head.y)) return 'done';
      this.body.unshift(head);
      if (this.food && head.x === this.food.x && head.y === this.food.y){
        this.score += 10; this.placeFood();
      } else {
        this.body.pop();
      }
      return null;
    },
    draw(ctx, t){
      drawSpace(ctx, t);
      ctx.strokeStyle = 'rgba(129,234,240,.07)'; ctx.lineWidth = 1;
      for (let x = 0; x <= COLS; x++){ ctx.beginPath(); ctx.moveTo(x * CELL, 0); ctx.lineTo(x * CELL, ROWS * CELL); ctx.stroke(); }
      for (let y = 0; y <= ROWS; y++){ ctx.beginPath(); ctx.moveTo(0, y * CELL); ctx.lineTo(COLS * CELL, y * CELL); ctx.stroke(); }
      if (this.food){
        ctx.fillStyle = '#ffe27a'; ctx.shadowColor = '#ffd15c'; ctx.shadowBlur = 14;
        starPath(ctx, this.food.x * CELL + CELL / 2, this.food.y * CELL + CELL / 2, 8, 3.5, 5, -Math.PI / 2); ctx.fill();
        ctx.shadowBlur = 0;
      }
      this.body.forEach((p, i) => {
        ctx.fillStyle = i === 0 ? this.astro.accent : this.astro.suit;
        rr(ctx, p.x * CELL + 2, p.y * CELL + 2, CELL - 4, CELL - 4, 5); ctx.fill();
      });
    },
    hud(){ return { l: ['LENGTH', String(this.body.length)], r: ['SPEED', String(Math.round(1 / Math.max(0.07, 0.14 - this.body.length * 0.0015)))] }; }
  });
}

/* ===== 10. Lunar Lander ===== */
function makeLander(rng, astro){
  return Object.assign(base('lander', rng, astro), {
    rounds: 3, round: 0, landed: 0, x: 320, y: 60, vx: 0, vy: 0, fuel: 100, padX: 320, thrust: false, sideL: false, sideR: false, resT: 0, resultText: '', resultOk: false, over: false,
    newRound(){ this.x = this.R(120, 520); this.y = 60; this.vx = this.R(-25, 25); this.vy = 0; this.fuel = 100; this.padX = this.R(110, 530); this.resultText = ''; this.over = false; },
    begin(){ this.state = 'play'; this.round = 0; this.newRound(); },
    key(k, down){
      if (k === ' ' || k === 'Spacebar') this.thrust = down;
      if (k === 'ArrowLeft' || k === 'a' || k === 'A') this.sideL = down;
      if (k === 'ArrowRight' || k === 'd' || k === 'D') this.sideR = down;
      return null;
    },
    update(dt){
      this.t += dt;
      if (this.over){
        this.resT -= dt;
        if (this.resT <= 0){
          this.round++;
          if (this.round >= this.rounds) return 'done';
          this.newRound();
        }
        return null;
      }
      const burning = this.fuel > 0;
      if (this.thrust && burning){ this.vy -= 130 * dt; this.fuel = Math.max(0, this.fuel - 22 * dt); }
      if (this.sideL && this.fuel > 0){ this.vx -= 42 * dt; this.fuel = Math.max(0, this.fuel - 9 * dt); }
      if (this.sideR && this.fuel > 0){ this.vx += 42 * dt; this.fuel = Math.max(0, this.fuel - 9 * dt); }
      this.vy += 58 * dt;
      this.x = clamp(this.x + this.vx * dt, 20, W - 20);
      if (this.x <= 20 || this.x >= W - 20) this.vx = 0;
      this.y += this.vy * dt;
      const ground = H - 44;
      if (this.y >= ground){
        this.y = ground;
        const soft = Math.abs(this.vy) < 42 && Math.abs(this.vx) < 32;
        const onPad = Math.abs(this.x - this.padX) < 46;
        this.over = true; this.resT = 1.4;
        if (soft && onPad){
          const pts = 100 + Math.floor(this.fuel);
          this.score += pts; this.landed++; this.resultText = `LANDED · +${pts}`; this.resultOk = true;
        } else {
          this.resultText = !onPad ? 'MISSED THE PAD' : 'TOO FAST · CRASH'; this.resultOk = false;
        }
      }
      return null;
    },
    draw(ctx, t){
      drawSpace(ctx, t);
      ctx.fillStyle = '#1b2d44'; ctx.fillRect(0, H - 40, W, 40);
      ctx.fillStyle = '#6fffaa'; ctx.shadowColor = '#6fffaa'; ctx.shadowBlur = 10;
      ctx.fillRect(this.padX - 46, H - 42, 92, 6); ctx.shadowBlur = 0;
      if (this.thrust && this.fuel > 0 && !this.over){
        ctx.fillStyle = 'rgba(255,190,90,.85)';
        ctx.beginPath(); ctx.moveTo(this.x - 7, this.y + 20); ctx.lineTo(this.x + 7, this.y + 20); ctx.lineTo(this.x, this.y + 20 + 16 + this.rng() * 6); ctx.fill();
      }
      drawAvatar(ctx, this.astro, this.x, this.y, 11);
      ctx.fillStyle = 'rgba(255,255,255,.1)'; ctx.fillRect(W - 150, 20, 120, 10);
      ctx.fillStyle = this.fuel > 25 ? '#81eaf0' : '#ff8091'; ctx.fillRect(W - 150, 20, 120 * this.fuel / 100, 10);
      label(ctx, `ROUND ${Math.min(this.round + 1, this.rounds)} / ${this.rounds}`, 22, 34, 13, '#91b5cb', 'left');
      label(ctx, `VY ${Math.round(this.vy)}  VX ${Math.round(this.vx)}`, 22, 56, 12, '#91b5cb', 'left', 700);
      if (this.over) label(ctx, this.resultText, W / 2, 180, 28, this.resultOk ? '#6fffaa' : '#ff8091', 'center', 900);
      else label(ctx, 'SPACE = THRUST · ←→ = STEER', W / 2, 376, 12, '#91b5cb', 'center', 800);
    },
    hud(){ return { l: ['FUEL', Math.round(this.fuel) + '%'], r: ['LANDED', `${this.landed}/${this.rounds}`] }; }
  });
}

/* ===== 11. Star Whack ===== */
const HOLES = [];
for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) HOLES.push({ x: 160 + c * 160, y: 140 + r * 100 });
function makeWhack(rng, astro){
  return Object.assign(base('whack', rng, astro), {
    stars: [], spawnT: 0.6, time: 30, hits: 0, flash: null, flashT: 0,
    pointer(x, y, type){
      if (type !== 'down') return null;
      for (let i = 0; i < this.stars.length; i++){
        const s = this.stars[i];
        const h = HOLES[s.h];
        if (Math.hypot(x - h.x, y - h.y) <= 44){
          this.stars.splice(i, 1);
          this.score += 10; this.hits++;
          this.flash = { x: h.x, y: h.y }; this.flashT = 0.3;
          return null;
        }
      }
      return null;
    },
    update(dt){
      this.t += dt;
      this.time -= dt;
      this.flashT = Math.max(0, this.flashT - dt);
      this.spawnT -= dt;
      if (this.spawnT <= 0){
        this.spawnT = Math.max(0.28, 0.6 - this.t / 120) * this.R(0.8, 1.2);
        const used = new Set(this.stars.map(s => s.h));
        const free = HOLES.map((_, i) => i).filter(i => !used.has(i));
        if (free.length) this.stars.push({ h: free[Math.floor(this.rng() * free.length)], life: Math.max(0.6, 1.1 - this.t / 60), max: 1.1 });
      }
      for (const s of this.stars) s.life -= dt;
      this.stars = this.stars.filter(s => s.life > 0);
      return this.time <= 0 ? 'done' : null;
    },
    draw(ctx, t){
      drawSpace(ctx, t);
      for (const h of HOLES){
        ctx.fillStyle = 'rgba(0,0,0,.45)';
        ctx.beginPath(); ctx.ellipse(h.x, h.y + 20, 44, 14, 0, 0, Math.PI * 2); ctx.fill();
      }
      for (const s of this.stars){
        const h = HOLES[s.h];
        const grow = Math.min(1, (s.max - s.life) / 0.15);
        ctx.fillStyle = '#ffe27a'; ctx.shadowColor = '#ffd15c'; ctx.shadowBlur = 16;
        starPath(ctx, h.x, h.y - 6, 26 * grow, 11 * grow, 5, -Math.PI / 2); ctx.fill();
        ctx.shadowBlur = 0;
      }
      if (this.flash && this.flashT > 0){
        ctx.globalAlpha = this.flashT / 0.3;
        ctx.strokeStyle = '#6fffaa'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(this.flash.x, this.flash.y - 6, 50 - this.flashT * 60, 0, Math.PI * 2); ctx.stroke();
        ctx.globalAlpha = 1;
      }
    },
    hud(){ return { l: ['TIME', Math.max(0, Math.ceil(this.time)) + 's'], r: ['HITS', String(this.hits)] }; }
  });
}

/* ===== 12. Signal Match (Stroop) ===== */
const SIG = [
  { k:'r', name:'RED', color:'#ff425d' },
  { k:'g', name:'GREEN', color:'#6fffaa' },
  { k:'b', name:'BLUE', color:'#5aa8ff' },
  { k:'y', name:'YELLOW', color:'#ffe27a' }
];
function makeSignal(rng, astro){
  return Object.assign(base('signal', rng, astro), {
    word: 0, ink: 1, time: 30, flash: 0, flashOk: true, correct: 0,
    newQ(){
      this.word = Math.floor(this.R(0, 4));
      let ink; do { ink = Math.floor(this.R(0, 4)); } while (ink === this.word);
      this.ink = ink;
    },
    begin(){ this.state = 'play'; this.newQ(); },
    answer(i){
      if (i === this.ink){ this.score += 10; this.correct++; this.flashOk = true; }
      else { this.score = Math.max(0, this.score - 5); this.flashOk = false; }
      this.flash = 0.25;
      this.newQ();
    },
    key(k, down){
      if (!down) return null;
      const i = SIG.findIndex(s => s.k === String(k).toLowerCase());
      if (i >= 0) this.answer(i);
      return null;
    },
    pointer(x, y, type){
      if (type !== 'down') return null;
      for (let i = 0; i < 4; i++){
        const b = { x: 40 + i * 150, y: 320, w: 130, h: 52 };
        if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h){ this.answer(i); return null; }
      }
      return null;
    },
    update(dt){
      this.t += dt; this.time -= dt; this.flash = Math.max(0, this.flash - dt);
      return this.time <= 0 ? 'done' : null;
    },
    draw(ctx, t){
      drawSpace(ctx, t);
      label(ctx, SIG[this.word].name, W / 2, 150, 84, SIG[this.ink].color, 'center', 900);
      label(ctx, 'NAME THE INK COLOR, NOT THE WORD', W / 2, 220, 13, '#91b5cb', 'center', 800);
      for (let i = 0; i < 4; i++){
        const b = { x: 40 + i * 150, y: 320, w: 130, h: 52 };
        ctx.fillStyle = 'rgba(7,27,49,.9)';
        rr(ctx, b.x, b.y, b.w, b.h, 8); ctx.fill();
        ctx.strokeStyle = SIG[i].color; ctx.lineWidth = 2; ctx.stroke();
        label(ctx, `${SIG[i].name} · ${SIG[i].k.toUpperCase()}`, b.x + b.w / 2, b.y + b.h / 2, 13, SIG[i].color, 'center', 900);
      }
      if (this.flash > 0){
        ctx.fillStyle = this.flashOk ? 'rgba(111,255,170,.12)' : 'rgba(255,66,93,.14)';
        ctx.fillRect(0, 0, W, H);
      }
    },
    hud(){ return { l: ['TIME', Math.max(0, Math.ceil(this.time)) + 's'], r: ['CORRECT', String(this.correct)] }; }
  });
}

/* ===== 13. Sky Hopper ===== */
function makeHopper(rng, astro){
  return Object.assign(base('hopper', rng, astro), {
    plats: [{ x: 320, y: 0, w: 200 }], px: 320, py: 40, vy: 0, prevY: 40, camY: 0, left: false, right: false, maxH: 0,
    key(k, d){ if (k === 'ArrowLeft' || k === 'a' || k === 'A') this.left = d; if (k === 'ArrowRight' || k === 'd' || k === 'D') this.right = d; return null; },
    pointer(x, y, type){ if (type !== 'up') this.px = clamp(x, 12, W - 12); return null; },
    update(dt){
      this.t += dt;
      if (this.left) this.px -= 260 * dt;
      if (this.right) this.px += 260 * dt;
      if (this.px < 0) this.px += W;
      if (this.px > W) this.px -= W;
      this.prevY = this.py;
      this.vy -= 900 * dt;
      this.py += this.vy * dt;
      if (this.vy < 0){
        for (const p of this.plats){
          if (this.prevY >= p.y && this.py <= p.y && Math.abs(this.px - p.x) < p.w / 2 + 8){
            this.vy = 560; this.py = p.y; break;
          }
        }
      }
      this.camY = Math.max(this.camY, this.py - 180);
      const top = this.plats[this.plats.length - 1];
      while (top && this.plats[this.plats.length - 1].y < this.camY + H + 120){
        const last = this.plats[this.plats.length - 1];
        this.plats.push({ x: this.R(60, W - 60), y: last.y + this.R(70, 115), w: this.R(70, 120) });
      }
      this.plats = this.plats.filter(p => p.y > this.camY - 120);
      this.maxH = Math.max(this.maxH, this.py);
      this.score = Math.max(0, Math.floor(this.maxH / 10));
      if (this.py < this.camY - 40) return 'done';
      return null;
    },
    draw(ctx, t){
      drawSpace(ctx, t);
      const sy = wy => H - 40 - (wy - this.camY);
      for (const p of this.plats){
        const y = sy(p.y);
        if (y < -20 || y > H + 20) continue;
        ctx.fillStyle = '#6fffaa'; ctx.shadowColor = '#6fffaa'; ctx.shadowBlur = 10;
        rr(ctx, p.x - p.w / 2, y - 6, p.w, 8, 4); ctx.fill();
        ctx.shadowBlur = 0;
      }
      drawAvatar(ctx, this.astro, this.px, sy(this.py) - 14, 10);
      label(ctx, `HEIGHT ${Math.floor(this.maxH / 10)} M`, 22, 34, 13, '#91b5cb', 'left');
    },
    hud(){ return { l: ['HEIGHT', `${Math.floor(this.maxH / 10)}m`], r: ['GOAL', 'KEEP HOPPING'] }; }
  });
}

/* ===== 14. Cargo Drop ===== */
function makeCargo(rng, astro){
  return Object.assign(base('cargo', rng, astro), {
    stack: [{ x: 220, w: 200 }], cur: { x: 0, w: 200 }, dir: 1, speed: 150, over: false,
    begin(){ this.state = 'play'; this.spawnPiece(); },
    spawnPiece(){
      const top = this.stack[this.stack.length - 1];
      this.cur = { x: 0, w: top.w };
      this.dir = this.rng() < 0.5 ? -1 : 1;
      this.speed = 150 + this.stack.length * 8;
    },
    drop(){
      if (this.over || this.state !== 'play') return 'done';
      const top = this.stack[this.stack.length - 1];
      const left = Math.max(this.cur.x, top.x);
      const right = Math.min(this.cur.x + this.cur.w, top.x + top.w);
      const ov = right - left;
      if (ov <= 2){ this.over = true; return 'done'; }
      this.stack.push({ x: left, w: ov });
      this.score = (this.stack.length - 1) * 10;
      this.spawnPiece();
      return null;
    },
    key(k, down){ if (down && (k === ' ' || k === 'Spacebar')) return this.drop(); return null; },
    pointer(x, y, type){ if (type === 'down') return this.drop(); return null; },
    update(dt){
      this.t += dt;
      this.cur.x += this.dir * this.speed * dt;
      if (this.cur.x < 0){ this.cur.x = 0; this.dir = 1; }
      if (this.cur.x + this.cur.w > W){ this.cur.x = W - this.cur.w; this.dir = -1; }
      return null;
    },
    draw(ctx, t){
      drawSpace(ctx, t);
      const levelH = 22;
      const n = this.stack.length;
      const cam = Math.max(0, n * levelH - 230);
      const baseY = H - 30 + cam;
      this.stack.forEach((b, i) => {
        const y = baseY - (i + 1) * levelH;
        ctx.fillStyle = i === 0 ? '#34506f' : PLANET_COLORS[i % PLANET_COLORS.length];
        ctx.shadowColor = PLANET_COLORS[i % PLANET_COLORS.length]; ctx.shadowBlur = 8;
        rr(ctx, b.x, y, b.w, levelH - 4, 5); ctx.fill();
        ctx.shadowBlur = 0;
      });
      const topY = baseY - n * levelH;
      const py = Math.max(60, topY - 46);
      ctx.fillStyle = '#ffe27a'; ctx.shadowColor = '#ffd15c'; ctx.shadowBlur = 14;
      rr(ctx, this.cur.x, py, this.cur.w, levelH - 4, 5); ctx.fill();
      ctx.shadowBlur = 0;
      label(ctx, 'CLICK OR SPACE TO DROP', W / 2, 376, 12, '#91b5cb', 'center', 800);
      label(ctx, `CARGO ${n - 1}`, 22, 34, 13, '#91b5cb', 'left');
    },
    hud(){ return { l: ['CARGO', String(this.stack.length - 1)], r: ['WIDTH', String(Math.round(this.stack[this.stack.length - 1].w))] }; }
  });
}

/* ===== 15. Number Hunt ===== */
function makeHunt(rng, astro){
  const nums = shuffle(Array.from({length: 25}, (_, i) => i + 1), rng);
  return Object.assign(base('hunt', rng, astro), {
    nums, next: 1, done: new Set(), penalty: 0, wrongT: 0, wrongIdx: -1, timeLimit: 60,
    cellAt(i){ const c = i % 5, r = Math.floor(i / 5); return { x: 70 + c * 100, y: 56 + r * 60, w: 90, h: 50 }; },
    pointer(x, y, type){
      if (type !== 'down' || this.next > 25) return null;
      for (let i = 0; i < 25; i++){
        const c = this.cellAt(i);
        if (x >= c.x && x <= c.x + c.w && y >= c.y && y <= c.y + c.h){
          if (this.nums[i] === this.next){
            this.done.add(i); this.next++;
            if (this.next > 25){ this.score = Math.max(0, 1000 - Math.floor(this.t * 25)); return 'done'; }
          } else {
            this.penalty += 2; this.t += 2; this.wrongT = 0.3; this.wrongIdx = i;
          }
          return null;
        }
      }
      return null;
    },
    update(dt){
      this.t += dt;
      this.wrongT = Math.max(0, this.wrongT - dt);
      if (this.t >= this.timeLimit){ this.score = 0; return 'done'; }
      return null;
    },
    draw(ctx, t){
      drawSpace(ctx, t);
      for (let i = 0; i < 25; i++){
        const c = this.cellAt(i);
        const isDone = this.done.has(i);
        const isWrong = this.wrongT > 0 && this.wrongIdx === i;
        ctx.fillStyle = isDone ? 'rgba(111,255,170,.18)' : isWrong ? 'rgba(255,66,93,.25)' : '#0b2442';
        ctx.strokeStyle = isDone ? '#6fffaa' : '#81eaf0'; ctx.lineWidth = 2;
        rr(ctx, c.x, c.y, c.w, c.h, 8); ctx.fill(); ctx.stroke();
        label(ctx, String(this.nums[i]), c.x + c.w / 2, c.y + c.h / 2, 22, isDone ? '#6fffaa' : '#f6f8ff', 'center', 900);
      }
      label(ctx, `FIND ${Math.min(this.next, 25)} · TIME ${Math.max(0, Math.ceil(this.timeLimit - this.t))}s`, W / 2, 380, 14, '#91b5cb', 'center', 800);
    },
    hud(){ return { l: ['NEXT', String(Math.min(this.next, 25))], r: ['TIME', Math.max(0, Math.ceil(this.timeLimit - this.t)) + 's'] }; }
  });
}

/* ===== 16. Ion Cannon ===== */
function makeIon(rng, astro){
  const aliens = [];
  for (let r = 0; r < 3; r++) for (let c = 0; c < 8; c++) aliens.push({ x: 90 + c * 60, y: 60 + r * 46, alive: true });
  return Object.assign(base('ion', rng, astro), {
    aliens, dir: 1, speed: 26, px: W / 2, left: false, right: false, fire: false, cool: 0, shots: [], time: 60,
    key(k, d){
      if (k === 'ArrowLeft' || k === 'a' || k === 'A') this.left = d;
      if (k === 'ArrowRight' || k === 'd' || k === 'D') this.right = d;
      if (k === ' ' || k === 'Spacebar') this.fire = d;
      return null;
    },
    pointer(x, y, type){
      if (type === 'move' || type === 'down') this.px = clamp(x, 30, W - 30);
      if (type === 'down') this.fireNow();
      return null;
    },
    fireNow(){ if (this.cool <= 0 && this.shots.length < 4){ this.shots.push({ x: this.px, y: PY - 16 }); this.cool = 0.28; } },
    update(dt){
      this.t += dt; this.time -= dt;
      if (this.left) this.px -= 320 * dt;
      if (this.right) this.px += 320 * dt;
      this.px = clamp(this.px, 30, W - 30);
      this.cool -= dt;
      if (this.fire) this.fireNow();
      for (const s of this.shots) s.y -= 460 * dt;
      this.shots = this.shots.filter(s => s.y > -10);
      const alive = this.aliens.filter(a => a.alive);
      for (const a of alive) a.x += this.dir * this.speed * dt;
      if (alive.length){
        const minX = Math.min(...alive.map(a => a.x)), maxX = Math.max(...alive.map(a => a.x));
        if (maxX > W - 24 || minX < 24){
          this.dir *= -1;
          for (const a of alive) a.y += 18;
          this.speed += 3;
        }
      }
      for (const s of this.shots){
        for (const a of this.aliens){
          if (a.alive && Math.abs(s.x - a.x) < 20 && Math.abs(s.y - a.y) < 14){
            a.alive = false; s.y = -99; this.score += 10;
          }
        }
      }
      this.shots = this.shots.filter(s => s.y > -10);
      if (this.aliens.every(a => !a.alive)){ this.score += 100; return 'done'; }
      if (this.aliens.some(a => a.alive && a.y + 14 >= PY - 22)) return 'done';
      return this.time <= 0 ? 'done' : null;
    },
    draw(ctx, t){
      drawSpace(ctx, t);
      for (const a of this.aliens){
        if (!a.alive) continue;
        ctx.fillStyle = '#b28cff'; ctx.shadowColor = '#b28cff'; ctx.shadowBlur = 10;
        rr(ctx, a.x - 18, a.y - 12, 36, 24, 8); ctx.fill();
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#fff';
        ctx.beginPath(); ctx.arc(a.x - 7, a.y - 1, 3, 0, Math.PI * 2); ctx.arc(a.x + 7, a.y - 1, 3, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = '#ffe27a'; ctx.shadowColor = '#ffe27a'; ctx.shadowBlur = 8;
      for (const s of this.shots){ ctx.fillRect(s.x - 2, s.y - 8, 4, 14); }
      ctx.shadowBlur = 0;
      drawAvatar(ctx, this.astro, this.px, PY, 16);
      label(ctx, `TIME ${Math.max(0, Math.ceil(this.time))}s`, 22, 34, 13, '#91b5cb', 'left');
    },
    hud(){ return { l: ['TIME', Math.max(0, Math.ceil(this.time)) + 's'], r: ['ALIENS', String(this.aliens.filter(a => a.alive).length)] }; }
  });
}

/* ===== 17. Word Scramble ===== */
const WORDS = ['PLANET','ORBIT','COMET','GALAXY','ROCKET','NEBULA','SATURN','JUPITER','ASTRONAUT','GRAVITY','MODULE','STATION','SHUTTLE','ECLIPSE','METEOR','LAUNCH','PULSAR','QUASAR','ASTEROID','AURORA','VENUS','COSMOS','LUNAR','SATELLITE','SPACEWALK','TELESCOPE','PARSEC','COSMIC'];
function makeScramble(rng, astro){
  return Object.assign(base('scramble', rng, astro), {
    word: '', shown: '', typed: '', time: 60, flash: 0, flashOk: true, solved: 0,
    newWord(){
      this.word = WORDS[Math.floor(this.R(0, WORDS.length))];
      let s;
      do { s = shuffle(this.word.split(''), this.rng).join(''); } while (s === this.word);
      this.shown = s; this.typed = '';
    },
    begin(){ this.state = 'play'; this.newWord(); },
    key(k, down){
      if (!down) return null;
      if (/^[a-zA-Z]$/.test(k) && this.typed.length < 12) this.typed += k.toUpperCase();
      else if (k === 'Backspace') this.typed = this.typed.slice(0, -1);
      else if (k === 'Enter' && this.typed){
        if (this.typed === this.word){ this.score += 10; this.solved++; this.flash = 0.25; this.flashOk = true; this.newWord(); }
        else { this.flash = 0.4; this.flashOk = false; this.typed = ''; }
      }
      return null;
    },
    update(dt){
      this.t += dt; this.time -= dt; this.flash = Math.max(0, this.flash - dt);
      return this.time <= 0 ? 'done' : null;
    },
    draw(ctx, t){
      drawSpace(ctx, t);
      label(ctx, 'UNSCRAMBLE THE SPACE WORD', W / 2, 90, 13, '#91b5cb', 'center', 800);
      label(ctx, this.shown.split('').join(' '), W / 2, 160, 52, '#f6f8ff', 'center', 900);
      ctx.fillStyle = this.flash > 0 ? (this.flashOk ? 'rgba(111,255,170,.22)' : 'rgba(255,66,93,.25)') : '#071b31';
      rr(ctx, W / 2 - 180, 230, 360, 60, 10); ctx.fill();
      ctx.strokeStyle = '#81eaf0'; ctx.lineWidth = 2; ctx.stroke();
      label(ctx, (this.typed || ' ') + (Math.floor(this.t * 2) % 2 ? '|' : ''), W / 2, 260, 30, '#ffe27a', 'center', 900);
      label(ctx, 'TYPE · ENTER TO SUBMIT · BACKSPACE TO FIX', W / 2, 330, 12, '#91b5cb', 'center', 800);
      label(ctx, `TIME ${Math.max(0, Math.ceil(this.time))}s`, 22, 34, 13, '#91b5cb', 'left');
    },
    hud(){ return { l: ['SOLVED', String(this.solved)], r: ['TIME', Math.max(0, Math.ceil(this.time)) + 's'] }; }
  });
}

/* ===== 18. Pulse Pong ===== */
function makePong(rng, astro){
  return Object.assign(base('pong', rng, astro), {
    py: 200, up: false, down: false, bx: 320, by: 200, vx: -260, vy: 0, speed: 260, rallies: 0,
    begin(){ this.state = 'play'; this.vy = this.R(-120, 120); },
    key(k, d){ if (k === 'ArrowUp' || k === 'w' || k === 'W') this.up = d; if (k === 'ArrowDown' || k === 's' || k === 'S') this.down = d; return null; },
    pointer(x, y, type){ if (type !== 'up') this.py = clamp(y, 45, H - 45); return null; },
    update(dt){
      this.t += dt;
      if (this.up) this.py -= 380 * dt;
      if (this.down) this.py += 380 * dt;
      this.py = clamp(this.py, 45, H - 45);
      this.bx += this.vx * dt; this.by += this.vy * dt;
      if (this.by < 8){ this.by = 8; this.vy = Math.abs(this.vy); }
      if (this.by > H - 8){ this.by = H - 8; this.vy = -Math.abs(this.vy); }
      if (this.bx > W - 8){ this.bx = W - 8; this.vx = -Math.abs(this.vx); }
      if (this.vx < 0 && this.bx <= 44 && Math.abs(this.by - this.py) <= 48){
        const off = (this.by - this.py) / 48;
        this.speed *= 1.04;
        this.vx = Math.abs(this.speed * Math.cos(off * 0.9));
        this.vy = off * 260;
        this.bx = 44;
        this.rallies++;
        this.score += 10;
      }
      if (this.bx < 0) return 'done';
      return null;
    },
    draw(ctx, t){
      drawSpace(ctx, t);
      ctx.strokeStyle = 'rgba(129,234,240,.2)'; ctx.setLineDash([6, 10]); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(W - 30, 0); ctx.lineTo(W - 30, H); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = this.astro.accent; ctx.shadowColor = this.astro.accent; ctx.shadowBlur = 14;
      rr(ctx, 30, this.py - 48, 10, 96, 5); ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#ffffff'; ctx.shadowColor = '#ffffff'; ctx.shadowBlur = 12;
      ctx.beginPath(); ctx.arc(this.bx, this.by, 7, 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 0;
      label(ctx, `RALLIES ${this.rallies}`, 22, 34, 13, '#91b5cb', 'left');
    },
    hud(){ return { l: ['RALLIES', String(this.rallies)], r: ['SPEED', String(Math.round(this.speed))] }; }
  });
}

/* ---------- Catalogue ---------- */
const DEFS = [
  { id:'orbit',    title:'Orbit Catch',          cat:'Arcade',    desc:'Catch stars, dodge comets.', make:makeOrbit,
    intro:'Catch the gold stars and dodge the red comets. You have 30 seconds and three lives.', controls:'Move: mouse / touch, or ← → arrow keys (A / D also work)' },
  { id:'dock',     title:'Docking Dance',        cat:'Precision', desc:'Lock in inside the window.', make:makeDock,
    intro:'The pilot sweeps along the track. Lock in while the marker sits inside the green docking window. The window shrinks every round. Five rounds, 500 points max.', controls:'Lock: Space or click / tap the playfield' },
  { id:'const',    title:'Constellation Memory', cat:'Memory',    desc:'Repeat the star pattern.', make:makeConst,
    intro:'Watch the constellation light up, then repeat the pattern by tapping the stars in the same order. Each round adds one star. One wrong star ends the flight.', controls:'Tap the stars in the same order you saw them' },
  { id:'meteor',   title:'Meteor Dodge',         cat:'Arcade',    desc:'Survive 60 seconds of meteors.', make:makeMeteor,
    intro:'Survive the meteor shower for 60 seconds. Every second you survive is worth 10 points. One hit ends the flight.', controls:'Move: mouse / touch, or ← → arrow keys' },
  { id:'fuel',     title:'Fuel Gauge',           cat:'Precision', desc:'Release in the green zone.', make:makeFuel,
    intro:'Hold to fill the fuel gauge, then release inside the green zone. The zone shrinks each round. Six rounds.', controls:'Hold Space (or press and hold) to fill · release to lock' },
  { id:'breaker',  title:'Asteroid Breaker',     cat:'Arcade',    desc:'Clear the asteroid wall.', make:makeBreaker,
    intro:'Bounce the ball off your paddle and break every asteroid. Three lives, 90 seconds. Hit the paddle edges to steer the ball.', controls:'Move paddle: mouse / touch, or ← → arrow keys' },
  { id:'math',     title:'Rocket Math',          cat:'Brain',     desc:'Solve it first.', make:makeMath,
    intro:'Solve as many sums as you can in 45 seconds. Type the answer and press Enter. Wrong answers cost nothing, but they slow you down.', controls:'Type numbers · Enter to lock in · Backspace to fix' },
  { id:'match',    title:'Planet Match',         cat:'Memory',    desc:'Find all six planet pairs.', make:makeMatch,
    intro:'Flip two cards at a time and find all six planet pairs. Each miss costs 10 points, each match is worth 100.', controls:'Click / tap two cards' },
  { id:'snake',    title:'Space Snake',          cat:'Arcade',    desc:'Eat stars, avoid the walls.', make:makeSnake,
    intro:'Steer the snake, eat the golden stars and grow. Hitting a wall or yourself ends the flight. Each star is worth 10 points.', controls:'Arrow keys or WASD to steer' },
  { id:'lander',   title:'Lunar Lander',         cat:'Precision', desc:'Land softly on the pad.', make:makeLander,
    intro:'Land softly on the green pad. Keep your vertical and horizontal speed low, and save fuel. Three landings, 100 points plus leftover fuel each.', controls:'SPACE = thrust · ← → = steer' },
  { id:'whack',    title:'Star Whack',           cat:'Arcade',    desc:'Hit stars before they fade.', make:makeWhack,
    intro:'Stars pop up in the holes and fade quickly. Tap them before they disappear. 30 seconds.', controls:'Tap / click the stars' },
  { id:'signal',   title:'Signal Match',         cat:'Brain',     desc:'Name the ink, not the word.', make:makeSignal,
    intro:'The word says one color, but the ink shows another. Name the INK color. Correct +10, wrong −5, 30 seconds.', controls:'Press R · G · B · Y, or click the button' },
  { id:'hopper',   title:'Sky Hopper',           cat:'Arcade',    desc:'Bounce as high as you can.', make:makeHopper,
    intro:'Bounce from platform to platform and climb as high as you can. Miss a platform and the flight ends. Score is your height in metres.', controls:'← → arrow keys or mouse / touch to steer' },
  { id:'cargo',    title:'Cargo Drop',           cat:'Precision', desc:'Stack cargo before it topples.', make:makeCargo,
    intro:'Drop each cargo block onto the stack. Land it partly on the block below to keep it. If there is no overlap, the stack falls and the flight ends.', controls:'Click / tap or Space to drop' },
  { id:'hunt',     title:'Number Hunt',          cat:'Brain',     desc:'Find 1 to 25, in order.', make:makeHunt,
    intro:'Find the numbers 1 to 25 in order. A wrong tile adds 2 seconds to your time. Faster is better, and 60 seconds is the limit.', controls:'Click / tap the numbers in order' },
  { id:'ion',      title:'Ion Cannon',           cat:'Arcade',    desc:'Shoot the alien wave down.', make:makeIon,
    intro:'Shoot the alien wave before it reaches your ship. Clear the whole wave for a bonus. 60 seconds.', controls:'← → to move · Space or click to fire' },
  { id:'scramble', title:'Word Scramble',        cat:'Brain',     desc:'Unscramble space words fast.', make:makeScramble,
    intro:'Unscramble space words as quickly as you can. Each solved word is worth 10 points. 60 seconds.', controls:'Type letters · Enter to submit · Backspace to fix' },
  { id:'pong',     title:'Pulse Pong',           cat:'Arcade',    desc:'Keep the rally going.', make:makePong,
    intro:'Keep the pulse alive against the wall. The ball speeds up with every return. Miss and the flight ends.', controls:'↑ ↓ arrow keys / W S, or mouse / touch' }
];
const DEF_BY_ID = Object.fromEntries(DEFS.map(d => [d.id, d]));

/* ---------- Pilot + session state ---------- */
function currentAstro(){ return CREW_BY_ID[pickId]; }
function playerPilot(idx){
  if (idx === 0) return currentAstro();
  const i = CREW.findIndex(c => c.id === pickId);
  return CREW[(i + 1) % CREW.length];
}

/* ---------- Crew picker ---------- */
const crewGrid = $('crewGrid');
const cardDraws = [];
let previewCtx = null;
const reduceMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
function renderCrew(){
  crewGrid.innerHTML = '';
  cardDraws.length = 0;
  for (const c of CREW){
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'crew-card';
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', String(c.id === pickId));
    b.dataset.id = c.id;
    b.style.setProperty('--accent', c.accent);
    b.style.setProperty('--glow', c.accent + '66');
    const cv = document.createElement('canvas');
    cv.setAttribute('aria-hidden', 'true');
    const code = document.createElement('i');
    code.className = 'code'; code.textContent = c.code;
    const name = document.createElement('b'); name.textContent = c.name;
    const role = document.createElement('span'); role.textContent = c.role;
    if (c.tag){ const tg = document.createElement('em'); tg.className = 'goat'; tg.textContent = c.tag; b.append(code, cv, name, tg, role); }
    else b.append(code, cv, name, role);
    b.addEventListener('click', () => pick(c.id));
    crewGrid.appendChild(b);
    cardDraws.push({ ctx: prep(cv, 140, 140), c });
  }
}
function drawPreview(){
  const c = currentAstro();
  if (!previewCtx) previewCtx = prep($('previewCanvas'), 240, 240);
  $('pickRole').textContent = c.role.toUpperCase();
  $('pickName').textContent = c.name;
  $('pickTag').textContent = c.tag || '';
  $('pickTag').hidden = !c.tag;
  $('pickFact').textContent = c.fact;
}
function drawCrewPortraits(now){
  const t = now / 1000;
  for (const d of cardDraws){ d.ctx.clearRect(0, 0, 140, 140); drawAvatar(d.ctx, d.c, 70, 52, 28, t); }
  if (previewCtx){ previewCtx.clearRect(0, 0, 240, 240); drawAvatar(previewCtx, currentAstro(), 120, 88, 46, t); }
  if (!reduceMotion) requestAnimationFrame(drawCrewPortraits);
}
function pick(id){
  if (!CREW_BY_ID[id]) return;
  pickId = id;
  saveJSON(PICK_KEY, id);
  for (const b of crewGrid.querySelectorAll('.crew-card')) b.setAttribute('aria-checked', String(b.dataset.id === id));
  drawPreview();
  if (session && sim && sim.state === 'ready') startSession(session.def.id);
}

/* ---------- Game grid + mode toggle ---------- */
const ICON_SVG = {"orbit": "<circle cx=\"16\" cy=\"16\" r=\"4.5\" fill=\"currentColor\"/><ellipse cx=\"16\" cy=\"16\" rx=\"13\" ry=\"5.5\" transform=\"rotate(-22 16 16)\"/>", "dock": "<path d=\"M5 10V5h5M22 5h5v5M27 22v5h-5M10 27H5v-5\"/><circle cx=\"16\" cy=\"16\" r=\"3\" fill=\"currentColor\"/>", "const": "<circle cx=\"7\" cy=\"8\" r=\"2.4\" fill=\"currentColor\"/><circle cx=\"16\" cy=\"23\" r=\"2.4\" fill=\"currentColor\"/><circle cx=\"25\" cy=\"9\" r=\"2.4\" fill=\"currentColor\"/><path d=\"M7 8l9 15 9-14\"/>", "meteor": "<circle cx=\"21\" cy=\"20\" r=\"6\"/><path d=\"M4 5l9 9M9 3l8 8\"/>", "fuel": "<path d=\"M5 23a12 12 0 1 1 22 0\"/><path d=\"M16 22l6-8\"/><circle cx=\"16\" cy=\"22\" r=\"2\" fill=\"currentColor\"/>", "breaker": "<rect x=\"4\" y=\"5\" width=\"7\" height=\"4\"/><rect x=\"13\" y=\"5\" width=\"7\" height=\"4\"/><rect x=\"22\" y=\"5\" width=\"6\" height=\"4\"/><rect x=\"4\" y=\"11\" width=\"10\" height=\"4\"/><rect x=\"16\" y=\"11\" width=\"12\" height=\"4\"/><circle cx=\"16\" cy=\"25\" r=\"2.5\" fill=\"currentColor\"/>", "math": "<path d=\"M7 9h9M11.5 4.5v9\"/><path d=\"M19 23l7-7M26 23l-7-7\"/>", "match": "<circle cx=\"11\" cy=\"16\" r=\"6.5\"/><circle cx=\"21\" cy=\"16\" r=\"6.5\"/>", "snake": "<path d=\"M4 24c6 0 4-10 12-10s6-8 12-6\"/><circle cx=\"28\" cy=\"8\" r=\"2\" fill=\"currentColor\"/>", "lander": "<path d=\"M16 4l-5 10h10z\"/><path d=\"M11 19l-3 6M21 19l3 6\"/><path d=\"M5 28h22\"/>", "whack": "<path d=\"M16 4l3.4 7.4 8 .9-6 5.4 1.7 7.9L16 21.6l-7.1 4 1.7-7.9-6-5.4 8-.9z\"/>", "signal": "<circle cx=\"9\" cy=\"16\" r=\"4.5\" fill=\"currentColor\"/><circle cx=\"23\" cy=\"16\" r=\"4.5\"/>", "hopper": "<path d=\"M4 27C4 12 28 12 28 27\"/><circle cx=\"16\" cy=\"8\" r=\"2.5\" fill=\"currentColor\"/>", "cargo": "<rect x=\"4\" y=\"20\" width=\"9\" height=\"8\"/><rect x=\"19\" y=\"20\" width=\"9\" height=\"8\"/><rect x=\"11.5\" y=\"10\" width=\"9\" height=\"8\"/>", "hunt": "<text x=\"16\" y=\"24\" text-anchor=\"middle\" font-size=\"22\" font-weight=\"800\" fill=\"currentColor\" stroke=\"none\" font-family=\"monospace\">#</text>", "ion": "<path d=\"M16 4v10\"/><path d=\"M6 27l10-12 10 12\"/><circle cx=\"7\" cy=\"7\" r=\"2\" fill=\"currentColor\"/><circle cx=\"25\" cy=\"7\" r=\"2\" fill=\"currentColor\"/>", "scramble": "<text x=\"16\" y=\"21\" text-anchor=\"middle\" font-size=\"12\" font-weight=\"800\" fill=\"currentColor\" stroke=\"none\" font-family=\"monospace\">ABC</text><path d=\"M5 27h22\"/>", "pong": "<path d=\"M4 6v20M28 6v20\"/><circle cx=\"16\" cy=\"16\" r=\"3\" fill=\"currentColor\"/>"};
const gameGrid = $('gameGrid');
function renderGames(){
  gameGrid.innerHTML = '';
  for (const d of DEFS){
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'tab';
    b.dataset.game = d.id;
    b.setAttribute('aria-pressed', 'false');
    const icon = document.createElement('span'); icon.className = 'g-icon'; icon.setAttribute('aria-hidden','true');
    icon.innerHTML = '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + ICON_SVG[d.id] + '</svg>';
    const small = document.createElement('small'); small.textContent = d.cat.toUpperCase();
    const strong = document.createElement('strong'); strong.textContent = d.title;
    const p = document.createElement('span'); p.textContent = d.desc;
    b.append(icon, small, strong, p);
    b.addEventListener('click', () => { startSession(d.id); b.blur(); });
    gameGrid.appendChild(b);
  }
  $('gameCount').textContent = `${DEFS.length} GAMES`;
}
function setTabs(id){
  for (const b of gameGrid.querySelectorAll('.tab')) b.setAttribute('aria-pressed', String(b.dataset.game === id));
}
function setMode(m){
  mode = m;
  saveJSON(MODE_KEY, m);
  $('modeSolo').setAttribute('aria-pressed', String(m === 'solo'));
  $('modeDuel').setAttribute('aria-pressed', String(m === 'duel'));
  $('modeOnline').setAttribute('aria-pressed', String(m === 'online'));
  $('onlinePanel').hidden = m !== 'online';
  $('modeHint').textContent = m === 'solo'
    ? 'Solo: fly for your personal best.'
    : m === 'duel'
      ? 'Duel (same device): both pilots get the same route, Player 1 goes first, then Player 2. Higher score wins.'
      : 'Online: create a room on one device and join it on the other. Both fly the same route; scores are revealed after you have both flown. Higher score wins.';
  if (m === 'online' && onlineRoom && onlineRoom.gameId) setTabs(onlineRoom.gameId);
  if (session && sim && sim.state === 'ready') startSession(session.def.id);
}

/* ---------- Sound effects (Web Audio, on by default, toggle in the panel) ---------- */
const SOUND_KEY = 'ascent-crew-sound-v1';
let soundOn = loadJSON(SOUND_KEY, false) === true; // off by default, like the homepage; the player turns it on
let audioCtx = null;
function getAudio(){
  if (!audioCtx){
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    audioCtx = new AC();
  }
  if (audioCtx.state === 'suspended') audioCtx.resume();
  return audioCtx;
}
function tone(freq, dur, type, vol, slide, delay){
  if (!soundOn) return;
  const c = getAudio();
  if (!c) return;
  const t0 = c.currentTime + (delay || 0);
  const o = c.createOscillator(), g = c.createGain();
  o.type = type || 'sine';
  o.frequency.setValueAtTime(freq, t0);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq * slide), t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol || 0.1, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g); g.connect(c.destination);
  o.start(t0); o.stop(t0 + dur + 0.03);
}
const SFX = {
  launch(){ tone(330, 0.12, 'triangle', 0.1, 2.2); tone(660, 0.14, 'triangle', 0.08, 1.6, 0.08); },
  score(){ tone(880, 0.08, 'sine', 0.09); },
  click(){ tone(600, 0.04, 'square', 0.04); },
  over(){ tone(520, 0.2, 'triangle', 0.1, 0.6); tone(330, 0.3, 'triangle', 0.1, 0.6, 0.18); },
  win(){ [523, 659, 784].forEach((f, i) => tone(f, 0.16, 'triangle', 0.1, 1, i * 0.1)); }
};
function updateSoundButton(){
  const b = $('soundBtn');
  if (!b) return;
  b.textContent = soundOn ? 'SOUND ON' : 'SOUND OFF';
  b.setAttribute('aria-pressed', String(soundOn));
}
function toggleSound(){
  soundOn = !soundOn;
  saveJSON(SOUND_KEY, soundOn);
  updateSoundButton();
  if (soundOn) SFX.click();
}

/* ---------- Result-screen advertising ----------
   Same policy as the flight site: the AdSense script is requested only when a
   game has finished and the result is visible. Nothing loads during play. */
const AD_CLIENT = 'ca-pub-9868427903124193', AD_SLOT = '5692231139';
let adScriptPromise = null;
function loadAdSense(){
  if (window.adsbygoogle && typeof window.adsbygoogle.push === 'function') return Promise.resolve();
  if (adScriptPromise) return adScriptPromise;
  adScriptPromise = new Promise((resolve, reject) => {
    const existing = document.getElementById('ascent-adsense-sdk');
    if (existing){ existing.addEventListener('load', resolve, { once: true }); existing.addEventListener('error', reject, { once: true }); return; }
    const script = document.createElement('script');
    script.id = 'ascent-adsense-sdk'; script.async = true; script.crossOrigin = 'anonymous';
    script.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + encodeURIComponent(AD_CLIENT);
    script.onload = resolve; script.onerror = reject;
    document.head.appendChild(script);
  });
  return adScriptPromise;
}
function clearAd(){
  const c = $('crewAd');
  if (!c) return;
  c.replaceChildren();
  c.classList.add('is-hidden');
  c.classList.remove('is-pending', 'is-filled');
}
function showResultAd(){
  const c = $('crewAd');
  if (!c) return;
  clearAd();
  const label = document.createElement('span');
  label.className = 'crew-ad-label'; label.textContent = 'ADVERTISEMENT';
  const ins = document.createElement('ins');
  ins.className = 'adsbygoogle'; ins.style.display = 'block';
  ins.dataset.adClient = AD_CLIENT; ins.dataset.adSlot = AD_SLOT;
  ins.dataset.adFormat = 'auto'; ins.dataset.fullWidthResponsive = 'true';
  ins.setAttribute('aria-label', 'Advertisement');
  c.append(label, ins);
  // Stay collapsed until AdSense reports a filled unit; never show an empty frame.
  c.classList.remove('is-hidden');
  c.classList.add('is-pending');
  if (typeof MutationObserver === 'function'){
    const obs = new MutationObserver(() => {
      if (ins.dataset.adStatus === 'filled'){ obs.disconnect(); c.classList.remove('is-pending'); c.classList.add('is-filled'); }
      else if (ins.dataset.adStatus === 'unfilled'){ obs.disconnect(); clearAd(); }
    });
    obs.observe(ins, { attributes: true, attributeFilter: ['data-ad-status'] });
    setTimeout(() => { obs.disconnect(); if (c.classList.contains('is-pending')) clearAd(); }, 10000);
  }
  loadAdSense().then(() => {
    if (!c.contains(ins)) return;
    try { (window.adsbygoogle = window.adsbygoogle || []).push({}); }
    catch (e){ clearAd(); }
  }).catch(() => clearAd());
}

/* ---------- Canvas, overlay, HUD ---------- */
const canvas = $('game');
const ctx = prep(canvas, W, H);
let session = null, sim = null, raf = 0, lastT = 0, clock = 0, lastScore = 0;

function showOverlay(kicker, title, text, btn){
  $('ovKicker').textContent = kicker;
  $('ovTitle').textContent = title;
  $('ovText').textContent = text;
  $('ovBtn').textContent = btn;
  $('lbForm').hidden = true;
  $('overlay').classList.remove('is-hidden');
}
function hideOverlay(){ $('overlay').classList.add('is-hidden'); }

/* Global leaderboard: offered only after a finished solo run with a score above zero. */
let crewPending = null;
function offerCrewSave(gameId, sc){
  if (!window.AscentLeaderboard || !(sc > 0) || !DEF_BY_ID[gameId]){ crewPending = null; $('lbForm').hidden = true; return; }
  crewPending = { gameId, score: Math.round(sc), label: DEF_BY_ID[gameId].title };
  $('lbName').value = AscentLeaderboard.savedName();
  $('lbStatus').textContent = '';
  $('lbSubmit').disabled = false;
  $('lbForm').hidden = false;
}
$('lbForm').addEventListener('submit', async e => {
  e.preventDefault();
  const status = $('lbStatus');
  if (!window.AscentLeaderboard){ status.textContent = 'Leaderboards are not available right now.'; return; }
  const name = $('lbName').value.trim();
  if (!AscentLeaderboard.validName(name)){ status.textContent = 'Use 2 to 18 letters, numbers, spaces, dots, dashes, or underscores.'; return; }
  if (AscentLeaderboard.blockedName(name)){ status.textContent = 'That pilot name is not allowed. Choose another name.'; return; }
  if (!crewPending) return;
  const pending = crewPending;
  $('lbSubmit').disabled = true;
  status.textContent = 'Saving…';
  try {
    const result = await AscentLeaderboard.submit('crew:' + pending.gameId, name, pending.score);
    crewPending = null;
    status.textContent = `Saved. You are #${result.rank} on the ${pending.label} board.`;
  } catch (err){
    status.textContent = err.message;
    $('lbSubmit').disabled = false;
  }
});

function fillLbGames(){
  const select = $('lbGame');
  if (select.options.length) return;
  DEFS.forEach(def => {
    const option = document.createElement('option');
    option.value = def.id;
    option.textContent = def.title;
    select.appendChild(option);
  });
}
async function loadCrewLeaderboard(){
  const list = $('lbList');
  list.innerHTML = '<li class="lb-empty">Loading…</li>';
  if (!window.AscentLeaderboard){ list.innerHTML = '<li class="lb-empty">Not available right now.</li>'; return; }
  try {
    const rows = await AscentLeaderboard.top('crew:' + $('lbGame').value, 10);
    list.innerHTML = rows.length
      ? rows.map((row, i) => `<li><span>${i + 1}</span><b>${escapeText(row.name)}</b><strong>${Number(row.score)}</strong></li>`).join('')
      : '<li class="lb-empty">No scores yet. Be the first.</li>';
  } catch (err){
    list.innerHTML = '<li class="lb-empty">Leaderboard unavailable right now.</li>';
  }
}
function escapeText(value){
  return String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
function updateHud(){
  if (!sim){
    $('hudScore').textContent = '000'; $('hudBest').textContent = '000';
    $('hudLeftLabel').textContent = 'STATUS'; $('hudLeft').textContent = '—';
    $('hudRightLabel').textContent = 'MODE'; $('hudRight').textContent = mode === 'duel' ? 'DUEL' : 'SOLO';
    return;
  }
  const h = sim.hud();
  $('hudScore').textContent = String(sim.score).padStart(3, '0');
  $('hudBest').textContent = session && session.mode === 'solo' ? String(best[session.def.id] || 0).padStart(3, '0') : (session && session.scores[0] != null ? String(session.scores[0]).padStart(3, '0') : '—');
  $('hudBestLabel').textContent = session && session.mode === 'duel' ? 'P1 SCORE' : 'BEST';
  $('hudLeftLabel').textContent = h.l[0]; $('hudLeft').textContent = h.l[1];
  $('hudRightLabel').textContent = h.r[0]; $('hudRight').textContent = h.r[1];
}

function startSession(gameId){
  if (mode === 'online'){
    const st = onlineRoom && onlineRoom.state;
    if (!st || !st.ready){ setOnlineStatus(onlineRoom ? 'Waiting for your opponent to join before you can fly.' : 'Create or join a room first.'); return; }
    if (st.you.score != null){ setOnlineStatus('Your run is already sent. Waiting for your opponent.'); return; }
    gameId = st.gameId;
  }
  cancelAnimationFrame(raf);
  clearAd();
  SFX.click();
  const seed = mode === 'online' ? onlineRoom.state.seed : Math.floor(Math.random() * 2147483647);
  session = { def: DEF_BY_ID[gameId], mode, seed, idx: 0, scores: [] };
  setTabs(gameId);
  beginTurn();
  lastT = performance.now();
  raf = requestAnimationFrame(frame);
}
function syncTouchControls(){
  const hasSim = !!(sim && typeof sim.key === 'function');
  const typed = hasSim && 'typed' in sim;
  touchPad.hidden = !(touchCapable && hasSim);
  touchPad.querySelector('.touch-dpad').hidden = typed;
  touchPad.querySelector('button[data-key=" "]').hidden = typed;
  $('touchType').hidden = !typed;
}
function beginTurn(){
  clearAd();
  const idx = session.idx;
  lastScore = 0;
  const astro = session.mode === 'duel' ? playerPilot(idx) : currentAstro();
  sim = session.def.make ? session.def.make(mulberry32(session.seed), astro) : null;
  syncTouchControls();
  $('controls').textContent = sim.controls;
  let kicker, text = sim.intro;
  if (session.mode === 'duel'){
    kicker = `DUEL · PLAYER ${idx + 1} · ${astro.name.toUpperCase()}`;
    if (idx === 1) text = `Player 1 scored ${session.scores[0]}. Same route for Player 2. ${sim.intro}`;
  } else {
    kicker = 'READY · ' + session.def.title.toUpperCase();
  }
  showOverlay(kicker, sim.title, text, 'LAUNCH');
  updateHud();
}
function turnDone(){
  session.scores[session.idx] = sim.score;
  if (session.mode === 'duel' && session.idx === 0){
    session.idx = 1;
    beginTurn();
    return;
  }
  finishSession();
}
function finishSession(){
  const s = session;
  sim.state = 'over';
  if (s.mode === 'online'){
    const sc = s.scores[0];
    $('controls').textContent = 'Your score is being sent.';
    updateHud();
    SFX.over();
    showOverlay('MISSION OVER', `Score ${sc}`, 'Sending your score…', 'OK');
    showResultAd();
    sendOnlineScore(sc);
    return;
  }
  if (s.mode === 'solo'){
    const sc = s.scores[0];
    const newBest = sc > (best[s.def.id] || 0);
    if (newBest){ best[s.def.id] = sc; saveJSON(BEST_KEY, best); }
    showOverlay('MISSION OVER', `Score ${sc}`, `${newBest && sc > 0 ? 'New personal best!' : `Personal best: ${best[s.def.id] || 0}.`} Fly again to beat it.`, 'FLY AGAIN');
    offerCrewSave(s.def.id, sc);
  } else {
    const [a, b] = s.scores;
    const p1 = playerPilot(0).name, p2 = playerPilot(1).name;
    const winner = a > b ? 'PLAYER 1 WINS' : b > a ? 'PLAYER 2 WINS' : 'DRAW';
    showOverlay('DUEL OVER', winner, `Player 1 (${p1}): ${a} · Player 2 (${p2}): ${b}`, 'REMATCH');
  }
  $('controls').textContent = 'Press the button to play again.';
  updateHud();
  if (s.mode === 'duel') SFX.win(); else SFX.over();
  showResultAd();
}
function frame(now){
  const dt = Math.min(0.05, (now - lastT) / 1000);
  lastT = now;
  clock += dt;
  if (sim){
    if (sim.state === 'play' && sim.update(dt) === 'done'){
      sim.state = 'ended';
      turnDone();
    }
    if (sim && sim.score > lastScore){ SFX.score(); }
    if (sim) lastScore = sim.score;
    if (sim) sim.draw(ctx, clock);
    updateHud();
  }
  raf = requestAnimationFrame(frame);
}
function toCanvas(e){
  const r = canvas.getBoundingClientRect();
  return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height };
}
function handle(res){
  if (res === 'done' && sim && sim.state === 'play'){ sim.state = 'ended'; turnDone(); }
}
canvas.addEventListener('pointerdown', e => {
  if (!sim || sim.state !== 'play') return;
  e.preventDefault();
  const p = toCanvas(e);
  handle(sim.pointer(p.x, p.y, 'down'));
});
canvas.addEventListener('pointermove', e => {
  if (!sim || sim.state !== 'play') return;
  const p = toCanvas(e);
  sim.pointer(p.x, p.y, 'move');
});
canvas.addEventListener('pointerup', e => {
  if (!sim || sim.state !== 'play') return;
  const p = toCanvas(e);
  sim.pointer(p.x, p.y, 'up');
});
window.addEventListener('keydown', e => {
  if (!sim || sim.state !== 'play' || e.target === typeInput) return;
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' ', 'Spacebar'].includes(e.key)) e.preventDefault();
  handle(sim.key(e.key, true));
});
window.addEventListener('keyup', e => {
  if (!sim) return;
  sim.key(e.key, false);
});
window.addEventListener('blur', () => { if (sim){ sim.key('ArrowLeft', false); sim.key('ArrowRight', false); sim.key(' ', false); } });

/* ---------- Online duel: two devices via the Supabase RPCs ----------
   Each player keeps a random secret; the server stores only its hash. Both fly the same seeded route.
   An opponent's score stays hidden until you have sent your own. */
const ONLINE_KEY = 'ascent-crew-online-v1', ONLINE_NAME_KEY = 'ascent-crew-name-v1';
// Remove any legacy persistent room secret before restoring this tab's session.
try { localStorage.removeItem(ONLINE_KEY); } catch(e){}
let onlineRoom = loadSessionJSON(ONLINE_KEY, null);
let onlinePollTimer = 0;
const ROOM_CODE_RE = /^[A-Z2-9]{6}$/;

async function onlineRpc(fn, args){
  const c = window.ASCENT_MULTIPLAYER;
  if (!c || !c.url || !c.anonKey) throw new Error('Online play is not configured yet.');
  const res = await fetch(`${c.url}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: { apikey: c.anonKey, Authorization: `Bearer ${c.anonKey}`, 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(args)
  });
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch (e){ data = text; }
  if (!res.ok) throw new Error((data && (data.message || data.hint)) || 'The online service did not respond. Try again.');
  return data;
}
function randomSecret(){
  const b = new Uint8Array(32);
  crypto.getRandomValues(b);
  return Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
}
function setOnlineStatus(text){ $('onlineStatus').textContent = text; }
function saveOnline(){
  if (onlineRoom) saveSessionJSON(ONLINE_KEY, onlineRoom);
  else { try { sessionStorage.removeItem(ONLINE_KEY); } catch (e){} }
}
function renderOnlineCode(){
  const el = $('onlineCodeShow');
  el.hidden = !onlineRoom;
  el.textContent = onlineRoom ? 'ROOM ' + onlineRoom.code : '';
  $('onlineLeave').hidden = !onlineRoom;
}
function isFinished(s){ return !!(s && s.ready && s.you.score != null && s.opponent.submitted); }
function describeState(s){
  const g = DEF_BY_ID[s.gameId] ? DEF_BY_ID[s.gameId].title : s.gameId;
  if (!s.ready) return `Room ${s.code} is open. Give the code to your opponent. Game: ${g}.`;
  if (s.you.score == null) return `${s.opponent.name} joined. Press LAUNCH on ${g} to fly your run.`;
  if (!s.opponent.submitted) return `Your score ${s.you.score} is in. Waiting for ${s.opponent.name} to finish.`;
  return `Final: you ${s.you.score} · ${s.opponent.name} ${s.opponent.score}.`;
}
function applyOnlineState(s){
  if (!onlineRoom) return;
  onlineRoom.state = s;
  onlineRoom.gameId = s.gameId;
  saveOnline();
  setOnlineStatus(describeState(s));
  if (mode === 'online') setTabs(s.gameId);
  if (isFinished(s) && !onlineRoom.shown){
    onlineRoom.shown = true;
    saveOnline();
    const a = s.you.score, b = s.opponent.score;
    const winner = a > b ? 'YOU WIN' : b > a ? `${s.opponent.name.toUpperCase()} WINS` : 'DRAW';
    if (a > b) SFX.win(); else SFX.over();
    showOverlay('ONLINE DUEL OVER', winner, `You (${s.you.name}): ${a} · ${s.opponent.name}: ${b}`, 'REMATCH');
  }
}
function stopOnlinePolling(){ clearTimeout(onlinePollTimer); onlinePollTimer = 0; }
function pollOnline(){
  stopOnlinePolling();
  if (!onlineRoom) return;
  const room = onlineRoom;
  onlineRpc('ascent_crew_state', { p_room_code: room.code, p_player_secret: room.secret })
    .then(s => {
      if (onlineRoom !== room) return;
      applyOnlineState(s);
      if (!isFinished(s)) onlinePollTimer = setTimeout(pollOnline, 2500);
    })
    .catch(err => {
      if (onlineRoom !== room) return;
      if (/not found|expired/i.test(err.message)){ leaveOnlineRoom('That room is no longer available.'); return; }
      setOnlineStatus(err.message);
      onlinePollTimer = setTimeout(pollOnline, 6000);
    });
}
function sendOnlineScore(score){
  if (!onlineRoom) return;
  const room = onlineRoom;
  room.pending = score;
  saveOnline();
  setOnlineStatus('Sending your score…');
  onlineRpc('ascent_crew_submit_score', { p_room_code: room.code, p_player_secret: room.secret, p_score: score })
    .then(s => {
      if (onlineRoom !== room) return;
      room.pending = null;
      saveOnline();
      applyOnlineState(s);
      if (!isFinished(s)) pollOnline();
    })
    .catch(err => {
      if (onlineRoom !== room) return;
      if (/already submitted/i.test(err.message)){
        room.pending = null; saveOnline(); pollOnline(); return;
      }
      setOnlineStatus(`${err.message} Press RETRY to send your score again.`);
      showOverlay('SCORE NOT SENT', `Score ${score}`, `${err.message} Press RETRY.`, 'RETRY');
    });
}
async function createOnlineRoom(){
  const name = $('onlineName').value.trim();
  if (name.length < 2 || name.length > 18){ setOnlineStatus('Enter a name of 2 to 18 characters first.'); return; }
  const gameId = $('onlineGame').value;
  const seed = Math.floor(Math.random() * 2147483646);
  const secret = randomSecret();
  setOnlineStatus('Creating room…');
  try {
    const s = await onlineRpc('ascent_crew_create_duel', { p_game_id: gameId, p_seed: seed, p_name: name, p_pilot: currentAstro().id, p_secret: secret });
    onlineRoom = { code: s.code, secret, shown: false, pending: null };
    saveJSON(ONLINE_NAME_KEY, name);
    renderOnlineCode();
    applyOnlineState(s);
    pollOnline();
  } catch (err){ setOnlineStatus(err.message); }
}
async function joinOnlineRoom(){
  const name = $('onlineName').value.trim();
  if (name.length < 2 || name.length > 18){ setOnlineStatus('Enter a name of 2 to 18 characters first.'); return; }
  const code = $('onlineCodeInput').value.trim().toUpperCase();
  if (!ROOM_CODE_RE.test(code)){ setOnlineStatus('Enter the six-character room code.'); return; }
  const secret = randomSecret();
  setOnlineStatus('Joining room…');
  try {
    const s = await onlineRpc('ascent_crew_join_duel', { p_room_code: code, p_name: name, p_pilot: currentAstro().id, p_secret: secret });
    onlineRoom = { code: s.code, secret, shown: false, pending: null };
    saveJSON(ONLINE_NAME_KEY, name);
    renderOnlineCode();
    applyOnlineState(s);
    pollOnline();
  } catch (err){ setOnlineStatus(err.message); }
}
async function onlineRematch(attempt = 0){
  const room = onlineRoom;
  if (!room) return;
  stopOnlinePolling();
  if (attempt === 0) setOnlineStatus('Asking for a rematch…');
  try {
    const s = await onlineRpc('ascent_crew_rematch', { p_room_code: room.code, p_player_secret: room.secret });
    if (onlineRoom !== room) return;
    if (s.started){
      room.shown = false;
      saveOnline();
      hideOverlay();
      applyOnlineState(s);
      setOnlineStatus(`Rematch started. Press LAUNCH on ${DEF_BY_ID[s.gameId].title} to fly.`);
      return;
    }
    if (attempt >= 120){ setOnlineStatus('Your opponent did not accept the rematch in time. Press REMATCH again to ask once more.'); return; }
    setOnlineStatus('Rematch requested. Waiting for your opponent to press REMATCH.');
    onlinePollTimer = setTimeout(() => onlineRematch(attempt + 1), 2500);
  } catch (err){
    if (onlineRoom !== room) return;
    // The other player already started the rematch, so the round was reset: fetch the new state instead.
    if (/available after both players/i.test(err.message)){ pollOnline(); return; }
    setOnlineStatus(err.message);
  }
}
function leaveOnlineRoom(message){
  stopOnlinePolling();
  onlineRoom = null;
  saveOnline();
  renderOnlineCode();
  setOnlineStatus(message || 'Left the room. Create or join a room to play online.');
}
$('onlineName').value = loadJSON(ONLINE_NAME_KEY, '') || '';
for (const d of DEFS){
  const o = document.createElement('option');
  o.value = d.id; o.textContent = d.title;
  $('onlineGame').appendChild(o);
}
renderOnlineCode();
if (onlineRoom){ setOnlineStatus('Reconnecting to your room…'); pollOnline(); }

$('ovBtn').addEventListener('click', () => {
  if (mode === 'online' && onlineRoom && onlineRoom.pending != null){ sendOnlineScore(onlineRoom.pending); $('ovBtn').blur(); return; }
  if (mode === 'online' && onlineRoom && isFinished(onlineRoom.state)){ onlineRematch(); $('ovBtn').blur(); return; }
  if (!session) startSession(DEFS[0].id);
  else if (sim && sim.state === 'ready'){ sim.begin(); hideOverlay(); $('controls').textContent = sim.controls; SFX.launch(); }
  else if (sim && sim.state === 'over') startSession(session.def.id);
  $('ovBtn').blur();
});
$('soundBtn').addEventListener('click', toggleSound);
const touchPad = $('touchPad'), typeInput = $('typeInput');
const touchCapable = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
for (const b of touchPad.querySelectorAll('button[data-key]')){
  const k = b.dataset.key;
  const press = e => { e.preventDefault(); if (sim && sim.state === 'play') handle(sim.key(k, true)); };
  const release = e => { e.preventDefault(); if (sim) sim.key(k, false); };
  b.addEventListener('pointerdown', press);
  b.addEventListener('pointerup', release);
  b.addEventListener('pointercancel', release);
  b.addEventListener('pointerleave', release);
}
$('typeBtn').addEventListener('click', () => { if (sim && sim.state === 'play') typeInput.focus(); });
$('typeBtn').addEventListener('pointerdown', e => e.preventDefault());
// The hidden field opens the phone keyboard for the number and word games. Its value is kept at 'x'
// so that Backspace always produces an input event on every mobile keyboard.
typeInput.addEventListener('input', e => {
  if (sim && sim.state === 'play'){
    if (e.inputType && e.inputType.startsWith('delete')) handle(sim.key('Backspace', true));
    else if (e.data) for (const ch of e.data) handle(sim.key(ch, true));
  }
  typeInput.value = 'x';
});
typeInput.addEventListener('keydown', e => {
  if (e.key === 'Enter' && sim && sim.state === 'play'){ e.preventDefault(); handle(sim.key('Enter', true)); }
});
$('lbOpen').addEventListener('click', () => {
  const panel = $('lbPanel');
  const open = panel.hidden;
  panel.hidden = !open;
  $('lbOpen').setAttribute('aria-expanded', String(open));
  if (open){ fillLbGames(); loadCrewLeaderboard(); }
});
$('lbGame').addEventListener('change', loadCrewLeaderboard);
$('lbClose').addEventListener('click', () => {
  $('lbPanel').hidden = true;
  $('lbOpen').setAttribute('aria-expanded', 'false');
  $('lbOpen').focus();
});
$('modeSolo').addEventListener('click', () => setMode('solo'));
$('modeDuel').addEventListener('click', () => setMode('duel'));
$('modeOnline').addEventListener('click', () => setMode('online'));
$('onlineCreate').addEventListener('click', createOnlineRoom);
$('onlineJoin').addEventListener('click', joinOnlineRoom);
$('onlineLeave').addEventListener('click', leaveOnlineRoom);
$('onlineCodeInput').addEventListener('input', e => { e.target.value = e.target.value.toUpperCase(); });

/* ---------- Animated page backdrop ---------- */
const bg = $('bg');
const bgCtx = bg.getContext('2d');
const pageStars = Array.from({length: 180}, (_, i) => ({ x: Math.random(), y: Math.random(), z: 0.2 + Math.random() * 0.8, p: i }));
function resizeBg(){
  bg.width = Math.round(innerWidth * DPR);
  bg.height = Math.round(innerHeight * DPR);
  bgCtx.setTransform(DPR, 0, 0, DPR, 0, 0);
}
function drawBg(now){
  const w = innerWidth, h = innerHeight;
  bgCtx.clearRect(0, 0, w, h);
  const t = now / 1000;
  for (const s of pageStars){
    const y = (s.y + t * 0.012 * s.z) % 1;
    bgCtx.globalAlpha = 0.25 + 0.5 * s.z * (0.6 + 0.4 * Math.sin(t * 1.3 + s.p));
    bgCtx.fillStyle = '#dff6ff';
    bgCtx.beginPath();
    bgCtx.arc(s.x * w, y * h, 0.4 + s.z * 1.3, 0, Math.PI * 2);
    bgCtx.fill();
  }
  bgCtx.globalAlpha = 1;
  requestAnimationFrame(drawBg);
}
resizeBg();
addEventListener('resize', resizeBg);
requestAnimationFrame(drawBg);

/* ---------- Boot ---------- */
renderCrew();
renderGames();
updateSoundButton();
drawPreview();
requestAnimationFrame(drawCrewPortraits);
drawPreview();
setMode(mode);
updateHud();
showOverlay('CREW LAB', 'Choose a minigame', 'Pick a game below. Solo for your personal best, or Duel to race a friend on this device.', 'LAUNCH');

window.ascentCrewLab = {
  games: DEFS.map(d => d.id),
  snapshot(){
    if (!sim) return null;
    return { game: session.def.id, mode: session.mode, state: sim.state, score: sim.score, astro: sim.astro.id, scores: session.scores.slice(), seq: sim.seq ? sim.seq.slice() : null, level: sim.level ?? null, typed: sim.typed ?? null, thrust: sim.thrust ?? null, t: sim.t ?? null, penalty: sim.penalty ?? null };
  },
  pick, setMode, sound: () => soundOn
};
})();
