# Progress

## Phase 0: setup (passed)
- Node 24, npm 11, ffmpeg and Blender 5.3.1 found. `assets-raw/` inspected: reports in `tools/reports/`.
- `npm run check` = lint, unit tests, typecheck and build, Playwright.

## Phase 1: simulation (passed)
- `PHYSICS.md` ported to `src/sim/`. 34 Vitest tests cover all ten required checks.
- Every reference lap time is within 0.1 s of the table, before slope gravity.
- Balance check, 6 seeds per case: on Normal, a driver at 0.72 grip with no boost finishes 3rd to 5th and one at 0.85 wins. On Hard the 0.85 driver finishes 3rd to 5th.
