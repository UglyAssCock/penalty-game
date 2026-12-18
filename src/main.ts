// The game: scenes, drawing, input, sound and the loop. The rules are in game/rules.ts.
import { CONFIG, tune } from './config';
import { params, clock, manual, install } from './hook';
import { clamp, lerp, shootoutStatus, shotFromSwipe, judgeShot, flightTime } from './game/rules';
import type { Loose, Swipe } from './game/types';

// Spot Kick: a portrait penalty shootout. Swipe to shoot, swipe to dive.

// ---- Built to be checked ----------------------------------------------------------------
const STEP = 1 / 60;            // simulation step in seconds; motion is per second, never per frame
const W = 540, H = 960;         // logical size: a portrait phone screen
const PIXEL = false;
const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';
const TITLE = 'Spot Kick';
const CONTROLS = ['Swipe the ball to shoot: aim, power, curve', 'Swipe in goal to dive', 'Keys: arrows aim, hold Space to shoot', 'P pause · M mute'];
const CHEAP = params.get('render') === 'cheap';
let seed: number;
function rng() { // mulberry32; every gameplay random call reads this, never Math.random
  seed = (seed + 0x6D2B79F5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), seed | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const events: Loose[] = [];

// ---- Palette (art bible section 4) ------------------------------------------------------
const C = {
  navy: '#0E1A33', slate: '#1F2C4A', pitchA: '#2F7A4C', pitchB: '#286A42', chalk: '#F4F1E8',
  gold: '#FFC94A', net: '#AEB8C4', cyan: '#4FD8E8', steel: '#6E7A8C', skin: ['#F1C7A5', '#C98E63', '#8D5A3B'],
};

// ---- Teams: eight original clubs ----------------------------------------------------------
const TEAMS = [
  { name: 'Redcliff Rovers', short: 'RCR', kit: '#C8102E', alt: '#1B1B1B', pattern: 'stripes', gk: '#23262E', crest: 'peak' },
  { name: 'Harbor Gulls', short: 'HBG', kit: '#2747B5', alt: '#F4F1E8', pattern: 'hoops', gk: '#3A1F1A', crest: 'wave' },
  { name: 'Violet Dunes', short: 'VDU', kit: '#6C3483', alt: '#F4F1E8', pattern: 'sash', gk: '#1D2B22', crest: 'star' },
  { name: 'Cinder City', short: 'CIN', kit: '#E4572E', alt: '#1B1B1B', pattern: 'halves', gk: '#1F2A3A', crest: 'flame' },
  { name: 'Ironbridge AFC', short: 'IRB', kit: '#1B1B1B', alt: '#F4F1E8', pattern: 'stripes', gk: '#4A1E2E', crest: 'bridge' },
  { name: 'Moorgate Town', short: 'MGT', kit: '#7B1E3A', alt: '#9FB4C7', pattern: 'chevron', gk: '#22302A', crest: 'tower' },
  { name: 'Emerald Vale', short: 'EMV', kit: '#2E7D32', alt: '#B5E655', pattern: 'plain', gk: '#2B1D3A', crest: 'leaf' },
  { name: 'Rosewick United', short: 'RWU', kit: '#C2185B', alt: '#1B1B1B', pattern: 'hoops', gk: '#1E2433', crest: 'rose' },
];
const DIFFS = ['Easy', 'Normal', 'Hard'];
const menu = { team: 0, diff: 1 };
function dv(base: string) { return tune[base + DIFFS[state.diff]]; } // a difficulty value: dv('read') is tune.readNormal

// ---- Screen ---------------------------------------------------------------------------
const canvas = document.getElementById('game') as HTMLCanvasElement;
const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
function fit() {
  const k = Math.min(innerWidth / W, innerHeight / H);
  const s = PIXEL ? Math.max(1, Math.floor(k)) : k;
  const r = PIXEL ? 1 : s * (devicePixelRatio || 1);
  canvas.width = Math.round(W * r); canvas.height = Math.round(H * r);
  canvas.style.width = Math.round(W * s) + 'px'; canvas.style.height = Math.round(H * s) + 'px';
  canvas.style.marginTop = Math.max(0, Math.floor((innerHeight - H * s) / 2)) + 'px';
  ctx.setTransform(r, 0, 0, r, 0, 0); ctx.imageSmoothingEnabled = !PIXEL;
  bg = null;
}
addEventListener('resize', fit);
function clear(c: string) { ctx.fillStyle = c; ctx.fillRect(0, 0, W, H); }
function text(s: string, x: number, y: number, size: number, c: string, align: CanvasTextAlign = 'center', weight: string = 'bold') {
  ctx.fillStyle = c; ctx.font = `${weight} ${size}px ${FONT}`; ctx.textAlign = align;
  ctx.textBaseline = 'middle'; ctx.fillText(s, x, y);
}
function shadowText(s: string, x: number, y: number, size: number, c: string, align: CanvasTextAlign = 'center') {
  text(s, x + 2, y + 3, size, 'rgba(0,0,0,0.55)', align); text(s, x, y, size, c, align);
}
function rr(x: number, y: number, w: number, h: number, r: number) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }

// ---- Input: keys, plus taps and swipes in logical pixels --------------------------------
const down = new Set(), hit = new Set();
const pressed = (code: string) => hit.has(code);
let taps: { x: number; y: number }[] = [], swipes: Swipe[] = [];
addEventListener('keydown', e => {
  startAudio();
  if (!e.repeat) { down.add(e.code); hit.add(e.code); }
  if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
});
addEventListener('keyup', e => down.delete(e.code));
addEventListener('blur', () => down.clear());
let touch: Loose = null; // the finger now on the glass
function logical(e: PointerEvent) {
  const r = canvas.getBoundingClientRect();
  return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height, t: performance.now() / 1000 };
}
function swipeOf(pts: Loose[]) {
  const a = pts[0], b = pts[pts.length - 1];
  const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy);
  let t0 = a.t; for (const q of pts) { if (Math.hypot(q.x - a.x, q.y - a.y) > 6) { t0 = q.t; break; } }
  const dur = Math.max(0.03, b.t - t0);
  let bow = 0; // signed bulge of the path off its chord, as a share of its length
  for (const q of pts) {
    const d = ((q.x - a.x) * dy - (q.y - a.y) * dx) / Math.max(1, len);
    if (Math.abs(d) > Math.abs(bow)) bow = d;
  }
  return { x0: a.x, y0: a.y, dx, dy, len, speed: len / dur, bow: -bow / Math.max(1, len) };
}
canvas.addEventListener('pointerdown', e => {
  startAudio(); e.preventDefault();
  canvas.setPointerCapture?.(e.pointerId);
  touch = { pts: [logical(e)], sent: false };
});
canvas.addEventListener('pointermove', e => {
  if (!touch) return;
  touch.pts.push(logical(e));
  const s = swipeOf(touch.pts);
  // In goal a dive fires the moment the finger has moved: the press is seen at once.
  if (!touch.sent && scene === 'play' && state.turn === 'save' && s.len > 34) { swipes.push(s); touch.sent = true; }
});
canvas.addEventListener('pointerup', e => {
  if (!touch) return;
  touch.pts.push(logical(e));
  const s = swipeOf(touch.pts);
  if (!touch.sent) { if (s.len < 14) taps.push({ x: s.x0 + s.dx, y: s.y0 + s.dy }); else swipes.push(s); }
  touch = null;
});
canvas.addEventListener('pointercancel', () => { touch = null; });
function tapIn(b: Loose) { return taps.some(t => t.x >= b.x && t.x <= b.x + b.w && t.y >= b.y && t.y <= b.y + b.h); }

// ---- Audio: started on first input, mute on M --------------------------------------------
let audio: Loose = null, muted = false;
function startAudio() {
  if (!audio) {
    const ac = window.GAME_AUDIO || new AudioContext();
    const out = ac.createGain(); out.gain.value = muted ? 0 : tune.volume;
    out.connect(ac.destination);
    const noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = noise.getChannelData(0);
    let x = 12345; for (let i = 0; i < d.length; i++) { x = (x * 1103515245 + 12345) & 0x7fffffff; d[i] = x / 0x3fffffff - 1; }
    audio = { ac, out, noise };
    // the crowd's murmur under everything
    const src = ac.createBufferSource(); src.buffer = noise; src.loop = true;
    const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 500;
    const g = ac.createGain(); g.gain.value = 0.05; src.connect(f).connect(g).connect(out); src.start();
  }
  if (audio.ac.state === 'suspended') audio.ac.resume();
}
function setMuted(m: boolean) { muted = m; if (audio) audio.out.gain.value = m ? 0 : tune.volume; }
addEventListener('tune', () => setMuted(muted));
function tone(freq: number, dur: number, type: OscillatorType = 'square', vol: number = 0.3, slide: number = 0) {
  if (!audio || muted) return;
  const t = audio.ac.currentTime, o = audio.ac.createOscillator(), g = audio.ac.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(audio.out); o.start(t); o.stop(t + dur);
}
function hiss(dur: number, freq: number, vol: number, type: BiquadFilterType = 'lowpass', attack: number = 0.01) {
  if (!audio || muted) return;
  const ac = audio.ac, t = ac.currentTime, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = audio.noise; f.type = type; f.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  s.connect(f).connect(g).connect(audio.out); s.start(t, Math.random() * 1.5); s.stop(t + dur);
}
const sfx = {
  kick() { tone(110, 0.18, 'sine', 0.6, 45); hiss(0.08, 1800, 0.3); },
  net() { hiss(0.45, 2600, 0.25, 'bandpass'); },
  roar() { hiss(2.0, 900, 0.55, 'lowpass', 0.25); },
  groan() { tone(240, 0.9, 'sawtooth', 0.06, 130); hiss(1.0, 400, 0.25, 'lowpass', 0.15); },
  save() { tone(150, 0.16, 'sine', 0.5, 70); hiss(0.1, 900, 0.35); },
  post() { tone(980, 0.5, 'triangle', 0.2); tone(1460, 0.4, 'triangle', 0.12); },
  whistle() { tone(2950, 0.22, 'sine', 0.12); setTimeout(() => tone(2950, 0.5, 'sine', 0.12), 260); },
  click() { tone(660, 0.05, 'triangle', 0.15); },
};

// ---- Scenes ----------------------------------------------------------------------------------
let scene: string, state: Loose;
function reset() {
  seed = Number(params.get('seed')) || CONFIG.seed;
  const team = menu.team;
  let opp = Math.floor(rng() * (TEAMS.length - 1)); if (opp >= team) opp++;
  state = {
    t: 0, score: 0, gained: '', team, opp, diff: menu.diff,
    home: [], away: [], turn: 'shoot', phase: 'aim', pt: 0, kicks: 0,
    ball: null, keeper: null, taker: null, aim: null,
    banner: null, flash: 0, shake: 0, hitstop: 0, winner: null, trail: [],
  };
  beginTurn();
}
function beginTurn() {
  const s = state;
  s.pt = 0; s.ball = null; s.banner = null; s.trail = []; s.kickTurn = s.turn;
  s.keeper = { x: 0, y: 40, tx: 0, ty: 40, speed: 0, delay: 0, late: false, dived: false, rot: 0, sway: 0 };
  if (s.turn === 'shoot') {
    s.phase = 'aim';
    s.aim = { u: 0, v: 0.45, charge: 0, charging: false, keys: false };
    s.taker = { team: s.team, x: 196, y: 890, lean: 0, kick: 0, run: 0 };
  } else {
    s.phase = 'runup';
    s.taker = { team: s.opp, x: 150, y: 952, lean: 0, kick: 0, run: 0 };
    planAiShot();
  }
}
function planAiShot() {
  const s = state;
  const side = rng() < 0.16 ? 0 : (rng() < 0.5 ? -1 : 1);
  const corner = dv('corner');
  let u = side === 0 ? (rng() - 0.5) * 0.3 : side * clamp(corner + (rng() - 0.5) * 0.3, 0.15, 0.92);
  let v = 0.08 + rng() * 0.8;
  if (rng() < dv('miss')) { if (rng() < 0.5) u = (side || 1) * (1.1 + rng() * 0.2); else v = 1.1 + rng() * 0.2; }
  const honest = rng() < dv('tell');
  const lean = side === 0 ? 0 : (honest ? side : -side) * dv('lean');
  s.plan = { side, u, v, lean, T: dv('shot') };
}
function kickBall(u: number, v: number, T: number, curve: number, p: number) {
  const s = state;
  s.ball = { u, v, T, t: 0, curve, p, res: null, after: 0, vx: 0, vy: 0, x: 270, y: 800, r: 24, spin: 0 };
  s.phase = s.turn === 'shoot' ? 'flight' : 'sflight'; s.pt = 0;
  s.taker.kick = 0.001; sfx.kick();
  events.push({ t: s.t, type: 'kick', turn: s.turn, u: +u.toFixed(2), v: +v.toFixed(2) });
}
function playerShoots(shot: Loose) {
  const s = state, n = tune.spread + Math.max(0, shot.p - 0.8) * tune.powerSpread;
  const u = shot.u + (rng() * 2 - 1) * n, v = Math.max(0, shot.v + (rng() * 2 - 1) * n * 0.5);
  kickBall(u, v, flightTime(shot.p, tune), shot.curve, shot.p);
  // the keeper decides as the ball is struck
  const k = s.keeper, read = rng() < dv('read');
  if (read) { k.tx = (u + shot.curve * 0.8) * 150 + (rng() - 0.5) * 30; k.ty = clamp(v * 100, 25, 78); }
  else { const g = rng() < 0.2 ? 0 : (rng() < 0.5 ? -1 : 1); k.tx = g * (70 + rng() * 40); k.ty = 30 + rng() * 40; }
  k.delay = dv('react'); k.speed = dv('dive'); k.late = !read; k.dived = true;
}
function playerDives(tx: number, ty: number) {
  const s = state, k = s.keeper;
  if (k.dived) return;
  k.tx = clamp(tx, -115, 115); k.ty = clamp(ty, 25, 80); k.speed = tune.playerDive; k.delay = 0; k.dived = true;
  k.diveAt = s.phase === 'runup' ? s.pt - tune.runup : s.pt; // seconds relative to the kick
}
function finishKick(res: string) {
  const s = state, scored = res === 'goal';
  (s.turn === 'shoot' ? s.home : s.away).push(scored);
  s.score = s.home.filter(Boolean).length; s.kicks++;
  const mine = s.turn === 'shoot';
  const words: Record<string, string> = { goal: mine ? 'GOAL!' : 'THEY SCORE', save: mine ? 'SAVED' : 'SAVED!', wide: 'WIDE', over: 'OVER THE BAR', post: 'OFF THE POST' };
  const good = mine ? scored : !scored;
  s.banner = { text: words[res], color: res === 'goal' ? C.gold : res === 'save' ? C.cyan : C.steel, good, res };
  if (res === 'goal') { s.flash = 1; s.shake = mine ? 0.3 : 0.15; sfx.net(); mine ? sfx.roar() : sfx.groan(); }
  else if (res === 'save') { s.hitstop = 0.12; sfx.save(); mine ? sfx.groan() : sfx.roar(); }
  else if (res === 'post') { sfx.post(); mine ? sfx.groan() : sfx.roar(); }
  else { mine ? sfx.groan() : sfx.roar(); }
  events.push({ t: s.t, type: 'result', turn: s.turn, res });
  const st = shootoutStatus(s.home, s.away, tune.kicksEach);
  if (st !== 'on') {
    s.winner = st;
    const a = s.home.filter(Boolean).length, b = s.away.filter(Boolean).length;
    s.gained = st === 'home' ? `You won ${a}-${b} on penalties` : `You lost ${a}-${b} on penalties`;
  } else s.turn = s.turn === 'shoot' ? 'save' : 'shoot';
  s.phase = 'result'; s.pt = 0;
}
function suddenDeath() { return Math.min(state.home.length, state.away.length) >= tune.kicksEach; }

function updateKeeper(dt: number) {
  const s = state, k = s.keeper, b = s.ball;
  k.sway += dt;
  if (!k.dived) { k.x = Math.sin(k.sway * 2.2) * 8; return; }
  if (k.late && b && b.t >= tune.lateRead) { k.tx = clamp(b.u * 150, -115, 115); k.ty = clamp(b.v * 100, 25, 80); k.speed *= tune.lateSpeed; k.late = false; }
  if (k.delay > 0) { k.delay -= dt; return; }
  const dx = k.tx - k.x, dy = k.ty - k.y, d = Math.hypot(dx, dy), m = k.speed * dt;
  if (d > 0.5) { const f = Math.min(1, m / d); k.x += dx * f; k.y += dy * f; }
  k.rot = clamp(k.x / 110, -1, 1) * 1.25 * clamp((k.y - 20) / 30, 0.4, 1);
}
function updateBall(dt: number) {
  const s = state, b = s.ball;
  b.t += dt; b.spin += dt * (6 + b.p * 14);
  if (!b.res && b.t >= b.T) {
    b.t = b.T;
    const k = s.keeper, reach = s.turn === 'shoot' ? dv('reach') : tune.playerReach;
    b.res = judgeShot(b.u, b.v, k.x, k.y, reach);
    const end = goalPoint(b.u, b.v);
    b.x = end.x; b.y = end.y; b.r = 24 * persp(1);
    if (b.res === 'save') { b.vx = Math.sign(b.u * 150 - k.x || 1) * 160; b.vy = -60; }
    else if (b.res === 'post') { b.vx = -Math.sign(b.u) * 120; b.vy = 40; }
    else if (b.res === 'goal') { b.vx = 0; b.vy = -12; }
    else { b.vx = Math.sign(b.u) * 90 * (b.res === 'wide' ? 1 : 0.2); b.vy = b.res === 'over' ? -120 : -20; }
    finishKick(b.res);
  }
}
// The stage: the goal's ground line and its screen scale. Rules work in goal units (150 px half
// width, 100 px high); the camera stands close, so they are drawn larger.
const GX = 270, GY = 470, SX = 1.45, SY = 1.5;
/** A goal-plane point in rule units (x from the centre, y up) as a screen point. */
function toScreen(x: number, y: number) { return { x: GX + x * SX, y: GY - y * SY }; }
function persp(f: number) { return 1 / (1 + 0.8 * f); }
function goalPoint(u: number, v: number) { return toScreen(u * 150, v * 100); }
function ballScreen(b: Loose) { // where a flying ball is drawn: perspective, an arc and the curve
  if (b.res) return { x: b.x, y: b.y, r: b.r };
  const f = b.t / b.T, sc = persp(f), q = (1 - sc) / (1 - persp(1));
  const end = goalPoint(b.u, b.v);
  const arc = 46 * (1 - clamp(b.p, 0, 1) * 0.6) * Math.sin(Math.PI * q);
  return { x: lerp(270, end.x, q) + b.curve * 150 * SX * Math.sin(Math.PI * q), y: lerp(800, end.y, q) - arc, r: 24 * sc };
}

function playUpdate(dt: number) {
  const s = state;
  if (s.hitstop > 0) { s.hitstop -= dt; return; }
  s.t += dt; s.pt += dt; s.flash = Math.max(0, s.flash - dt * 0.9); s.shake = Math.max(0, s.shake - dt);
  const tk = s.taker;
  if (tk.kick > 0) tk.kick = Math.min(1, tk.kick + dt * 4);
  if (s.phase === 'aim') {
    const a = s.aim;
    for (const sw of swipes) { const shot = shotFromSwipe(sw, tune); if (shot) { playerShoots(shot); break; } }
    if (s.phase === 'aim') {
      if (down.has('ArrowLeft')) { a.u -= dt * 1.3; a.keys = true; }
      if (down.has('ArrowRight')) { a.u += dt * 1.3; a.keys = true; }
      if (down.has('ArrowUp')) { a.v += dt * 1.0; a.keys = true; }
      if (down.has('ArrowDown')) { a.v -= dt * 1.0; a.keys = true; }
      a.u = clamp(a.u, -1.3, 1.3); a.v = clamp(a.v, 0, 1.2);
      if (pressed('Space')) { a.charging = true; a.keys = true; a.charge = 0; }
      if (a.charging) {
        a.charge = Math.min(1.35, a.charge + dt / tune.keyCharge);
        if (!down.has('Space')) {
          a.charging = false;
          playerShoots({ u: a.u, v: a.v + Math.max(0, a.charge - 1) * tune.overpowerLift, p: a.charge, curve: 0 });
        }
      }
    }
  } else if (s.phase === 'runup') {
    const f = clamp(s.pt / tune.runup, 0, 1);
    tk.x = lerp(150, 238, f); tk.y = lerp(952, 846, f); tk.run = s.pt; tk.lean = s.plan.lean * Math.min(1, f * 1.6);
    keeperInput();
    if (s.pt >= tune.runup) {
      const pl = s.plan, k = s.keeper;
      if (k.dived && k.diveAt < -tune.earlyDive && DIFFS[s.diff] !== 'Easy' && rng() < dv('switch')) {
        const away = k.tx > 10 ? -1 : k.tx < -10 ? 1 : (rng() < 0.5 ? -1 : 1);
        pl.u = away * clamp(Math.abs(pl.u) || dv('corner'), 0.4, 0.92);
        events.push({ t: s.t, type: 'switch' });
      }
      kickBall(pl.u, pl.v, pl.T, 0, 0.7);
    }
  } else if (s.phase === 'flight' || s.phase === 'sflight') {
    if (s.phase === 'sflight') keeperInput();
    updateBall(dt);
  } else if (s.phase === 'result') {
    const b = s.ball;
    if (b) { b.after += dt; b.x += b.vx * dt; b.y += b.vy * dt; b.vy += (b.res === 'goal' ? 30 : 320) * dt; b.vx *= 0.985; b.spin += dt * 4; if (b.res === 'goal') b.r = Math.max(7, b.r - dt * 4); }
    if (s.pt >= tune.resultPause) {
      if (s.winner) { scene = 'results'; sfx.whistle(); s.pt = 0; }
      else beginTurn();
    }
  }
  updateKeeper(dt);
}
function keeperInput() {
  const s = state;
  if (s.keeper.dived) return;
  for (const sw of swipes) {
    const tx = clamp(sw.dx / 70, -1, 1) * 110, ty = clamp(40 + (-sw.dy) * 0.5, 25, 80);
    playerDives(tx, ty); return;
  }
  for (const t of taps) { if (t.y > 120) { playerDives((t.x - GX) / SX, clamp((GY - t.y) / SY, 25, 80)); return; } }
  const high = down.has('ArrowUp');
  if (pressed('ArrowLeft')) playerDives(-110, high ? 72 : 35);
  else if (pressed('ArrowRight')) playerDives(110, high ? 72 : 35);
  else if (pressed('ArrowUp')) playerDives(0, 80);
  else if (pressed('ArrowDown') || pressed('Space')) playerDives(0, 40);
}

// ---- Drawing: the stadium ---------------------------------------------------------------
let bg: HTMLCanvasElement | null = null;
function stadium() { // the still part of the stage, drawn once
  if (bg) return bg;
  const c = document.createElement('canvas'), r = Math.max(1, Math.min(2, canvas.width / W));
  c.width = W * r; c.height = H * r; const g = c.getContext('2d') as CanvasRenderingContext2D; g.scale(r, r);
  const sky = g.createLinearGradient(0, 0, 0, 260); sky.addColorStop(0, '#081024'); sky.addColorStop(1, C.navy);
  g.fillStyle = sky; g.fillRect(0, 0, W, 260);
  // stands: three tiers, a roofline, the crowd as small rounded heads
  g.fillStyle = '#16213B'; g.fillRect(0, 170, W, 18);
  for (let tier = 0; tier < 3; tier++) {
    const y0 = 188 + tier * 72; g.fillStyle = tier % 2 ? C.slate : '#1A2642'; g.fillRect(0, y0, W, 72);
  }
  let x = 7; const lcg = () => (x = (x * 16807) % 2147483647) / 2147483647;
  const crowd = ['#C8102E', '#2747B5', '#E4572E', '#F4F1E8', '#6C3483', '#2E7D32', '#3B4A6B', '#8A97B0', '#C2185B'];
  for (let row = 0; row < 15; row++) {
    const y = 197 + row * 14;
    for (let i = 0; i < 46; i++) {
      const cx = i * 12 + (row % 2) * 6 + lcg() * 3;
      g.globalAlpha = 0.5 + lcg() * 0.25;
      g.fillStyle = crowd[Math.floor(lcg() * crowd.length)]; g.beginPath(); g.roundRect(cx - 4, y + 3, 8, 7, 3); g.fill();
      g.fillStyle = C.skin[Math.floor(lcg() * 3)]; g.beginPath(); g.ellipse(cx, y, 3.2, 3.6, 0, 0, 7); g.fill();
    }
  }
  g.globalAlpha = 1;
  // boards: club-neutral panels with a chevron, no words to fight the goal
  for (let i = 0; i < 6; i++) {
    const x0 = i * 90; g.fillStyle = i % 2 ? '#14213D' : '#1C2C50'; g.fillRect(x0, 404, 90, 26);
    g.fillStyle = i % 2 ? 'rgba(255,201,74,0.55)' : 'rgba(244,241,232,0.35)';
    g.beginPath(); g.moveTo(x0 + 30, 410); g.lineTo(x0 + 45, 417); g.lineTo(x0 + 60, 410); g.lineTo(x0 + 60, 416); g.lineTo(x0 + 45, 424); g.lineTo(x0 + 30, 416); g.fill();
  }
  // pitch with stripes in perspective
  const top = 430;
  for (let i = 0; i < 12; i++) {
    const y0 = top + (H - top) * Math.pow(i / 12, 1.55), y1 = top + (H - top) * Math.pow((i + 1) / 12, 1.55);
    g.fillStyle = i % 2 ? C.pitchB : C.pitchA; g.fillRect(0, y0, W, y1 - y0 + 1);
  }
  g.strokeStyle = C.chalk; g.lineWidth = 3; g.lineJoin = 'round';
  g.beginPath(); g.moveTo(0, GY); g.lineTo(W, GY); g.stroke();                       // goal line
  g.beginPath(); g.moveTo(0, 548); g.lineTo(W, 548); g.stroke();                     // six-yard line
  g.lineWidth = 4; g.beginPath(); g.moveTo(0, 912); g.lineTo(W, 912); g.stroke();    // edge of the box
  g.beginPath(); g.ellipse(270, 818, 260, 130, 0, 0.82, Math.PI - 0.82); g.stroke(); // the arc
  g.fillStyle = C.chalk; g.beginPath(); g.ellipse(270, 818, 10, 4.5, 0, 0, 7); g.fill();
  // vignette
  const v = g.createRadialGradient(270, 560, 200, 270, 560, 640);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.45)'); g.fillStyle = v; g.fillRect(0, 0, W, H);
  bg = c; return c;
}
function floodlights(pulse: number) {
  const towers = [[34, 146], [118, 134], [422, 134], [506, 146]];
  for (const [x, y] of towers) {
    ctx.fillStyle = '#2A3656'; ctx.fillRect(x - 3, y + 12, 6, 26);
    const h = ctx.createRadialGradient(x, y, 4, x, y, 90 + pulse * 70);
    h.addColorStop(0, `rgba(255,214,120,${0.55 + pulse * 0.4})`); h.addColorStop(1, 'rgba(255,201,74,0)');
    ctx.fillStyle = h; ctx.fillRect(x - 170, y - 170, 340, 340);
    rr(x - 18, y - 10, 36, 22, 4); ctx.fillStyle = '#2A3656'; ctx.fill();
    ctx.fillStyle = '#FFF3C8';
    for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) { rr(x - 15 + i * 8, y - 7 + j * 9, 6, 7, 2); ctx.fill(); }
  }
}
function drawNet(b: Loose) {
  // back panel (further away, so higher and narrower), sides, roof; bulges where a goal hits
  const bulgeX = b && b.res === 'goal' ? goalPoint(b.u, b.v).x : -999;
  const amt = b && b.res === 'goal' ? Math.max(0, 1 - b.after * 1.2) * 9 : 0;
  // front frame 52..488 x 320..470; back panel set in and up
  const L = GX - 150 * SX, Rt = GX + 150 * SX, T = GY - 100 * SY, BL = 26, BT = 22, BB = 10;
  ctx.strokeStyle = 'rgba(174,184,196,0.5)'; ctx.lineWidth = 1.5;
  ctx.fillStyle = 'rgba(14,26,51,0.4)'; ctx.fillRect(L + BL, T + BT, Rt - L - 2 * BL, GY - BB - T - BT);
  for (let i = 0; i <= 16; i++) {
    const x = L + BL + i * (Rt - L - 2 * BL) / 16, d = amt * Math.exp(-((x - bulgeX) ** 2) / 1600);
    ctx.beginPath(); ctx.moveTo(x, T + BT - d * 0.3); ctx.quadraticCurveTo(x + d * 0.2, (T + GY) / 2, x, GY - BB - d * 0.3); ctx.stroke();
  }
  for (let j = 0; j <= 8; j++) { const y = T + BT + j * (GY - BB - T - BT) / 8; ctx.beginPath(); ctx.moveTo(L + BL, y); ctx.lineTo(Rt - BL, y); ctx.stroke(); }
  for (let j = 0; j <= 8; j++) { // side panels and roof
    const f = j / 8;
    ctx.beginPath(); ctx.moveTo(L, T + f * (GY - T)); ctx.lineTo(L + BL, T + BT + f * (GY - BB - T - BT)); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(Rt, T + f * (GY - T)); ctx.lineTo(Rt - BL, T + BT + f * (GY - BB - T - BT)); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(L + f * (Rt - L), T); ctx.lineTo(L + BL + f * (Rt - L - 2 * BL), T + BT); ctx.stroke();
  }
}
function drawPosts() {
  const L = GX - 150 * SX, Rt = GX + 150 * SX, T = GY - 100 * SY, P = 10;
  ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(L - 4, GY - 2, Rt - L + 8, 7);
  ctx.fillStyle = C.chalk;
  rr(L - P / 2, T - P / 2, P, GY - T + P / 2, 4); ctx.fill(); rr(Rt - P / 2, T - P / 2, P, GY - T + P / 2, 4); ctx.fill();
  rr(L - P / 2, T - P / 2, Rt - L + P, P, 4); ctx.fill();
  ctx.fillStyle = '#C9CED6'; ctx.fillRect(L + 1, T + P / 2, 3, GY - T - P / 2); ctx.fillRect(Rt + 1, T + P / 2, 3, GY - T - P / 2);
  ctx.fillRect(L, T + 1, Rt - L, 3);
}

// ---- Drawing: figures ----------------------------------------------------------------------
function kitFill(team: Loose, x: number, y: number, w: number, h: number) { // two flat blocks in the club's pattern
  ctx.save(); ctx.clip();
  ctx.fillStyle = team.kit; ctx.fillRect(x, y, w, h); ctx.fillStyle = team.alt;
  if (team.pattern === 'stripes') for (let i = 1; i < 6; i += 2) ctx.fillRect(x + i * w / 6, y, w / 6, h);
  else if (team.pattern === 'hoops') for (let i = 1; i < 5; i += 2) ctx.fillRect(x, y + i * h / 5, w, h / 5);
  else if (team.pattern === 'halves') ctx.fillRect(x + w / 2, y, w / 2, h);
  else if (team.pattern === 'sash') { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w * 0.35, y); ctx.lineTo(x + w, y + h * 0.75); ctx.lineTo(x + w, y + h); ctx.lineTo(x + w * 0.65, y + h); ctx.lineTo(x, y + h * 0.25); ctx.fill(); }
  else if (team.pattern === 'chevron') { ctx.beginPath(); ctx.moveTo(x, y + h * 0.2); ctx.lineTo(x + w / 2, y + h * 0.55); ctx.lineTo(x + w, y + h * 0.2); ctx.lineTo(x + w, y + h * 0.4); ctx.lineTo(x + w / 2, y + h * 0.75); ctx.lineTo(x, y + h * 0.4); ctx.fill(); }
  else { ctx.fillRect(x, y, w, h * 0.12); } // plain: a collar band
  ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.fillRect(x + w * 0.62, y, w * 0.38, h); // one-step shade, away from the light
  ctx.restore();
}
/** The taker, seen from behind: feet at (x, y), s = scale (1 is 170 px tall). */
function drawTaker(x: number, y: number, s: number, team: Loose, o: Loose = {}) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  // shadow, stretched toward the goal
  ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(6, -2, 36, 9, -0.2, 0, 7); ctx.fill();
  const run = o.run || 0, swing = Math.sin(run * 11) * (o.running ? 1 : 0);
  const kick = o.kick ? Math.sin(Math.min(1, o.kick) * Math.PI) : 0;
  const leg = (side: number, ang: number) => {
    ctx.save(); ctx.translate(side * 13, -72); ctx.rotate(ang);
    rr(-9, 0, 18, 26, 8); ctx.fillStyle = C.skin[0]; ctx.fill();
    rr(-10, 24, 20, 38, 8); ctx.fillStyle = team.alt === '#1B1B1B' ? team.kit : team.alt; ctx.fill(); // socks
    rr(-12, 58, 26, 15, 7); ctx.fillStyle = '#15151A'; ctx.fill(); // boot
    ctx.restore();
  };
  leg(-1, swing * 0.35); leg(1, -swing * 0.35 + kick * -0.9);
  ctx.rotate((o.lean || 0) * 0.22); // the lean: hips and shoulders show where he wants to go
  rr(-26, -86, 52, 22, 8); ctx.fillStyle = '#15151A'; ctx.fill(); // shorts
  // arms
  for (const sd of [-1, 1]) {
    ctx.save(); ctx.translate(sd * 30, -142); ctx.rotate(sd * (0.25 + kick * 0.5) + swing * 0.3 * sd);
    rr(-8, 0, 16, 22, 7); ctx.fillStyle = team.kit; ctx.fill();
    rr(-7, 18, 14, 30, 7); ctx.fillStyle = C.skin[0]; ctx.fill(); ctx.restore();
  }
  rr(-34, -150, 68, 70, 16); kitFill(team, -34, -150, 68, 70); // back of the shirt
  ctx.font = `bold 30px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineWidth = 5; ctx.strokeStyle = '#15151A';
  ctx.strokeText(String(o.number || 9), 0, -112); ctx.fillStyle = C.chalk; ctx.fillText(String(o.number || 9), 0, -112);
  ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 2; rr(-34, -150, 68, 70, 16); ctx.stroke();
  // head from behind: neck, ears, hair
  rr(-8, -160, 16, 14, 5); ctx.fillStyle = C.skin[1]; ctx.fill();
  ctx.fillStyle = C.skin[1]; ctx.beginPath(); ctx.ellipse(-17, -176, 4, 6, 0, 0, 7); ctx.ellipse(17, -176, 4, 6, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#2B1B12'; ctx.beginPath(); ctx.ellipse(0, -180, 17, 20, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#3D281C'; ctx.beginPath(); ctx.ellipse(-5, -188, 8, 6, -0.4, 0, 7); ctx.fill();
  ctx.restore();
}
/** The keeper, seen from the front: body centre at (x, y), rotated by rot when diving. */
function drawKeeper(x: number, y: number, team: Loose, rot: number, dived: boolean, s: number = 1) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.save(); ctx.scale(1, 0.25); ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(0, Math.max(40, (GY - y) / s) * 4, 26, 26, 0, 0, 7); ctx.fill(); ctx.restore();
  ctx.rotate(rot);
  const reach = dived ? 1 : 0;
  // legs: wide stance standing, together when diving
  for (const sd of [-1, 1]) {
    ctx.save(); ctx.translate(sd * 7, 16); ctx.rotate(sd * (0.35 - reach * 0.25));
    rr(-5, 0, 10, 24, 4); ctx.fillStyle = team.gk; ctx.fill();
    rr(-6, 20, 12, 7, 3); ctx.fillStyle = '#111'; ctx.fill(); ctx.restore();
  }
  rr(-15, 10, 30, 12, 4); ctx.fillStyle = '#15151A'; ctx.fill();
  // arms and big chalk gloves: out wide when set, overhead when diving
  for (const sd of [-1, 1]) {
    ctx.save(); ctx.translate(sd * 15, -14); ctx.rotate(-sd * (reach ? 2.8 : 1.95));
    rr(-4.5, 0, 9, 26, 4); ctx.fillStyle = team.gk; ctx.fill();
    rr(-8, 22, 16, 15, 6); ctx.fillStyle = C.chalk; ctx.fill();
    ctx.strokeStyle = '#1B1B1B'; ctx.lineWidth = 2; ctx.stroke(); ctx.restore();
  }
  rr(-17, -20, 34, 34, 9); ctx.fillStyle = team.gk; ctx.fill();
  rr(-17, -20, 34, 5, 3); ctx.fillStyle = C.chalk; ctx.fill(); // light collar
  ctx.fillStyle = team.kit; rr(-5, -8, 10, 10, 3); ctx.fill(); // club badge
  ctx.fillStyle = C.skin[2]; ctx.beginPath(); ctx.ellipse(0, -31, 10, 11, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#1B1B1B'; ctx.beginPath(); ctx.ellipse(0, -38, 10, 5, 0, Math.PI, 0); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.fillRect(-5, -32, 3, 3); ctx.fillRect(2, -32, 3, 3);
  ctx.restore();
}
function drawBall(x: number, y: number, r: number, spin: Loose) {
  ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = C.chalk; ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill();
  ctx.save(); ctx.clip();
  ctx.fillStyle = '#1F2533';
  const pent = (cx: number, cy: number, rad: number, a: number) => { ctx.beginPath(); for (let i = 0; i < 5; i++) { const t = a + i * 1.2566; ctx.lineTo(cx + Math.cos(t) * rad, cy + Math.sin(t) * rad); } ctx.fill(); };
  const ox = Math.sin(spin) * r * 0.25;
  pent(ox, 0, r * 0.36, spin);
  for (let i = 0; i < 5; i++) { const a = spin + i * 1.2566 + 0.63; pent(ox + Math.cos(a) * r * 0.95, Math.sin(a) * r * 0.95, r * 0.3, a); }
  ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.beginPath(); ctx.arc(r * 0.3, r * 0.3, r, 0, 7); ctx.fill();
  ctx.restore();
  ctx.strokeStyle = '#1F2533'; ctx.lineWidth = Math.max(1.5, r * 0.1); ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.stroke();
  ctx.restore();
}
/** A club crest: a shield, the kit's split and a geometric emblem. */
function drawCrest(x: number, y: number, s: number, team: Loose) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s / 40, s / 40);
  const shield = (): void => { ctx.beginPath(); ctx.moveTo(-18, -20); ctx.lineTo(18, -20); ctx.lineTo(18, 2); ctx.quadraticCurveTo(18, 16, 0, 22); ctx.quadraticCurveTo(-18, 16, -18, 2); ctx.closePath(); };
  shield(); ctx.fillStyle = team.kit; ctx.fill();
  ctx.save(); shield(); ctx.clip(); ctx.fillStyle = team.alt; ctx.fillRect(-18, -20, 36, 7); ctx.restore();
  shield(); ctx.strokeStyle = C.chalk; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.fillStyle = team.alt; ctx.strokeStyle = team.alt; ctx.lineWidth = 3; ctx.lineCap = 'round';
  const e = team.crest;
  if (e === 'peak') { ctx.beginPath(); ctx.moveTo(-11, 10); ctx.lineTo(-3, -6); ctx.lineTo(2, 2); ctx.lineTo(6, -3); ctx.lineTo(12, 10); ctx.fill(); }
  else if (e === 'wave') { ctx.beginPath(); for (let i = 0; i <= 20; i++) ctx.lineTo(-12 + i * 1.2, 2 + Math.sin(i * 0.6) * 4); ctx.stroke(); ctx.beginPath(); for (let i = 0; i <= 20; i++) ctx.lineTo(-12 + i * 1.2, 10 + Math.sin(i * 0.6) * 3); ctx.stroke(); }
  else if (e === 'star') { ctx.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 5 : 12, a = -Math.PI / 2 + i * Math.PI / 5; ctx.lineTo(Math.cos(a) * r, 2 + Math.sin(a) * r); } ctx.fill(); }
  else if (e === 'flame') { ctx.beginPath(); ctx.moveTo(0, -9); ctx.quadraticCurveTo(12, 4, 6, 12); ctx.quadraticCurveTo(0, 15, -6, 12); ctx.quadraticCurveTo(-11, 3, 0, -9); ctx.fill(); }
  else if (e === 'bridge') { ctx.beginPath(); ctx.arc(0, 12, 11, Math.PI, 0); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-14, 1); ctx.lineTo(14, 1); ctx.stroke(); }
  else if (e === 'tower') { ctx.fillRect(-6, -6, 12, 18); ctx.fillRect(-9, -9, 4, 5); ctx.fillRect(-2, -9, 4, 5); ctx.fillRect(5, -9, 4, 5); }
  else if (e === 'leaf') { ctx.beginPath(); ctx.ellipse(0, 2, 6, 12, 0.6, 0, 7); ctx.fill(); }
  else if (e === 'rose') { for (let i = 0; i < 5; i++) { const a = i * 1.2566; ctx.beginPath(); ctx.ellipse(Math.cos(a) * 5, 2 + Math.sin(a) * 5, 5, 4, a, 0, 7); ctx.fill(); } ctx.fillStyle = team.kit; ctx.beginPath(); ctx.ellipse(0, 2, 3, 3, 0, 0, 7); ctx.fill(); }
  ctx.restore();
}
function drawIcon(kind: string, x: number, y: number, r: number) { // kick marks: disc = goal, ring with a slash = miss, empty ring = to come
  ctx.lineWidth = 3;
  if (kind === 'goal') { ctx.fillStyle = C.gold; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); }
  else if (kind === 'miss') {
    ctx.strokeStyle = C.steel; ctx.beginPath(); ctx.arc(x, y, r - 1.5, 0, 7); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x - r * 0.6, y + r * 0.6); ctx.lineTo(x + r * 0.6, y - r * 0.6); ctx.stroke();
  } else { ctx.strokeStyle = 'rgba(244,241,232,0.35)'; ctx.beginPath(); ctx.arc(x, y, r - 1.5, 0, 7); ctx.stroke(); }
}
function pill(b: Loose, label: string, primary: boolean, size: number = 24) {
  rr(b.x, b.y, b.w, b.h, b.h / 2); ctx.fillStyle = primary ? C.gold : 'rgba(31,44,74,0.92)'; ctx.fill();
  ctx.strokeStyle = primary ? '#FFE29A' : 'rgba(244,241,232,0.5)'; ctx.lineWidth = 2; ctx.stroke();
  text(label, b.x + b.w / 2, b.y + b.h / 2 + 1, size, primary ? C.navy : C.chalk);
}
const BTN = {
  pause: { x: 482, y: 16, w: 46, h: 46 }, mute: { x: 482, y: 70, w: 46, h: 46 },
  play: { x: 120, y: 770, w: 300, h: 64 },
  kickoff: { x: 110, y: 850, w: 320, h: 64 },
  resume: { x: 120, y: 470, w: 300, h: 60 }, quit: { x: 120, y: 546, w: 300, h: 60 },
  rematch: { x: 110, y: 700, w: 320, h: 62 }, newmatch: { x: 110, y: 778, w: 320, h: 62 },
};
function iconButton(b: Loose, kind: string) {
  rr(b.x, b.y, b.w, b.h, 14); ctx.fillStyle = 'rgba(14,26,51,0.8)'; ctx.fill();
  ctx.strokeStyle = 'rgba(244,241,232,0.45)'; ctx.lineWidth = 2; ctx.stroke();
  const cx = b.x + b.w / 2, cy = b.y + b.h / 2; ctx.fillStyle = C.chalk; ctx.strokeStyle = C.chalk;
  if (kind === 'pause') { rr(cx - 9, cy - 11, 6, 22, 2); ctx.fill(); rr(cx + 3, cy - 11, 6, 22, 2); ctx.fill(); }
  else {
    ctx.beginPath(); ctx.moveTo(cx - 12, cy - 5); ctx.lineTo(cx - 6, cy - 5); ctx.lineTo(cx + 1, cy - 11); ctx.lineTo(cx + 1, cy + 11); ctx.lineTo(cx - 6, cy + 5); ctx.lineTo(cx - 12, cy + 5); ctx.fill();
    ctx.lineWidth = 2.5;
    if (muted) { ctx.beginPath(); ctx.moveTo(cx + 5, cy - 6); ctx.lineTo(cx + 13, cy + 6); ctx.moveTo(cx + 13, cy - 6); ctx.lineTo(cx + 5, cy + 6); ctx.stroke(); }
    else { ctx.beginPath(); ctx.arc(cx + 3, cy, 6, -0.9, 0.9); ctx.stroke(); ctx.beginPath(); ctx.arc(cx + 3, cy, 11, -0.9, 0.9); ctx.stroke(); }
  }
}
function hud() {
  const s = state, sd = suddenDeath();
  rr(10, 12, 462, 104, 18); ctx.fillStyle = 'rgba(8,16,36,0.82)'; ctx.fill();
  ctx.strokeStyle = sd ? C.gold : 'rgba(244,241,232,0.2)'; ctx.lineWidth = 2; ctx.stroke();
  const rows = [[TEAMS[s.team], s.home, s.turn === 'shoot'], [TEAMS[s.opp], s.away, s.turn === 'save']];
  const n = tune.kicksEach, extra = Math.max(0, Math.max(s.home.length, s.away.length) - n);
  rows.forEach(([team, kicks, active], i) => {
    const y = 40 + i * 48;
    if (active && !s.winner) { ctx.fillStyle = C.gold; ctx.beginPath(); ctx.moveTo(18, y - 8); ctx.lineTo(28, y); ctx.lineTo(18, y + 8); ctx.fill(); }
    drawCrest(46, y, 32, team);
    text(team.short, 70, y + 1, 20, C.chalk, 'left');
    const from = Math.max(0, kicks.length >= n ? Math.max(s.home.length, s.away.length) - n : 0);
    const shown = Math.max(n, Math.max(s.home.length, s.away.length) - from);
    for (let k = 0; k < Math.min(n, shown); k++) {
      const idx = extra > 0 ? k + extra : k, kk = kicks[idx];
      drawIcon(kk === undefined ? 'none' : kk ? 'goal' : 'miss', 140 + k * 30, y, 10);
    }
    const goals = kicks.filter(Boolean).length;
    shadowText(String(goals), 452, y + 1, 30, sd ? C.gold : C.chalk);
  });
  if (sd) text('SUDDEN DEATH', 296, 128, 16, C.gold);
  iconButton(BTN.pause, 'pause'); iconButton(BTN.mute, 'mute');
}

function drawPlay() {
  const s = state, b = s.ball, me = TEAMS[s.team], them = TEAMS[s.opp]; // the keeper wears the defending club's keeper kit
  ctx.save();
  if (s.shake > 0) ctx.translate(Math.sin(s.t * 90) * s.shake * 14, Math.cos(s.t * 77) * s.shake * 8);
  ctx.drawImage(stadium(), 0, 0, W, H);
  floodlights(s.flash);
  drawNet(b);
  const inNet = b && b.res === 'goal';
  if (inNet) drawBall(b.x, b.y, b.r, b.spin);
  drawPosts();
  const kTeam = s.kickTurn === 'shoot' ? them : me;
  const k = s.keeper;
  const kp = toScreen(k.x, k.y);
  drawKeeper(kp.x, kp.y, kTeam, k.rot, k.dived && (Math.abs(k.x) > 30 || k.y > 60), 1.5);
  // the gold spot under the ball while aiming
  if (s.phase === 'aim') {
    const p = 0.5 + 0.5 * Math.sin(s.t * 4);
    const gl = ctx.createRadialGradient(270, 812, 4, 270, 812, 60);
    gl.addColorStop(0, `rgba(255,201,74,${0.35 + p * 0.25})`); gl.addColorStop(1, 'rgba(255,201,74,0)');
    ctx.fillStyle = gl; ctx.fillRect(200, 760, 140, 110);
  }
  const tk = s.taker, tteam = TEAMS[tk.team];
  if (b && !inNet) {
    const p = ballScreen(b);
    if (!b.res) { // shadow on the grass, then a short trail
      const f = b.t / b.T, q = (1 - persp(f)) / (1 - persp(1)), end = goalPoint(b.u, 0);
      ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(lerp(270, end.x, q), lerp(812, GY, q), p.r, p.r * 0.35, 0, 0, 7); ctx.fill();
      s.trail.push(p); if (s.trail.length > 7) s.trail.shift();
      s.trail.forEach((q2: Loose, i: number) => { ctx.fillStyle = `rgba(244,241,232,${0.06 * i})`; ctx.beginPath(); ctx.arc(q2.x, q2.y, q2.r * 0.9, 0, 7); ctx.fill(); });
    }
    drawBall(p.x, p.y, p.r, b.spin);
    if (b.res === 'save' && b.after < 0.25) { // glove impact star
      ctx.strokeStyle = C.cyan; ctx.lineWidth = 3;
      for (let i = 0; i < 8; i++) { const a = i * 0.785; ctx.beginPath(); ctx.moveTo(p.x + Math.cos(a) * 10, p.y + Math.sin(a) * 10); ctx.lineTo(p.x + Math.cos(a) * 22, p.y + Math.sin(a) * 22); ctx.stroke(); }
    }
  } else if (!b) drawBall(270, 800, 24, 0);
  drawTaker(tk.x, tk.y, 0.9, tteam, { lean: tk.lean, kick: tk.kick, run: tk.run, running: s.phase === 'runup', number: tk.team === s.team ? 10 : 7 });
  if (s.phase === 'aim' && s.aim.keys) { // keyboard: the aim mark in the goal and a power bar
    const g = goalPoint(s.aim.u, s.aim.v);
    ctx.strokeStyle = C.gold; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(g.x, g.y, 12, 0, 7); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(g.x - 18, g.y); ctx.lineTo(g.x + 18, g.y); ctx.moveTo(g.x, g.y - 18); ctx.lineTo(g.x, g.y + 18); ctx.stroke();
    rr(330, 860, 180, 20, 10); ctx.fillStyle = 'rgba(8,16,36,0.8)'; ctx.fill();
    rr(330, 860, 180 * Math.min(1, s.aim.charge / 1.35), 20, 10); ctx.fillStyle = s.aim.charge > 1 ? C.steel : C.gold; ctx.fill();
    ctx.fillStyle = C.chalk; ctx.fillRect(330 + 180 / 1.35, 856, 3, 28);
  }
  ctx.restore();
  hud();
  // what to do now, in the thumb third
  if (s.phase === 'aim' || s.phase === 'runup' || s.phase === 'sflight') {
    const fd = ctx.createLinearGradient(0, 880, 0, 960); fd.addColorStop(0, 'rgba(8,16,36,0)'); fd.addColorStop(1, 'rgba(8,16,36,0.7)');
    ctx.fillStyle = fd; ctx.fillRect(0, 880, W, 80);
  }
  if (s.phase === 'aim') {
    shadowText(s.kicks === 0 ? 'Swipe the ball toward the goal' : 'Your kick', 270, 930, s.kicks === 0 ? 24 : 22, C.chalk);
    if (s.kicks < 2 && !s.aim.keys) { // the hint: a finger tracing a swipe
      const f = (s.t % 1.6) / 1.6;
      ctx.strokeStyle = 'rgba(255,201,74,0.8)'; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.setLineDash([10, 10]);
      ctx.beginPath(); ctx.moveTo(270, 780); ctx.quadraticCurveTo(300, 680, 330, 590); ctx.stroke(); ctx.setLineDash([]);
      const fx = lerp(270, 330, f), fy = lerp(780, 590, f);
      ctx.fillStyle = 'rgba(244,241,232,0.9)'; rr(fx - 9, fy - 4, 18, 30, 9); ctx.fill();
    }
  } else if (s.phase === 'runup' || s.phase === 'sflight') {
    shadowText(s.kicks === 1 ? 'In goal: swipe to dive. Read his lean' : 'In goal: swipe to dive', 270, 930, 22, C.chalk);
    if (!s.keeper.dived) {
      ctx.fillStyle = 'rgba(79,216,232,0.75)';
      for (const sd of [-1, 1]) { const x = GX + sd * 150 * SX * 0.86, y = GY - 60; ctx.beginPath(); ctx.moveTo(x + sd * 22, y); ctx.lineTo(x, y - 16); ctx.lineTo(x, y + 16); ctx.fill(); }
    }
  }
  if (s.banner) {
    const a = clamp(s.pt * 5, 0, 1), sc = 0.8 + 0.2 * a;
    ctx.save(); ctx.translate(270, 640); ctx.scale(sc, sc); ctx.globalAlpha = a;
    rr(-220, -48, 440, 96, 48); ctx.fillStyle = 'rgba(8,16,36,0.78)'; ctx.fill();
    ctx.strokeStyle = s.banner.color; ctx.lineWidth = 3; ctx.stroke();
    shadowText(s.banner.text, 0, 2, s.banner.text.length > 9 ? 40 : 54, s.banner.color);
    ctx.restore();
  }
}

const scenes: Record<string, { update(dt: number): void; draw(): void }> = {
  figures: {
    update(dt: number) { state.t += dt; },
    draw() {
      ctx.drawImage(stadium(), 0, 0, W, H); ctx.fillStyle = 'rgba(8,16,36,0.75)'; ctx.fillRect(0, 0, W, H);
      text('Figures', 270, 40, 28, C.gold);
      drawTaker(100, 330, 1, TEAMS[0], { number: 10 }); text('Taker (yours)', 100, 352, 16, C.chalk);
      drawTaker(270, 330, 1, TEAMS[3], { lean: 0.8, number: 7 }); text('Taker (leaning)', 270, 352, 16, C.chalk);
      drawBall(440, 280, 34, 0.4); text('Ball', 440, 352, 16, C.chalk);
      drawKeeper(110, 470, TEAMS[1], 0, false, 1.4); text('Keeper (set)', 110, 548, 16, C.chalk);
      drawKeeper(290, 470, TEAMS[1], -1.2, true, 1.4); text('Keeper (diving)', 290, 548, 16, C.chalk);
      drawKeeper(450, 470, TEAMS[2], 0, true, 1.4); text('Keeper (high)', 450, 548, 16, C.chalk);
      TEAMS.forEach((t, i) => { const x = 70 + (i % 4) * 133, y = 640 + Math.floor(i / 4) * 140; drawCrest(x, y, 64, t); text(t.name, x, y + 52, 15, C.chalk); });
    },
  },
  title: {
    update() { if (pressed('Enter') || pressed('Space') || taps.length) { sfx.click(); scene = 'select'; } },
    draw() {
      ctx.drawImage(stadium(), 0, 0, W, H); floodlights(0.3 + 0.3 * Math.sin(clock.now() * 1.5));
      drawNet(null); drawPosts();
      const fade = ctx.createLinearGradient(0, 480, 0, 620); fade.addColorStop(0, 'rgba(8,16,36,0)'); fade.addColorStop(1, 'rgba(8,16,36,0.75)');
      ctx.fillStyle = fade; ctx.fillRect(0, 480, W, 480);
      shadowText('SPOT', 270, 590, 92, C.chalk); shadowText('KICK', 270, 680, 92, C.gold);
      drawBall(400, 560, 30, clock.now() * 2);
      pill(BTN.play, 'Tap to play', true, 28);
      CONTROLS.forEach((c, i) => text(c, 270, 862 + i * 24, 16, '#C9D2E3', 'center', 'normal'));
    },
  },
  select: {
    update() {
      for (const t of taps) {
        TEAMS.forEach((_, i) => { const b = teamCard(i); if (t.x >= b.x && t.x <= b.x + b.w && t.y >= b.y && t.y <= b.y + b.h) { menu.team = i; sfx.click(); } });
        DIFFS.forEach((_, i) => { const b = diffButton(i); if (t.x >= b.x && t.x <= b.x + b.w && t.y >= b.y && t.y <= b.y + b.h) { menu.diff = i; sfx.click(); } });
      }
      if (pressed('ArrowLeft')) menu.team = (menu.team + TEAMS.length - 1) % TEAMS.length;
      if (pressed('ArrowRight')) menu.team = (menu.team + 1) % TEAMS.length;
      if (pressed('ArrowUp')) menu.diff = Math.max(0, menu.diff - 1);
      if (pressed('ArrowDown')) menu.diff = Math.min(2, menu.diff + 1);
      if (pressed('Escape')) scene = 'title';
      if (pressed('Enter') || tapIn(BTN.kickoff)) { sfx.whistle(); reset(); scene = 'play'; }
    },
    draw() {
      ctx.drawImage(stadium(), 0, 0, W, H); ctx.fillStyle = 'rgba(8,16,36,0.82)'; ctx.fillRect(0, 0, W, H);
      shadowText('Choose your club', 270, 60, 34, C.chalk);
      TEAMS.forEach((t, i) => {
        const b = teamCard(i), on = menu.team === i;
        rr(b.x, b.y, b.w, b.h, 16); ctx.fillStyle = on ? 'rgba(255,201,74,0.18)' : 'rgba(31,44,74,0.85)'; ctx.fill();
        ctx.strokeStyle = on ? C.gold : 'rgba(244,241,232,0.15)'; ctx.lineWidth = on ? 3 : 2; ctx.stroke();
        ctx.globalAlpha = on ? 1 : 0.7; drawCrest(b.x + 50, b.y + b.h / 2, 58, t); ctx.globalAlpha = 1;
        text(t.name, b.x + 92, b.y + b.h / 2 - 12, 18, C.chalk, 'left');
        ctx.fillStyle = t.kit; rr(b.x + 92, b.y + b.h / 2 + 8, 26, 14, 4); ctx.fill();
        ctx.fillStyle = t.alt; rr(b.x + 122, b.y + b.h / 2 + 8, 26, 14, 4); ctx.fill();
      });
      shadowText('Keeper', 270, 706, 26, C.chalk);
      DIFFS.forEach((d, i) => pill(diffButton(i), d, menu.diff === i, 22));
      text(['He guesses and dives late', 'He reads hard, straight shots', 'He reads you early: curl it, hit corners'][menu.diff], 270, 818, 17, '#C9D2E3', 'center', 'normal');
      pill(BTN.kickoff, 'Kick off', true, 28);
    },
  },
  play: {
    update(dt: number) {
      if (pressed('KeyP') || pressed('Escape') || tapIn(BTN.pause)) { scene = 'pause'; return; }
      if (tapIn(BTN.mute)) setMuted(!muted);
      playUpdate(dt);
    },
    draw() { drawPlay(); },
  },
  pause: {
    update() {
      if (pressed('KeyP') || pressed('Escape') || tapIn(BTN.resume)) scene = 'play';
      else if (pressed('KeyQ') || tapIn(BTN.quit)) scene = 'select';
    },
    draw() {
      scenes.play.draw(); ctx.fillStyle = 'rgba(14,26,51,0.75)'; ctx.fillRect(0, 0, W, H);
      shadowText('Paused', 270, 400, 52, C.chalk);
      pill(BTN.resume, 'Resume', true); pill(BTN.quit, 'Change club', false);
    },
  },
  results: {
    update(dt: number) {
      state.pt += dt;
      if (pressed('Enter') || tapIn(BTN.rematch)) { sfx.whistle(); reset(); scene = 'play'; }
      else if (pressed('Escape') || tapIn(BTN.newmatch)) scene = 'select';
    },
    draw() {
      const s = state, won = s.winner === 'home', t = s.pt;
      drawPlay();
      ctx.fillStyle = won ? 'rgba(14,26,51,0.6)' : 'rgba(14,26,51,0.82)'; ctx.fillRect(0, 0, W, H);
      if (won) { // gold confetti: small rotated strips and stars
        for (let i = 0; i < 60; i++) {
          const x = (i * 97.3) % W, y = ((i * 53.7) % 300) + t * (90 + (i % 7) * 20) - 200;
          ctx.save(); ctx.translate(x + Math.sin(t * 2 + i) * 14, y % (H + 40)); ctx.rotate(t * 3 + i);
          ctx.fillStyle = i % 3 ? C.gold : C.chalk; ctx.fillRect(-5, -2, 10, 4); ctx.restore();
        }
      }
      drawCrest(270, 300, 140, TEAMS[won ? s.team : s.opp]);
      shadowText(won ? 'YOU WIN!' : 'YOU LOSE', 270, 440, 58, won ? C.gold : C.steel);
      const a = s.home.filter(Boolean).length, b = s.away.filter(Boolean).length;
      shadowText(`${TEAMS[s.team].short}  ${a} - ${b}  ${TEAMS[s.opp].short}`, 270, 516, 34, C.chalk);
      text(Math.max(s.home.length, s.away.length) > tune.kicksEach ? 'on penalties, after sudden death' : 'on penalties', 270, 560, 19, '#C9D2E3', 'center', 'normal');
      text(`Keeper: ${DIFFS[s.diff]}`, 270, 600, 19, '#C9D2E3', 'center', 'normal');
      pill(BTN.rematch, 'Rematch', true); pill(BTN.newmatch, 'New match', false);
    },
  },
};
function teamCard(i: number) { return { x: 20 + (i % 2) * 254, y: 104 + Math.floor(i / 2) * 136, w: 246, h: 124 }; }
function diffButton(i: number) { return { x: 24 + i * 168, y: 740, w: 156, h: 56 }; }

// ---- Loop: fixed step, frame time clamped ---------------------------------------------
function step() {
  if (pressed('KeyM')) { setMuted(!muted); hit.delete('KeyM'); }
  scenes[scene].update(STEP); hit.clear(); taps = []; swipes = [];
}
let last: number, acc = 0, ALPHA = 1;
function tick() {
  const now = clock.now();
  acc += Math.min(now - last, 0.25); last = now;
  while (acc >= STEP) { step(); acc -= STEP; }
  ALPHA = acc / STEP;
  drawFrame();
}
function drawFrame() { scenes[scene].draw(); }
function frame() { tick(); requestAnimationFrame(frame); }
function timer() { if (document.visibilityState === 'visible' && clock.now() - last > 0.1) tick(); }

// ---- What a check can read and drive (?manual=1 stops the loop; players never see it) ----
const hook = {
  get scene() { return scene; },
  get state() { return state; },
  press(code: string) { hit.add(code); },
  hold(code: string, on: Loose) { on ? down.add(code) : down.delete(code); },
  get events() { return events; },
  step(n: number = 1, draw: boolean = true, alpha: number = 1) {
    for (let i = 0; i < n; i++) step();
    if (draw) { ALPHA = alpha; drawFrame(); }
  },
  swipe(dx: Loose, dy: Loose, ms: number = 200, bow: number = 0) { swipes.push({ x0: 270, y0: 800, dx, dy, len: Math.hypot(dx, dy), speed: Math.hypot(dx, dy) / (ms / 1000), bow }); },
  tap(x: number, y: number) { taps.push({ x, y }); },
};
install(hook);

fit();
reset();
scene = params.get('scene') || 'title';
last = clock.now();
if (manual) drawFrame();
else { requestAnimationFrame(frame); setInterval(timer, 50); }
