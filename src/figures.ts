// Realistic athletes, drawn in code: a jointed skeleton per pose, limbs as tapered, shaded
// capsules (light from the upper left), adult proportions (about eight heads tall).
// Local units: pelvis at (0, 0), y down, a standing figure about 175 units tall.

/** A club's look as the figures need it. */
export interface Kit {
  kit: string;
  alt: string;
  pattern: string;
  gk: string;
}

/** A point in figure units. */
interface P { x: number; y: number }
/** Every joint a pose places. */
type Pose = Record<
  'head' | 'neck' | 'shL' | 'shR' | 'elL' | 'elR' | 'haL' | 'haR' | 'hiL' | 'hiR' | 'knL' | 'knR' | 'anL' | 'anR' | 'toL' | 'toR',
  P
>;

const SKIN = [
  { base: '#E2B48F', dark: '#B9876A', light: '#F3CDAE' },
  { base: '#B57C55', dark: '#8A5A3C', light: '#CF9A72' },
  { base: '#7A4E33', dark: '#563422', light: '#966449' },
  { base: '#D9A27A', dark: '#A8724F', light: '#EDBE98' },
];
const HAIR = ['#2A1A10', '#1A1410', '#4A2E18', '#0F0D0C'];

/** A hex colour made lighter (amt > 0) or darker (amt < 0). */
export function shade(hex: string, amt: number): string {
  const n = parseInt(hex.slice(1), 16);
  const f = (c: number) => Math.round(Math.max(0, Math.min(255, amt > 0 ? c + (255 - c) * amt : c * (1 + amt))));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}
const mix = (a: P, b: P, t: number): P => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
function blend(a: Pose, b: Pose, t: number): Pose {
  const o = {} as Pose;
  for (const k of Object.keys(a) as (keyof Pose)[]) o[k] = mix(a[k], b[k], t);
  return o;
}
function mirror(p: Pose): Pose { // a pose turned to the other side
  const o = {} as Pose;
  const swap: Record<string, string> = { L: 'R', R: 'L' };
  for (const k of Object.keys(p) as (keyof Pose)[]) {
    const m = (k.length === 3 ? k.slice(0, 2) + swap[k[2]] : k) as keyof Pose;
    o[m] = { x: -p[k].x, y: p[k].y };
  }
  return o;
}

/** A tapered limb from a (radius ra) to b (radius rb), shaded across its width. */
function limb(c: CanvasRenderingContext2D, a: P, b: P, ra: number, rb: number, color: string, gloss = 0.22) {
  const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 0.001, ang = Math.atan2(dy, dx);
  const off = Math.asin(Math.max(-1, Math.min(1, (ra - rb) / d)));
  c.beginPath();
  c.arc(a.x, a.y, ra, ang + Math.PI / 2 + off, ang + Math.PI * 1.5 - off);
  c.arc(b.x, b.y, rb, ang - Math.PI / 2 - off, ang + Math.PI / 2 + off);
  c.closePath();
  const nx = -dy / d, ny = dx / d, r = Math.max(ra, rb), m = mix(a, b, 0.5);
  // the side facing the upper-left light is the lit one
  const s = nx * -0.7 + ny * -0.7 > 0 ? 1 : -1;
  const g = c.createLinearGradient(m.x + nx * r * s, m.y + ny * r * s, m.x - nx * r * s, m.y - ny * r * s);
  g.addColorStop(0, shade(color, gloss)); g.addColorStop(0.45, color); g.addColorStop(1, shade(color, -0.38));
  c.fillStyle = g; c.fill();
}
/** A two-part muscular limb: a, the bulge point at t along it, then b. */
function muscle(c: CanvasRenderingContext2D, a: P, b: P, ra: number, rm: number, rb: number, t: number, color: string) {
  const m = mix(a, b, t);
  limb(c, a, m, ra, rm, color); limb(c, m, b, rm, rb, color);
}

// ---- Poses -------------------------------------------------------------------------------------
// The keeper, seen from the front.
const KEEPER_SET: Pose = {
  head: { x: 0, y: -86 }, neck: { x: 0, y: -70 },
  shL: { x: -23, y: -62 }, shR: { x: 23, y: -62 },
  elL: { x: -38, y: -36 }, elR: { x: 38, y: -36 },
  haL: { x: -40, y: -12 }, haR: { x: 40, y: -12 },
  hiL: { x: -11, y: 0 }, hiR: { x: 11, y: 0 },
  knL: { x: -22, y: 36 }, knR: { x: 22, y: 36 },
  anL: { x: -20, y: 78 }, anR: { x: 20, y: 78 },
  toL: { x: -29, y: 84 }, toR: { x: 29, y: 84 },
};
// Full stretch toward the figure's right: rotated by the dive angle, it flies flat.
const KEEPER_DIVE: Pose = {
  head: { x: 4, y: -88 }, neck: { x: 2, y: -72 },
  shL: { x: -18, y: -66 }, shR: { x: 22, y: -64 },
  elL: { x: -8, y: -96 }, elR: { x: 26, y: -94 },
  haL: { x: 2, y: -122 }, haR: { x: 22, y: -124 },
  hiL: { x: -10, y: 0 }, hiR: { x: 10, y: 0 },
  knL: { x: -16, y: 38 }, knR: { x: 16, y: 30 },
  anL: { x: -20, y: 80 }, anR: { x: 6, y: 64 },
  toL: { x: -22, y: 88 }, toR: { x: 2, y: 72 },
};
const KEEPER_HIGH: Pose = {
  head: { x: 0, y: -88 }, neck: { x: 0, y: -72 },
  shL: { x: -22, y: -64 }, shR: { x: 22, y: -64 },
  elL: { x: -26, y: -94 }, elR: { x: 26, y: -94 },
  haL: { x: -20, y: -124 }, haR: { x: 20, y: -124 },
  hiL: { x: -11, y: 0 }, hiR: { x: 11, y: 0 },
  knL: { x: -14, y: 34 }, knR: { x: 16, y: 26 },
  anL: { x: -12, y: 74 }, anR: { x: 12, y: 62 },
  toL: { x: -16, y: 82 }, toR: { x: 18, y: 68 },
};
// The taker, seen from behind.
const TAKER_STAND: Pose = {
  head: { x: 0, y: -88 }, neck: { x: 0, y: -72 },
  shL: { x: -24, y: -64 }, shR: { x: 24, y: -64 },
  elL: { x: -30, y: -36 }, elR: { x: 30, y: -36 },
  haL: { x: -31, y: -10 }, haR: { x: 31, y: -10 },
  hiL: { x: -11, y: 0 }, hiR: { x: 11, y: 0 },
  knL: { x: -12, y: 42 }, knR: { x: 12, y: 42 },
  anL: { x: -12, y: 82 }, anR: { x: 12, y: 82 },
  toL: { x: -12, y: 88 }, toR: { x: 12, y: 88 },
};

/** Paints a face-on head: skin, ears, hair, brows, eyes, nose and mouth. */
function faceHead(c: CanvasRenderingContext2D, h: P, skin: typeof SKIN[0], hair: string) {
  c.fillStyle = skin.dark; c.beginPath(); c.ellipse(h.x - 10.5, h.y + 1, 2.6, 4, 0, 0, 7); c.ellipse(h.x + 10.5, h.y + 1, 2.6, 4, 0, 0, 7); c.fill();
  const g = c.createRadialGradient(h.x - 4, h.y - 4, 2, h.x, h.y, 14);
  g.addColorStop(0, skin.light); g.addColorStop(0.6, skin.base); g.addColorStop(1, skin.dark);
  c.fillStyle = g; c.beginPath(); c.ellipse(h.x, h.y, 10, 12.5, 0, 0, 7); c.fill();
  c.fillStyle = hair; c.beginPath(); // short cut, a little fade at the sides
  c.moveTo(h.x - 10.5, h.y - 2); c.quadraticCurveTo(h.x - 12, h.y - 15, h.x, h.y - 15.5);
  c.quadraticCurveTo(h.x + 12, h.y - 15, h.x + 10.5, h.y - 2); c.quadraticCurveTo(h.x + 7, h.y - 9, h.x, h.y - 9.5);
  c.quadraticCurveTo(h.x - 7, h.y - 9, h.x - 10.5, h.y - 2); c.fill();
  c.strokeStyle = hair; c.lineWidth = 1.4; c.lineCap = 'round';
  c.beginPath(); c.moveTo(h.x - 7, h.y - 3.5); c.lineTo(h.x - 2.5, h.y - 4); c.moveTo(h.x + 2.5, h.y - 4); c.lineTo(h.x + 7, h.y - 3.5); c.stroke();
  c.fillStyle = '#F5F1EA'; c.beginPath(); c.ellipse(h.x - 4.4, h.y - 0.8, 2, 1.2, 0, 0, 7); c.ellipse(h.x + 4.4, h.y - 0.8, 2, 1.2, 0, 0, 7); c.fill();
  c.fillStyle = '#20150F'; c.beginPath(); c.arc(h.x - 4.2, h.y - 0.8, 0.95, 0, 7); c.arc(h.x + 4.6, h.y - 0.8, 0.95, 0, 7); c.fill();
  c.strokeStyle = skin.dark; c.lineWidth = 1.1;
  c.beginPath(); c.moveTo(h.x + 0.4, h.y); c.lineTo(h.x + 1.6, h.y + 4.6); c.lineTo(h.x - 0.6, h.y + 5); c.stroke();
  c.strokeStyle = shade(skin.dark, -0.25); c.beginPath(); c.moveTo(h.x - 3, h.y + 8); c.quadraticCurveTo(h.x, h.y + 9, h.x + 3, h.y + 8); c.stroke();
  c.fillStyle = 'rgba(0,0,0,0.12)'; c.beginPath(); c.ellipse(h.x + 5, h.y + 4, 4, 7, 0, 0, 7); c.fill(); // jaw shadow
}
/** Paints a head from behind: neck, ears and a full head of hair with a little texture. */
function backHead(c: CanvasRenderingContext2D, h: P, skin: typeof SKIN[0], hair: string) {
  c.fillStyle = skin.dark; c.beginPath(); c.ellipse(h.x - 10.5, h.y + 1, 2.6, 4.2, 0, 0, 7); c.ellipse(h.x + 10.5, h.y + 1, 2.6, 4.2, 0, 0, 7); c.fill();
  const g = c.createRadialGradient(h.x - 4, h.y - 6, 2, h.x, h.y, 15);
  g.addColorStop(0, shade(hair, 0.25)); g.addColorStop(1, hair);
  c.fillStyle = g; c.beginPath(); c.ellipse(h.x, h.y - 1, 10.5, 13, 0, 0, 7); c.fill();
  c.fillStyle = skin.base; c.beginPath(); c.ellipse(h.x, h.y + 10, 7, 3.5, 0, 0, Math.PI); c.fill(); // nape
  c.strokeStyle = 'rgba(255,255,255,0.08)'; c.lineWidth = 1;
  for (let i = -3; i <= 3; i++) { c.beginPath(); c.moveTo(h.x + i * 2.4, h.y - 12); c.quadraticCurveTo(h.x + i * 3, h.y - 2, h.x + i * 2.6, h.y + 7); c.stroke(); }
}
/** A goalkeeper glove: a padded palm, four fingers, a thumb and a wrist strap. */
function glove(c: CanvasRenderingContext2D, wrist: P, hand: P, color: string) {
  const ang = Math.atan2(hand.y - wrist.y, hand.x - wrist.x);
  c.save(); c.translate(hand.x, hand.y); c.rotate(ang - Math.PI / 2);
  c.fillStyle = '#20242C'; c.beginPath(); c.roundRect(-6, -6, 12, 6, 2); c.fill(); // strap
  const g = c.createLinearGradient(-8, 0, 8, 0); g.addColorStop(0, shade(color, 0.3)); g.addColorStop(1, shade(color, -0.25));
  c.fillStyle = g;
  c.beginPath(); c.roundRect(-7.5, -1, 15, 10, 3); c.fill();
  for (let i = 0; i < 4; i++) { c.beginPath(); c.roundRect(-7.3 + i * 3.8, 7, 3.4, 8 - Math.abs(i - 1.5) * 1.1, 1.7); c.fill(); }
  c.beginPath(); c.ellipse(-8.5, 4, 2.6, 4.6, 0.5, 0, 7); c.fill();
  c.strokeStyle = 'rgba(0,0,0,0.25)'; c.lineWidth = 0.8; c.beginPath(); c.moveTo(-6, 7); c.lineTo(6, 7); c.stroke();
  c.restore();
}
function boot(c: CanvasRenderingContext2D, an: P, to: P, color = '#14161B') {
  limb(c, an, to, 4.6, 4.2, color, 0.35);
  c.strokeStyle = '#E8E3D8'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(an.x, an.y + 1); c.lineTo(to.x, to.y + 1); c.stroke(); // stripe
}
function shirtPattern(c: CanvasRenderingContext2D, team: Kit, x: number, y: number, w: number, h: number) {
  c.fillStyle = team.alt;
  if (team.pattern === 'stripes') for (let i = 1; i < 7; i += 2) c.fillRect(x + i * w / 7, y, w / 7, h);
  else if (team.pattern === 'hoops') for (let i = 1; i < 6; i += 2) c.fillRect(x, y + i * h / 6, w, h / 6);
  else if (team.pattern === 'halves') c.fillRect(x + w / 2, y, w / 2, h);
  else if (team.pattern === 'sash') { c.beginPath(); c.moveTo(x, y); c.lineTo(x + w * 0.3, y); c.lineTo(x + w, y + h * 0.8); c.lineTo(x + w, y + h); c.lineTo(x + w * 0.7, y + h); c.lineTo(x, y + h * 0.2); c.fill(); }
  else if (team.pattern === 'chevron') { c.beginPath(); c.moveTo(x, y + h * 0.15); c.lineTo(x + w / 2, y + h * 0.45); c.lineTo(x + w, y + h * 0.15); c.lineTo(x + w, y + h * 0.3); c.lineTo(x + w / 2, y + h * 0.6); c.lineTo(x, y + h * 0.3); c.fill(); }
  else c.fillRect(x, y, w, h * 0.06);
}
/** The torso as a tapered shirt: shoulders, lats, waist, hem; filled by fill(). */
function torsoPath(c: CanvasRenderingContext2D, p: Pose, hem: number) {
  const L = p.shL, R = p.shR;
  c.beginPath();
  c.moveTo(p.neck.x - 6, p.neck.y + 1);
  c.quadraticCurveTo(L.x + 4, L.y - 5, L.x - 2, L.y + 2);
  c.quadraticCurveTo(L.x + 1, (L.y + hem) / 2, p.hiL.x - 5, hem);
  c.lineTo(p.hiR.x + 5, hem);
  c.quadraticCurveTo(R.x - 1, (R.y + hem) / 2, R.x + 2, R.y + 2);
  c.quadraticCurveTo(R.x - 4, R.y - 5, p.neck.x + 6, p.neck.y + 1);
  c.closePath();
}
function torsoShade(c: CanvasRenderingContext2D, p: Pose, hem: number) {
  const g = c.createLinearGradient(p.shL.x - 4, 0, p.shR.x + 4, 0);
  g.addColorStop(0, 'rgba(255,255,255,0.14)'); g.addColorStop(0.4, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.38)');
  c.fillStyle = g; torsoPath(c, p, hem); c.fill();
  c.strokeStyle = 'rgba(0,0,0,0.16)'; c.lineWidth = 1.2; // cloth folds
  c.beginPath(); c.moveTo(p.shL.x + 8, hem - 6); c.quadraticCurveTo(p.neck.x - 2, hem - 16, p.shR.x - 10, hem - 3);
  c.moveTo(p.shL.x + 6, p.shL.y + 22); c.quadraticCurveTo(p.neck.x - 4, p.shL.y + 28, p.neck.x + 2, p.shL.y + 40); c.stroke();
}

/**
 * The goalkeeper, face on. (x, y) is the body point just above the pelvis, s the scale, rot the
 * dive's roll; dive 0..1 blends from the set stance to full stretch, high picks the jump.
 */
export function drawRealKeeper(c: CanvasRenderingContext2D, x: number, y: number, s: number, team: Kit, rot: number, dive: number, high: boolean, skinIdx = 1) {
  const skin = SKIN[skinIdx % SKIN.length], hair = HAIR[skinIdx % HAIR.length];
  let target = high ? KEEPER_HIGH : KEEPER_DIVE;
  if (!high && rot < 0) target = mirror(KEEPER_DIVE);
  const p = blend(KEEPER_SET, target, Math.max(0, Math.min(1, dive)));
  const jersey = team.gk, trim = shade(team.gk, 0.45);
  c.save(); c.translate(x, y); c.scale(s, s); c.translate(0, 5); c.rotate(rot);
  // legs: shorts over the thighs, then knee, sock and boot
  for (const side of ['L', 'R'] as const) {
    const hi = p[`hi${side}`], kn = p[`kn${side}`], an = p[`an${side}`], to = p[`to${side}`];
    muscle(c, hi, kn, 9.5, 10, 6.6, 0.35, skin.base);
    muscle(c, kn, an, 6.4, 7.2, 4.2, 0.3, shade(jersey, -0.15));          // long socks
    c.fillStyle = trim; const k2 = mix(kn, an, 0.08); c.beginPath(); c.arc(k2.x, k2.y, 6.4, 0, 7); c.fill();
    boot(c, an, to);
  }
  // shorts
  c.fillStyle = shade(jersey, -0.25);
  c.beginPath(); c.moveTo(p.hiL.x - 7, -6); c.lineTo(p.hiR.x + 7, -6);
  c.lineTo(mix(p.hiR, p.knR, 0.4).x + 9, mix(p.hiR, p.knR, 0.4).y); c.lineTo(1, 12);
  c.lineTo(mix(p.hiL, p.knL, 0.4).x - 9, mix(p.hiL, p.knL, 0.4).y); c.closePath(); c.fill();
  // arms behind the shirt's shoulders: long sleeves, then gloves
  for (const side of ['L', 'R'] as const) {
    const sh = p[`sh${side}`], el = p[`el${side}`], ha = p[`ha${side}`];
    muscle(c, sh, el, 7, 7.4, 5, 0.35, jersey);
    limb(c, el, mix(el, ha, 0.85), 5, 4.2, jersey);
    glove(c, el, ha, '#E9EEF2');
  }
  c.fillStyle = jersey; torsoPath(c, p, -2); c.fill();
  c.save(); torsoPath(c, p, -2); c.clip();
  c.fillStyle = trim; c.fillRect(p.shL.x - 4, p.shL.y + 6, p.shR.x - p.shL.x + 8, 3);         // chest band
  c.fillStyle = team.kit; c.beginPath(); c.roundRect(p.shL.x + 8, p.shL.y + 14, 8, 9, 2); c.fill(); // badge
  c.restore();
  torsoShade(c, p, -2);
  limb(c, p.neck, mix(p.neck, p.head, 0.4), 5.4, 5, skin.base);
  c.fillStyle = trim; c.beginPath(); c.ellipse(p.neck.x, p.neck.y + 1, 7, 2.4, 0, 0, 7); c.fill();  // collar
  faceHead(c, p.head, skin, hair);
  c.restore();
}

/**
 * The penalty taker, from behind. (x, y) is between the feet on the ground; s the scale. run is
 * seconds into the run-up (or 0), kick 0..1 the strike, lean -1..1 the hips' tell.
 */
export function drawRealTaker(c: CanvasRenderingContext2D, x: number, y: number, s: number, team: Kit, o: { run?: number; running?: boolean; kick?: number; lean?: number; number?: number; name?: string; skin?: number }) {
  const skin = SKIN[(o.skin ?? 0) % SKIN.length], hair = HAIR[(o.skin ?? 0) % HAIR.length];
  const p: Pose = JSON.parse(JSON.stringify(TAKER_STAND));
  if (o.running) { // stride: each foot in turn lifts behind, arms swing against it
    const ph = (o.run ?? 0) * 10;
    for (const [side, sg] of [['L', 1], ['R', -1]] as const) {
      const up = Math.max(0, Math.sin(ph) * sg);
      p[`kn${side}`].y -= up * 8; p[`an${side}`].y -= up * 30; p[`to${side}`].y -= up * 34;
      p[`an${side}`].x += up * 3 * sg; p[`to${side}`].x += up * 3 * sg;
      p[`ha${side}`].y += Math.sin(ph) * sg * 10; p[`el${side}`].x += -sg * Math.sin(ph) * 3;
    }
  }
  const k = o.kick ? Math.sin(Math.min(1, o.kick) * Math.PI) : 0;
  if (k) { // strike: right leg drives through, arms open for balance
    p.knR.y -= 14 * k; p.knR.x += 4 * k; p.anR.y -= 34 * k; p.anR.x += 14 * k; p.toR.y -= 34 * k; p.toR.x += 18 * k;
    p.haL.x -= 16 * k; p.haL.y -= 18 * k; p.elL.x -= 10 * k; p.haR.x += 10 * k; p.haR.y -= 8 * k;
  }
  const lean = (o.lean ?? 0) * 0.2;
  c.save(); c.translate(x, y); c.scale(s, s);
  c.fillStyle = 'rgba(0,0,0,0.32)'; c.beginPath(); c.ellipse(10, 0, 34, 8, -0.15, 0, 7); c.fill();
  c.translate(0, -88);
  const sock = team.alt === '#1B1B1B' || team.alt === '#F4F1E8' ? team.kit : team.alt;
  for (const side of ['L', 'R'] as const) {
    const hi = p[`hi${side}`], kn = p[`kn${side}`], an = p[`an${side}`], to = p[`to${side}`];
    muscle(c, hi, kn, 10, 10.5, 6.8, 0.3, skin.base);
    muscle(c, kn, an, 6.6, 8.2, 4.3, 0.32, skin.base);                     // calf, seen from behind
    limb(c, mix(kn, an, 0.42), an, 7.6, 4.6, sock);                         // socks to mid-calf
    c.fillStyle = shade(sock, 0.35); const t = mix(kn, an, 0.44); c.fillRect(t.x - 7.2, t.y - 1, 14.4, 2.2);
    boot(c, an, to);
  }
  c.rotate(lean);
  c.fillStyle = '#16171C'; // shorts
  c.beginPath(); c.moveTo(p.hiL.x - 9, -8); c.lineTo(p.hiR.x + 9, -8);
  c.lineTo(mix(p.hiR, p.knR, 0.38).x + 10, mix(p.hiR, p.knR, 0.38).y); c.lineTo(0, 13);
  c.lineTo(mix(p.hiL, p.knL, 0.38).x - 10, mix(p.hiL, p.knL, 0.38).y); c.closePath(); c.fill();
  c.fillStyle = 'rgba(255,255,255,0.08)'; c.fillRect(p.hiL.x - 8, -6, 6, 16);
  for (const side of ['L', 'R'] as const) {
    const sh = p[`sh${side}`], el = p[`el${side}`], ha = p[`ha${side}`];
    limb(c, sh, mix(sh, el, 0.5), 8.4, 7.4, team.kit);                       // short sleeve
    muscle(c, mix(sh, el, 0.45), el, 6.6, 6.8, 5, 0.4, skin.base);
    muscle(c, el, ha, 5, 5.3, 3.6, 0.35, skin.base);
    c.fillStyle = skin.dark; c.beginPath(); c.ellipse(ha.x, ha.y + 3, 4, 5, 0, 0, 7); c.fill(); // hand
  }
  c.fillStyle = team.kit; torsoPath(c, p, -4); c.fill();
  c.save(); torsoPath(c, p, -4); c.clip();
  shirtPattern(c, team, p.shL.x - 4, p.neck.y - 4, p.shR.x - p.shL.x + 8, 76);
  // name and number on the back, with a dark keyline so they read on any kit
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
  c.font = '700 8px "Trebuchet MS", system-ui, sans-serif'; c.lineWidth = 2.5; c.strokeStyle = 'rgba(15,15,20,0.85)'; c.fillStyle = '#F4F1E8';
  c.strokeText((o.name ?? 'VALE').toUpperCase(), 0, p.shL.y + 12); c.fillText((o.name ?? 'VALE').toUpperCase(), 0, p.shL.y + 12);
  c.font = '800 30px "Trebuchet MS", system-ui, sans-serif'; c.lineWidth = 4;
  c.strokeText(String(o.number ?? 9), 0, p.shL.y + 35); c.fillText(String(o.number ?? 9), 0, p.shL.y + 35);
  c.restore();
  torsoShade(c, p, -4);
  // shoulder blades under the cloth
  c.strokeStyle = 'rgba(0,0,0,0.12)'; c.lineWidth = 1.4;
  c.beginPath(); c.moveTo(p.shL.x + 8, p.shL.y + 8); c.quadraticCurveTo(p.shL.x + 14, p.shL.y + 18, p.shL.x + 9, p.shL.y + 26);
  c.moveTo(p.shR.x - 8, p.shR.y + 8); c.quadraticCurveTo(p.shR.x - 14, p.shR.y + 18, p.shR.x - 9, p.shR.y + 26); c.stroke();
  limb(c, p.neck, mix(p.neck, p.head, 0.45), 6, 5.6, skin.base);
  c.fillStyle = shade(team.kit, -0.3); c.beginPath(); c.ellipse(p.neck.x, p.neck.y + 1, 8, 2.6, 0, Math.PI, 0); c.fill(); // collar
  backHead(c, p.head, skin, hair);
  c.restore();
}
