# Overdrive: build plan

Work through the phases in order without stopping for approval. The game must stay playable from Phase 2 onward. If a phase's gate fails, fix it before moving on. If something outside your control blocks a gate, use the documented fallback, write it down and continue.

Keep `PROGRESS.md` current: phase, gates passed with evidence, decisions, open problems.

## Phase 0: setup
- Read all the docs. List what is in `assets-raw/`, and check for Blender, ffmpeg and Node.
- Scaffold the project, scripts, lint, tests and gitignore.
- **Gate:** `npm run check` passes with one trivial unit test and one e2e test.

## Phase 1: simulation
- Port `PHYSICS.md` to TypeScript. Add race logic, ranking, collisions, AI and seeded randomness.
- **Gate:** all tests listed in `PHYSICS.md` pass in Node, including full six-car races on all tracks.

## Phase 2: playable greybox
- Road mesh, fallback car, chase camera, keyboard and controller input, basic HUD.
- **Gate:** e2e drives one lap with keyboard input and one with a mocked controller. Screenshots show the car on the road, facing forward. Pressing right turns right on screen.

## Phase 3: full game loop
- Every screen in the spec, focus navigation, pause, results, Time Trial with ghost, saves, settings.
- **Gate:** definition of done items 2, 3 and 8.

## Phase 4: look
- Lighting, bloom, fog, window shader, road, sky and scenery for all three tracks, using procedural fallbacks.
- **Gate:** put a screenshot of each track beside the reference renders. List the three biggest differences, fix them, then repeat once.

## Phase 5: original assets
- Run the conversion pipeline. Swap in one car at a time, then buildings and props, then try the original track layouts.
- **Gate:** definition of done items 4 and 6. Each model is checked in a screenshot. Load size is within budget.

## Phase 6: feel
- Speed effects, drift smoke, skid marks, vibration, all audio, countdown, camera polish.
- **Gate:** a scripted drift, boost and wall hit each show the right effects in screenshots. Audio nodes are cleaned up between races.

## Phase 7: finish
- Performance pass against the budgets, memory check across 10 track changes, error handling, README.
- If subagents are available, have a fresh one test the build against section 9 of `SPEC.md` without seeing your notes. Fix what it finds.
- **Gate:** every item in the definition of done, with evidence in `PROGRESS.md`.

## If time or context runs short
Cut in this order: original track layouts, hood camera, music variation per track, ghost, light streaks. Never cut handling, controller support, the three tracks or the tests.

## Common failures to check for
- Steering inverted, or cars driving backwards because the model faces the wrong way
- Camera jitter from rendering raw sim states instead of interpolating
- Crossing the start line at the beginning counting as a finished lap (cars start behind the line)
- Progress jumping when the sample index wraps from the last sample to zero
- Whole-screen haze from bloom applied to non-emissive surfaces
- Scenery sitting on the road where another part of the track passes nearby
- Menu confirm also triggering drift on the first race frame
- Audio blocked because it started before a user gesture

## Final report
Say what works, what used a fallback, which layouts and models are original, what could not be verified (real controllers, real GPU frame rate, how it feels to a person), and how to run it.
