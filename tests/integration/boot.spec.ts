// Playwright: the single-file build opened from disk, driven through the
// game-state hook (src/hook.ts). npm run smoke runs only the @boot test.
import { expect, test, type Page } from '@playwright/test';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const build = (query: string): string => `${pathToFileURL(resolve('dist-single/index.html')).href}?${query}`;

/** Opens the build and collects every page error and console error. */
async function open(page: Page, query: string): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(build(query));
  await expect.poll(() => page.evaluate(() => typeof window.game?.step)).toBe('function');
  return errors;
}

test('boots to the title screen with no errors @boot', async ({ page }) => {
  const errors = await open(page, 'manual=1');
  expect(await page.evaluate(() => window.game!.scene)).toBe('title');
  const size = await page.locator('#game').boundingBox();
  expect(size && size.width > 0 && size.height > 0).toBe(true);
  expect(errors).toEqual([]);
});

test('title to kick-off, a keyboard shot and a dive; the same seed repeats it exactly', async ({ page }) => {
  async function run(): Promise<{ scene: string; home: boolean[]; away: boolean[]; events: unknown[] }> {
    const errors = await open(page, 'manual=1&seed=7');
    const out = await page.evaluate(() => {
      const g = window.game!;
      const s = () => g.state as { home: boolean[]; away: boolean[]; phase: string };
      g.press('Enter'); g.step();             // title -> club select
      g.press('Enter'); g.step();             // select -> play
      g.press('Space'); g.hold('Space', true); g.step(40); g.hold('Space', false); // charge and shoot
      g.step(240);                            // the flight, the banner, the next run-up begins
      g.press('ArrowLeft'); g.step(240);      // dive left; the AI's shot and its banner
      return { scene: g.scene, home: s().home, away: s().away, events: (g.events ?? []).slice() };
    });
    expect(errors).toEqual([]);
    return out;
  }
  const first = await run();
  expect(first.scene).toBe('play');
  expect(first.home.length).toBe(1);
  expect(first.away.length).toBe(1);
  expect(await run()).toEqual(first);
});
