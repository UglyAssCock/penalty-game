## Release Checklist: 0.1.0 (debug APK) -- mobile
Generated: 2026-12-18

Scope: `rigor: minimal`, `workflow: minimal`, `project.stage` unset. This release is a **debug APK and an offline web build** for testing. It is not a store release, so store and launch rows are listed as not applicable rather than ticked.

### Codebase Health
- Scanned: 9 source files (`src/`, `tools/`): 0 TODO, 0 FIXME, 0 HACK
- Test results: CI run 50319726804 (Automated Tests) passed: Vitest 11/11, Playwright 2/2 · locally `test-run.sh web` rule `web:pass`, 13 passed

### Build Verification
- [x] Clean build succeeds on all target platforms: web `npm run build` exit 0; Android `assembleDebug` BUILD SUCCESSFUL in CI run 50319726830
- [ ] No compiler warnings (zero-warning policy): NOT ASSESSED — the Gradle log was not read for warnings; `tsc --noEmit` is clean
- [x] All assets included and loading correctly: no network assets; the web build reloads offline (checked by turning the network off); the APK's contents are checked in CI from the next run on
- [x] Build size within budget: single-file web build 42 KB; APK artifact 12.7 MB (no budget set: `performance.*` unset)
- [ ] Build version number correctly set: NOT SET — `package.json` 0.0.0 and the Capacitor template's versionCode 1 / versionName 1.0
- [x] Build is reproducible from tagged commit: `npm ci` pins the lockfile; CI builds from each commit

### Quality Gates
- Open bugs (`production/qa/bugs/`): NOT ASSESSED — no bug records
- [ ] Zero open S1 (Critical) bugs: NOT ASSESSED — no bug records
- [ ] All critical path features tested and signed off by QA: NOT ASSESSED — `tests/smoke/critical-paths.md` exists, but no person has played it yet
- [ ] Performance within budgets: NOT ASSESSED — no budgets set; a fixed 60 Hz step, Canvas 2D
- [ ] No regression from previous build: first build
- [ ] Soak test passed: NOT ASSESSED — not run

### Content Complete
- [x] All placeholder assets replaced with final versions: every figure, crest, icon and splash is drawn in code (`src/figures.ts`, `tools/web/make-icons.mjs`); no placeholder files
- [x] All TODO/FIXME in content files resolved or documented: none found
- [ ] All player-facing text proofread: NOT ASSESSED
- [ ] All text localization-ready: NO — strings are inline in `src/main.ts` (English only, out of scope)
- [ ] Audio mix finalized and approved: NOT ASSESSED — Web Audio synth sounds, not heard by a person
- [ ] Credits complete and accurate: no credits screen

### Platform Requirements: Mobile
- [x] All required device permissions justified and documented: none requested beyond Capacitor's INTERNET default (unused by the game)
- [ ] Touch controls tested on multiple screen sizes: NOT ASSESSED — letterboxed portrait canvas checked at 432x768 and 540x960 in a desktop browser; no device play yet
- [ ] Background behavior correct (pause, resume, terminate): NOT ASSESSED — the fixed-step loop clamps a stall to 0.25 s; not tried on a device
- [x] Push notification permissions handled correctly: none used
- [x] In-app purchase flow tested: not applicable, no purchases
- [x] App size within store limits: 12.7 MB
- [ ] App store guidelines compliance, privacy policy, data safety labels: not applicable to a debug APK; needed before any Play Store release (no data is collected)
- [ ] Battery usage within acceptable range: NOT ASSESSED

### Certification: NOT ASSESSED — cert tier unknown
`platform.cert_tier` is unset. It has no mobile value, and this build is a sideloaded debug APK, so no tier was chosen for you. Set it with `/project-settings platform.cert_tier=none` for an internal build.

### Store / Distribution
Not applicable to a debug APK: no store page, rating, pricing or signing. A Play Store release needs a release keystore, an AAB and the store listing.

### Launch Readiness
Not applicable: no analytics, crash reporting or launch is planned for this build.

### Go / No-Go: NOT ASSESSED

**Rationale:** nothing known is blocking a debug build: it builds, the tests pass, and it plays offline. It is NOT ASSESSED rather than READY because no person has played it on a phone, there are no bug records, the cert tier is unset, and the version numbers are still the template's. Before any store release: a release keystore and signed AAB, a version scheme, a privacy policy, and a device playtest of all three difficulties.

**Sign-offs Required:**
- [ ] QA Lead
- [ ] Technical Director
- [ ] Producer
- [ ] Creative Director
