# Game Brief: Spot Kick

## In your words
Build a 2D mobile game that runs in the browser:
- Swipe to shoot
- Goalkeeper with 3 difficulty levels
- 5 kicks each, then sudden death
- Works offline, with original teams and art

Then wrap it as an Android app. Add a GitHub Actions workflow
that builds a debug APK and uploads it as an artifact.
Make it run on every push, and fix it until the build passes.
Don't ask me design questions. Choose sensible defaults.

After the first look: "Didn't like the screenshot you send"
After the second look: "Nah I don't like that. I want like a real keeper and player, not this childish"

**Pitch:** A thumb-sized penalty shootout: flick the ball past a keeper who reads your run-up, then dive the other way when it's your turn in goal — five each, then sudden death.

**Genre:** arcade sports (penalty shootout) *(inferred (strong))*

**Controls:** Shooting: swipe from the ball toward the goal — direction aims, swipe speed sets power, a sideways curve in the swipe bends the shot. Saving: swipe (or tap) left/right/up in the goal to dive. Desktop: drag with the mouse; arrow keys + Space as a keyboard fallback. *(provisional)*

**Question:** Does swipe-to-shoot against a keeper you can read feel good enough to want "one more shootout"? *(guessed)*

**Hooks:** The swipe itself is the shot (aim, power and curve in one gesture); and you also keep goal, reading the opponent's run-up tell before you dive. *(provisional)*

**Intent:** staged failure — no; payoff builds — sudden death *(provisional)*

## Look and references
- Look: a floodlit night stadium, close camera behind the taker with a big goal; the keeper and the taker are drawn as realistic athletes, not cartoons: adult proportions (about eight heads tall), shaded, tapered limbs with muscle shape, kit folds, a name and number on the taker's back, a keeper with a real face, long sleeves, fingered gloves and real set, dive and jump poses. Pitch in two greens striped, white chalk lines, a navy sky with four floodlight halos (the signature detail: they pulse on a goal). Gold #FFC94A for goals and the current turn, cyan for saves, steel for misses. Every figure drawn, no emoji; the ball has its panel pattern and true scale.
- References: none named; general arcade football mobile games for timing and swipe feel only. *(guessed)*
- View: 2D · Camera: static, behind the penalty taker looking at the goal, portrait phone layout (pseudo-3D scale on the ball as it travels). *(provisional)*

## First minute
Title screen with the floodlit goal; tap Play. Pick your team from 8 original clubs and a keeper difficulty (Easy / Normal / Hard; Normal is pre-selected). The first kick shows a hint arrow: "Swipe the ball toward the goal". The player swipes; the ball flies, the keeper dives, goal or save with a crowd roar and floodlight flash. Then the roles swap: "Your turn in goal — swipe to dive". The opponent's taker runs up, leaning slightly to the side he'll shoot (the tell on Easy and Normal). The player dives; a save pays off the hook. Scoreboard shows five dots per team.

## Challenge
Easy keeper guesses mostly at random and reacts slowly; you score ~80%. Normal reads hard, straight shots and reacts at mid speed (~65%). Hard reads your swipe direction early, reaches corners and only weak or perfectly placed curling shots beat him (~45%). The AI taker's accuracy and tells scale too: Hard takers hit corners and hide their lean. A lost shootout costs the match; a restart is one tap *(provisional)*.

## Core loop
- Shoot: swipe → ball flies → goal or save/miss.
- Save: read the run-up → swipe to dive → save or conceded.
- Alternate for five kicks each; the shootout ends early when one side cannot catch up.
- Level after five → sudden death rounds until one scores and the other doesn't → results → rematch or new team.

## Goal & fail state
- Win the shootout. Lose when the opponent is ahead after the regulation five or a sudden-death round. A session feels complete at the results screen.

## Features
- [x] Swipe to shoot: direction, power and curve from one gesture
- [x] Swipe/tap to dive as keeper
- [x] Keeper AI with Easy, Normal, Hard
- [x] AI penalty taker whose accuracy and tell scale with difficulty
- [x] 5 kicks each with early finish, then sudden death
- [x] 8 original teams with their own kits and crests
- [x] Title, team/difficulty select, pause, results, mute
- [x] Works offline (service worker + no network assets)
- [ ] Sound through Web Audio (kick, net, crowd, whistle)
- [x] Android app wrapper with a debug APK built by CI

## Your systems
- penalty shootout rules · in the slice
- goalkeeper difficulty · in the slice
- original teams · in the slice
- offline play · in the slice
- Android app · in the slice

## Keep
-

## Avoid
- Real teams, players, leagues, crests or kits
- Asking design questions: take sensible defaults
- Childish, chunky or cartoon figures: the keeper and player look real

## Out of scope
- Real teams, leagues and seasons: grow it
- A commentator: grow it
- Ranked online matches: needs a server
- A replay of a great goal: change it after play
- Play Store release signing (debug APK only)

## Build order
1. One shootout from title to results: shoot, save, 5 each + sudden death, keeper at 3 difficulties.
2. Teams and kits, sounds, offline service worker.
3. Android wrapper and CI debug APK.

---
**Kill condition:** if the swipe shot still feels random after two tuning rounds. *(guessed)*

**Who it's for / what they feel:** phone players with two minutes to spare; the tension of the last kick. *(guessed)*

**Games you love / don't:** none named.
