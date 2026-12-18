// The game's types. Loose marks objects still typed field by field (typing still to do).

/** One tunable value from data/config.json. */
export interface Knob {
  value: number;
  min: number;
  max: number;
  step: number;
}

/** Live tuning values by name: tune.aimGain is CONFIG.aimGain.value. */
export type Tune = Record<string, number>;

/** A swipe in logical pixels: its start, its vector, its length, its speed and its bow. */
export interface Swipe {
  x0: number;
  y0: number;
  dx: number;
  dy: number;
  len: number;
  speed: number;
  bow: number;
}

/** A shot: goal point (u across, -1..1 post to post; v up, 0..1 ground to bar), power p and curve. */
export interface Shot {
  u: number;
  v: number;
  p: number;
  curve: number;
}

/** What a shot did. */
export type ShotResult = 'goal' | 'save' | 'post' | 'wide' | 'over';

/** Who leads a shootout once it is decided, or 'on'. */
export type ShootoutStatus = 'home' | 'away' | 'on';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Loose = any;
