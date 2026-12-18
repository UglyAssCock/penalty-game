// Draws Spot Kick's launcher icons, splash screens and web-app icons in a headless browser and
// writes them as PNGs at every size the Android project and the web manifest use.
// Run: node tools/web/make-icons.mjs   (needs a Chromium that Playwright can launch)
import { chromium } from '@playwright/test';
import { readFileSync, readdirSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const RES = 'android/app/src/main/res';
/** Width and height of a PNG, read from its header. */
const size = f => { const b = readFileSync(f); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };

// One drawing function for every picture: kind is icon, round, foreground or splash.
const DRAW = `
function draw(kind, w, h) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  const s = Math.min(w, h);
  if (kind !== 'foreground') {
    const bg = g.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, '#081024'); bg.addColorStop(1, '#14284A');
    g.fillStyle = bg;
    if (kind === 'round') { g.beginPath(); g.arc(w / 2, h / 2, s / 2, 0, 7); g.fill(); } else g.fillRect(0, 0, w, h);
    const halo = g.createRadialGradient(w / 2, h * 0.38, 0, w / 2, h * 0.38, s * 0.6);
    halo.addColorStop(0, 'rgba(255,201,74,0.35)'); halo.addColorStop(1, 'rgba(255,201,74,0)');
    g.fillStyle = halo; g.fillRect(0, 0, w, h);
  }
  const k = kind === 'foreground' ? 0.62 : kind === 'splash' ? 0.42 : 0.8; // adaptive icons keep a safe zone
  const u = s * k, cx = w / 2, cy = kind === 'splash' ? h * 0.42 : h / 2;
  // the goal frame and its net
  const gw = u * 0.9, gh = u * 0.36, gx = cx - gw / 2, gy = cy - u * 0.32;
  g.strokeStyle = 'rgba(174,184,196,0.55)'; g.lineWidth = Math.max(1, u * 0.008);
  for (let i = 1; i < 10; i++) { g.beginPath(); g.moveTo(gx + i * gw / 10, gy); g.lineTo(gx + i * gw / 10, gy + gh); g.stroke(); }
  for (let j = 1; j < 4; j++) { g.beginPath(); g.moveTo(gx, gy + j * gh / 4); g.lineTo(gx + gw, gy + j * gh / 4); g.stroke(); }
  g.strokeStyle = '#F4F1E8'; g.lineWidth = u * 0.045; g.lineJoin = 'round';
  g.beginPath(); g.moveTo(gx, gy + gh); g.lineTo(gx, gy); g.lineTo(gx + gw, gy); g.lineTo(gx + gw, gy + gh); g.stroke();
  // the ball, with its panels, flying into the top corner
  const bx = cx + u * 0.18, by = cy + u * 0.2, r = u * 0.26;
  g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.ellipse(bx, by + r * 1.05, r * 0.9, r * 0.2, 0, 0, 7); g.fill();
  const bg2 = g.createRadialGradient(bx - r * 0.35, by - r * 0.35, r * 0.1, bx, by, r);
  bg2.addColorStop(0, '#FFFFFF'); bg2.addColorStop(1, '#C9CED6');
  g.fillStyle = bg2; g.beginPath(); g.arc(bx, by, r, 0, 7); g.fill();
  g.save(); g.clip(); g.fillStyle = '#1F2533';
  const pent = (x, y, rad, a) => { g.beginPath(); for (let i = 0; i < 5; i++) { const t = a + i * 1.2566; g.lineTo(x + Math.cos(t) * rad, y + Math.sin(t) * rad); } g.fill(); };
  pent(bx, by, r * 0.36, -1.57); for (let i = 0; i < 5; i++) { const a = -1.57 + i * 1.2566 + 0.63; pent(bx + Math.cos(a) * r * 0.95, by + Math.sin(a) * r * 0.95, r * 0.3, a); }
  g.restore(); g.strokeStyle = '#1F2533'; g.lineWidth = r * 0.07; g.beginPath(); g.arc(bx, by, r, 0, 7); g.stroke();
  // a gold swoosh behind it: the shot
  g.strokeStyle = '#FFC94A'; g.lineWidth = u * 0.05; g.lineCap = 'round';
  g.beginPath(); g.moveTo(cx - u * 0.42, cy + u * 0.42); g.quadraticCurveTo(cx - u * 0.2, cy + u * 0.36, bx - r * 1.1, by + r * 0.2); g.stroke();
  if (kind === 'splash') {
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '800 ' + Math.round(s * 0.11) + 'px "Trebuchet MS", sans-serif';
    g.fillStyle = '#F4F1E8'; g.fillText('SPOT', cx, h * 0.68); g.fillStyle = '#FFC94A'; g.fillText('KICK', cx, h * 0.68 + s * 0.12);
  }
  return c.toDataURL('image/png').split(',')[1];
}`;

const jobs = [];
for (const dir of readdirSync(RES)) {
  for (const f of readdirSync(join(RES, dir))) {
    if (!f.endsWith('.png')) continue;
    const kind = f === 'splash.png' ? 'splash' : f.includes('foreground') ? 'foreground' : f.includes('round') ? 'round' : 'icon';
    const path = join(RES, dir, f), [w, h] = size(path);
    jobs.push({ path, kind, w, h });
  }
}
mkdirSync('assets/icons', { recursive: true });
for (const n of [192, 512]) jobs.push({ path: `assets/icons/icon-${n}.png`, kind: 'icon', w: n, h: n });
jobs.push({ path: 'assets/icons/maskable-512.png', kind: 'icon', w: 512, h: 512 });

const browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
const page = await browser.newPage();
await page.setContent('<html><body></body></html>');
await page.addScriptTag({ content: DRAW });
for (const j of jobs) {
  const b64 = await page.evaluate(([k, w, h]) => window.draw(k, w, h), [j.kind, j.w, j.h]);
  writeFileSync(j.path, Buffer.from(b64, 'base64'));
  console.log('wrote', j.path, j.kind, `${j.w}x${j.h}`, statSync(j.path).size);
}
await browser.close();
