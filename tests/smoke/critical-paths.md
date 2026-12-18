# Smoke Test: Critical Paths

**Purpose**: Run these 10-15 checks in under 15 minutes before any QA hand-off.
**Run via**: `/smoke-check` (which reads this file)
**Update**: Add new entries when new core systems are implemented.

## Core Stability (always run)

1. Game launches to main menu without crash
2. New game / session can be started from the main menu
3. Main menu responds to all inputs without freezing

## Core Mechanic (update per sprint)

<!-- Add the primary mechanic for each sprint here as it is implemented -->
<!-- Example: "Player can move, jump, and the camera follows correctly" -->
4. A swipe from the ball toward the goal shoots: direction aims, speed is power, a bowed swipe curls
4a. In goal, a swipe or tap dives the keeper; the AI taker's lean is visible in the run-up
4b. Five kicks each with an early finish, then sudden death, then the results screen with Rematch
4c. Easy, Normal and Hard keepers feel different within one shootout each

## Data Integrity

5. No save system (out of scope): mute and difficulty reset on reload
6. Offline: the web build reloads with the network off; the APK runs in airplane mode

## Performance

7. No visible frame rate drops on target hardware (60fps target)
8. No memory growth over 5 minutes of play (once core loop is implemented)
