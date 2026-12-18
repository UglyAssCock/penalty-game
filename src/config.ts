// Every tuning value, from data/config.json: each with value, min, max and step.
// The tweak panel is on the dev server only: no build has it.
import data from '../data/config.json';
import type { Knob, Tune } from './game/types';

/** The data file as the game reads it; the tweak panel writes into these same objects. */
export const CONFIG = data as unknown as Record<string, Knob> & { seed: number };
(window as unknown as { CONFIG: typeof CONFIG }).CONFIG = CONFIG;

/** Live reads: tune.aimGain is CONFIG.aimGain.value at the moment it is read. */
export const tune: Tune = new Proxy({} as Tune, { get: (_, k: string) => CONFIG[k].value });

if (import.meta.env.DEV) await import('./dev/tune');
