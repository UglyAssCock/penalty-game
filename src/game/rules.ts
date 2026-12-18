// The shootout's rules: pure functions with no browser in them, so Vitest runs them in Node.
import type { ShootoutStatus, Shot, ShotResult, Swipe, Tune } from './types';

/** x held between a and b. */
export const clamp = (x: number, a: number, b: number): number => Math.max(a, Math.min(b, x));
/** The point t of the way from a to b. */
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/** Who has won a shootout: 'home', 'away' or 'on'. Home kicks first; arrays of scored-or-not. */
export function shootoutStatus(home: boolean[], away: boolean[], n: number): ShootoutStatus {
  const hs = home.filter(Boolean).length, as = away.filter(Boolean).length;
  if (home.length <= n && away.length <= n) { // regulation: decided when one side cannot catch up
    if (hs > as + (n - away.length)) return 'home';
    if (as > hs + (n - home.length)) return 'away';
    return 'on';
  }
  if (home.length === away.length && hs !== as) return hs > as ? 'home' : 'away'; // sudden death round
  return 'on';
}

/** A swipe becomes a shot; null when it is too small or not toward the goal. */
export function shotFromSwipe(sw: Swipe, tune: Tune): Shot | null {
  if (sw.len < tune.minSwipe || -sw.dy < tune.minSwipe * 0.5) return null;
  const u = (sw.dx / -sw.dy) * tune.aimGain;
  const p = clamp((sw.speed - tune.swipeSlow) / (tune.swipeFast - tune.swipeSlow), 0, 1.5);
  let v = clamp((-sw.dy - tune.minSwipe) / tune.heightLen, 0, 1.4) * 0.95;
  v += Math.max(0, p - 1) * tune.overpowerLift;
  return { u, v, p, curve: sw.bow * tune.curveGain };
}

/** What a shot at goal point (u, v) does against a keeper body at (kx, ky) px with reach r px. */
export function judgeShot(u: number, v: number, kx: number, ky: number, r: number): ShotResult {
  const inside = Math.abs(u) < 0.95 && v < 0.95;
  if (inside) return Math.hypot(u * 150 - kx, v * 100 - ky) <= r ? 'save' : 'goal';
  if (Math.abs(u) <= 1.06 && v <= 1.06) return 'post';
  return v > 1.06 ? 'over' : 'wide';
}

/** Seconds a shot of power p takes to the goal line. */
export function flightTime(p: number, tune: Tune): number {
  return lerp(tune.flightSlow, tune.flightFast, clamp(p, 0, 1));
}
