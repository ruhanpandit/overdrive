# Overdrive

Browser arcade racer: neon synthwave city, low-poly supercars, keyboard and Xbox/PS5 controllers. Revives an unfinished 2021-22 Unity game by M.O.N.C.H. Studios, using its original Blender assets. Single player, static site, no backend.

The game is called **Overdrive**. Never write "Project Overdrive" in UI, metadata, code or docs. Some source files have that in their filename; leave those filenames alone.

## Read before working
- `SPEC.md`: what the game is, and the definition of done
- `ARCHITECTURE.md`: stack, module layout, interfaces, input, rendering
- `PHYSICS.md`: tested reference code for car handling, tracks and AI. Port it, don't redesign it
- `ASSETS.md`: source files, conversion pipeline, fallbacks
- `BUILD_PLAN.md`: ordered phases, each with a gate

After a context compaction, reread `PROGRESS.md`, then the current phase in `BUILD_PLAN.md`.

## Commands (create these)
- `npm run dev`: Vite dev server
- `npm run assets`: convert `assets-raw/` into `public/assets/`
- `npm test`: Vitest, headless simulation tests
- `npm run e2e`: Playwright, real browser flows and screenshots
- `npm run build`: typecheck and production build
- `npm run check`: test, build, e2e

## Rules
- `src/sim/` never imports three.js, the DOM, `Date.now` or `Math.random`. It must run in Node and be deterministic.
- Simulation runs at a fixed 120 Hz. Rendering interpolates between the last two sim states.
- Axes: metres, Y up, cars face +Z at yaw 0. Positive yaw turns LEFT. Positive steer turns RIGHT. When facing +Z, right is -X.
- Every asset has a procedural fallback. A missing or broken model must never stop the game from loading.
- `assets-raw/` is read-only and gitignored. Never run any `.exe` or `.dll` found in it.
- No runtime requests to other domains. Fonts, audio and models ship with the build.
- Look at screenshots yourself before calling anything visual done.
- Do not weaken a test or a gate to get past it. Record what failed in `PROGRESS.md`.
- Commit at the end of each phase. Do not push or deploy.
