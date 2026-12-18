// Vitest: the shootout's rules in src/game/, run in Node with no browser.
import { describe, expect, it } from 'vitest';
import config from '../../data/config.json';
import { flightTime, judgeShot, shootoutStatus, shotFromSwipe } from '../../src/game/rules';
import type { Swipe, Tune } from '../../src/game/types';

const tune: Tune = Object.fromEntries(
  Object.entries(config).filter(([, v]) => typeof v === 'object').map(([k, v]) => [k, (v as { value: number }).value]),
);
const N = tune.kicksEach;
const G = true, M = false;
const swipe = (dx: number, dy: number, speed: number, bow = 0): Swipe => ({ x0: 270, y0: 800, dx, dy, len: Math.hypot(dx, dy), speed, bow });

describe('shootoutStatus', () => {
  it('stays on while both sides can still catch up', () => {
    expect(shootoutStatus([G, G], [M], N)).toBe('on');
  });
  it('ends early when the trailing side cannot catch up in regulation', () => {
    // home 3 of 3, away 0 of 3: away has 2 left, cannot reach 3
    expect(shootoutStatus([G, G, G], [M, M, M], N)).toBe('home');
    expect(shootoutStatus([M, M, M, M], [G, G, G], N)).toBe('away');
  });
  it('goes to sudden death when level after the regulation kicks', () => {
    const level = Array(N).fill(G);
    expect(shootoutStatus(level, level, N)).toBe('on');
  });
  it('decides a sudden-death round only once both have kicked', () => {
    const level = Array(N).fill(G);
    expect(shootoutStatus([...level, G], level, N)).toBe('on');
    expect(shootoutStatus([...level, G], [...level, M], N)).toBe('home');
    expect(shootoutStatus([...level, M], [...level, G], N)).toBe('away');
    expect(shootoutStatus([...level, G], [...level, G], N)).toBe('on');
  });
});

describe('shotFromSwipe', () => {
  it('ignores a swipe shorter than the minimum, or one away from the goal', () => {
    expect(shotFromSwipe(swipe(0, -(tune.minSwipe - 1), 1000), tune)).toBeNull();
    expect(shotFromSwipe(swipe(0, 200, 1000), tune)).toBeNull();
  });
  it('aims by the swipe angle: straight up is the middle, sideways is a side', () => {
    expect(shotFromSwipe(swipe(0, -300, 1000), tune)!.u).toBe(0);
    expect(shotFromSwipe(swipe(100, -300, 1000), tune)!.u).toBeCloseTo((100 / 300) * tune.aimGain, 9);
    expect(shotFromSwipe(swipe(-100, -300, 1000), tune)!.u).toBeLessThan(0);
  });
  it('rises over the bar when swiped faster than full power', () => {
    const fast = shotFromSwipe(swipe(0, -200, tune.swipeFast * 1.4), tune)!;
    const fine = shotFromSwipe(swipe(0, -200, tune.swipeFast * 0.9), tune)!;
    expect(fine.v).toBeLessThan(1);
    expect(fast.v).toBeGreaterThan(1);
  });
  it('turns the bow of the swipe into curve', () => {
    expect(shotFromSwipe(swipe(0, -300, 1000, 0.1), tune)!.curve).toBeCloseTo(0.1 * tune.curveGain, 9);
  });
});

describe('judgeShot', () => {
  it('is a goal past the keeper, a save within his reach', () => {
    expect(judgeShot(0.8, 0.3, 0, 40, 50)).toBe('goal');
    expect(judgeShot(0.1, 0.4, 0, 40, 50)).toBe('save');
  });
  it('hits the woodwork on the post line, misses beyond it', () => {
    expect(judgeShot(1.0, 0.5, 0, 40, 50)).toBe('post');
    expect(judgeShot(1.2, 0.5, 0, 40, 50)).toBe('wide');
    expect(judgeShot(0.2, 1.2, 0, 40, 50)).toBe('over');
  });
});

describe('flightTime', () => {
  it('is quicker for a harder shot, within the configured range', () => {
    expect(flightTime(0, tune)).toBeCloseTo(tune.flightSlow, 9);
    expect(flightTime(1, tune)).toBeCloseTo(tune.flightFast, 9);
    expect(flightTime(2, tune)).toBeCloseTo(tune.flightFast, 9);
  });
});
