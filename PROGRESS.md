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

## Phase 4: look (passed)
Compared with `0001-0300.mkv`, `OVERDRIVE-RENDER.png` and the Instagram renders.
- Round 1 differences: window glow and haze too strong; dashes too thin; barriers lit from the inside. Fixed.
- Round 2 differences: edge strips bleached to cream (reference is orange); original windows blew out to white; HUD unreadable over bright towers. Fixed.
- Desert and Oval have no reference render, so they follow the same palette and materials.

## Phase 5: original assets (passed)
`npm run assets` is repeatable and writes `public/assets/manifest.json` (about 0.8 MB in total).

| Thing | Shipped | Source |
|---|---|---|
| Zenra | original, 6,420 tris | `ZENRAoverdrive.blend` |
| Quinque | original, 11,321 tris | `QUINQUE.blend`, without its backdrop |
| Retura-E | original, 7,433 tris | `RETURA-Eoverdrive-FIXED (1).blend`, nose and tail badges left out |
| Goliath | original body, 2,154 tris | `GOLIATH.blend`. The source has no wheels, lights or glass, so those are ours |
| City buildings | 6 originals plus shader towers | large `overdrivemap244.blend` |
| Spire, barrier, laser fence | original | `towerfergam`, `barrier_1`, `laserfence` |
| Desert, stadium, sky, road | procedural | no source models |
| Track layouts | tested layouts from PHYSICS.md | see below |

- **The two `overdrivemap244.blend` copies:** same circuit, road and barriers in both. The 99 MB copy adds city blocks, and three of its buildings (chevron tower, round tower, arch) exist nowhere else. So the lighter copy was used for the layout, and the larger one only for buildings.
- **Original city circuit:** a genuine closed loop, read from its own curve. Attempt 1, at true proportions (road 16 to 24 m wide): tightest corner 7 to 11 m radius, parallel sections 23 to 34 m apart. Attempt 2, enlarged up to 9x: 10 to 13 m and 54 to 55 m. The rules are 30 m and 60 m, so the tested layout stays.
- **Original oval:** `NascarTrack2.0.blend` is a plain oval, the same idea as the tested one. Not converted.
- **Left out:** `cybertruck.blend`, `Barrel_01_2k.fbx` (licence unknown), the arch (only one leaning leg; the game builds full arches).

## Phase 6: feel (passed)
- `tests/e2e/content.spec.ts` scripts a drift, a boost and a wall hit and checks smoke, skid marks, field of view, streaks and sparks. Screenshots looked at.
- Drift smoke was almost invisible at speed because it was left behind too fast. Fixed.
- After 12 track changes, geometries and textures are flat and one audio source (menu music) remains.
