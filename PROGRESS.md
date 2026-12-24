# Progress

## Phase 0: setup (passed)
- Node 24, npm 11, ffmpeg and Blender 5.3.1 found. `assets-raw/` inspected: reports in `tools/reports/`.
- `npm run check` = lint, unit tests, typecheck and build, Playwright.

## Phase 1: simulation (passed)
- `PHYSICS.md` ported to `src/sim/`. 34 Vitest tests cover all ten required checks.
- Every reference lap time is within 0.1 s of the table, before slope gravity.
- Balance check, 6 seeds per case: on Normal, a driver at 0.72 grip with no boost finishes 3rd to 5th and one at 0.85 wins. On Hard the 0.85 driver finishes 3rd to 5th.

## Phase 2: playable greybox (passed)
- `tests/e2e/driving.spec.ts`: a full lap from real key events and one from a mocked Xbox pad. Right steer lowers yaw and moves the car right of centre.

## Phase 3: full loop (passed)
- `tests/e2e/flow.spec.ts` and `saves.spec.ts`: keyboard-only and controller-only runs from menu to "race again", unplugging, remapping, persistence, corrupt and blocked storage.
- Bugs found by these tests and fixed: the press that wakes a controller was captured as the first remap button; music took 20 s to render through `OfflineAudioContext`, so it is now a plain DSP function in a worker (under 1 s).
