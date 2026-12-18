# The values' notes

What `prototypes/spot-kick/config.js` said beside its values, kept here because `data/config.json`
holds no comments. The values themselves are in `data/config.json`.

- `seed`: every gameplay random call reads rng(), seeded from this (or ?seed= in the address)

---- Shootout rules
- `kicksEach`: regulation kicks per team
- `resultPause`: s a GOAL/SAVED banner holds
- `runup`: s of the AI taker's run-up

---- Swipe shot (logical px, 540 x 960 screen)
- `minSwipe`: px: shorter is ignored
- `aimGain`: swipe sideways/upwards ratio to goal width
- `heightLen`: px of swipe length for a crossbar-high shot
- `swipeSlow`: px/s: the weakest shot
- `swipeFast`: px/s: full power; faster than this rises over
- `overpowerLift`: goal heights gained per unit of power past full
- `curveGain`: how far a bowed swipe bends the ball's path
- `spread`: goal-widths of random spread on any shot
- `powerSpread`: extra spread per unit of power past 0.8
- `flightSlow`: s to the goal line at the weakest
- `flightFast`: s to the goal line at full power
- `keyCharge`: s holding Space to reach full power (keys)

---- AI keeper, by difficulty (Easy / Normal / Hard)
- `readEasy`: chance he reads your shot at the kick
- `reactEasy`: s before he moves
- `diveEasy`: px/s dive speed in the goal
- `reachEasy`: px from body to fingertips
- `lateRead`: s after the kick a guessing keeper sees the truth
- `lateSpeed`: his dive speed share after a late read

---- AI taker, by difficulty
- `tellEasy`: chance his lean shows the true side
- `leanEasy`: how big the lean is
- `missEasy`: chance his shot goes wide or over
- `cornerEasy`: how far into the corner he aims (of goal half-width)
- `shotEasy`: s his shot takes to the line
- `switchNormal`: chance he switches side when you dive early
- `earlyDive`: s before the kick that counts as diving early

---- You in goal
- `playerDive`: px/s
- `playerReach`: px
