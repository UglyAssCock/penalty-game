// PROTOTYPE - NOT FOR PRODUCTION
// Question: Does swipe-to-shoot against a keeper you can read feel good enough to want one more shootout?
// Date: 2026-12-18
// Every tuning value lives here, each with value, min, max and step. The game reads them live
// through tune.<name> (index.html); the tweak panel, an add-on, writes them back here.
window.CONFIG = {
  seed: 1, // every gameplay random call reads rng(), seeded from this (or ?seed= in the address)
  volume: { value: 0.5, min: 0, max: 1, step: 0.05 },

  // ---- Shootout rules
  kicksEach: { value: 5, min: 1, max: 10, step: 1 },            // regulation kicks per team
  resultPause: { value: 1.4, min: 0.4, max: 3, step: 0.1 },     // s a GOAL/SAVED banner holds
  runup: { value: 1.2, min: 0.5, max: 2.5, step: 0.05 },        // s of the AI taker's run-up

  // ---- Swipe shot (logical px, 540 x 960 screen)
  minSwipe: { value: 40, min: 10, max: 120, step: 5 },          // px: shorter is ignored
  aimGain: { value: 1.9, min: 0.8, max: 3, step: 0.05 },        // swipe sideways/upwards ratio to goal width
  heightLen: { value: 300, min: 120, max: 600, step: 10 },      // px of swipe length for a crossbar-high shot
  swipeSlow: { value: 350, min: 50, max: 1000, step: 10 },      // px/s: the weakest shot
  swipeFast: { value: 2300, min: 800, max: 5000, step: 50 },    // px/s: full power; faster than this rises over
  overpowerLift: { value: 1.6, min: 0, max: 4, step: 0.1 },     // goal heights gained per unit of power past full
  curveGain: { value: 1.2, min: 0, max: 3, step: 0.05 },        // how far a bowed swipe bends the ball's path
  spread: { value: 0.04, min: 0, max: 0.3, step: 0.01 },        // goal-widths of random spread on any shot
  powerSpread: { value: 0.3, min: 0, max: 1, step: 0.02 },      // extra spread per unit of power past 0.8
  flightSlow: { value: 0.9, min: 0.4, max: 1.5, step: 0.02 },   // s to the goal line at the weakest
  flightFast: { value: 0.36, min: 0.2, max: 0.8, step: 0.02 },  // s to the goal line at full power
  keyCharge: { value: 1.1, min: 0.3, max: 3, step: 0.05 },      // s holding Space to reach full power (keys)

  // ---- AI keeper, by difficulty (Easy / Normal / Hard)
  readEasy: { value: 0.2, min: 0, max: 1, step: 0.05 },         // chance he reads your shot at the kick
  readNormal: { value: 0.42, min: 0, max: 1, step: 0.05 },
  readHard: { value: 0.62, min: 0, max: 1, step: 0.05 },
  reactEasy: { value: 0.3, min: 0, max: 1, step: 0.01 },        // s before he moves
  reactNormal: { value: 0.2, min: 0, max: 1, step: 0.01 },
  reactHard: { value: 0.12, min: 0, max: 1, step: 0.01 },
  diveEasy: { value: 270, min: 100, max: 700, step: 10 },       // px/s dive speed in the goal
  diveNormal: { value: 330, min: 100, max: 700, step: 10 },
  diveHard: { value: 390, min: 100, max: 700, step: 10 },
  reachEasy: { value: 46, min: 20, max: 100, step: 1 },         // px from body to fingertips
  reachNormal: { value: 52, min: 20, max: 100, step: 1 },
  reachHard: { value: 58, min: 20, max: 100, step: 1 },
  lateRead: { value: 0.45, min: 0.1, max: 1.5, step: 0.05 },    // s after the kick a guessing keeper sees the truth
  lateSpeed: { value: 0.55, min: 0, max: 1, step: 0.05 },       // his dive speed share after a late read

  // ---- AI taker, by difficulty
  tellEasy: { value: 0.92, min: 0.5, max: 1, step: 0.01 },      // chance his lean shows the true side
  tellNormal: { value: 0.75, min: 0.5, max: 1, step: 0.01 },
  tellHard: { value: 0.58, min: 0.5, max: 1, step: 0.01 },
  leanEasy: { value: 1, min: 0, max: 1, step: 0.05 },           // how big the lean is
  leanNormal: { value: 0.7, min: 0, max: 1, step: 0.05 },
  leanHard: { value: 0.4, min: 0, max: 1, step: 0.05 },
  missEasy: { value: 0.16, min: 0, max: 0.6, step: 0.01 },      // chance his shot goes wide or over
  missNormal: { value: 0.1, min: 0, max: 0.6, step: 0.01 },
  missHard: { value: 0.05, min: 0, max: 0.6, step: 0.01 },
  cornerEasy: { value: 0.45, min: 0, max: 0.95, step: 0.05 },   // how far into the corner he aims (of goal half-width)
  cornerNormal: { value: 0.6, min: 0, max: 0.95, step: 0.05 },
  cornerHard: { value: 0.75, min: 0, max: 0.95, step: 0.05 },
  shotEasy: { value: 0.72, min: 0.25, max: 1.2, step: 0.02 },   // s his shot takes to the line
  shotNormal: { value: 0.6, min: 0.25, max: 1.2, step: 0.02 },
  shotHard: { value: 0.5, min: 0.25, max: 1.2, step: 0.02 },
  switchNormal: { value: 0.35, min: 0, max: 1, step: 0.05 },    // chance he switches side when you dive early
  switchHard: { value: 0.65, min: 0, max: 1, step: 0.05 },
  earlyDive: { value: 0.15, min: 0, max: 0.6, step: 0.01 },     // s before the kick that counts as diving early

  // ---- You in goal
  playerDive: { value: 360, min: 100, max: 700, step: 10 },     // px/s
  playerReach: { value: 56, min: 20, max: 100, step: 1 },       // px
};
