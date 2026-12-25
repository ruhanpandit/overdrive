# Overdrive: architecture

## Stack
- TypeScript (strict), Vite, three.js, Vitest, Playwright. Install current stable versions and commit the lockfile.
- `WebGLRenderer` (WebGL 2), not `WebGPURenderer`. This gives the widest browser support and predictable headless testing.
- Plain DOM and CSS for menus and HUD. No React, no UI library, no physics engine, no state library.

**Why no physics engine:** tracks are defined by splines, so ground height, walls and progress can be computed directly. That removes tunnelling, snagging on mesh seams and WASM loading, and makes the game testable in Node.

## Layout
```
src/
  main.ts            boot, loop, wiring
  sim/               pure and deterministic
    car.ts           handling (from PHYSICS.md)
    track.ts         spline sampling, locate(), walls
    race.ts          grid, countdown, checkpoints, laps, ranking, collisions
    ai.ts            racing line, speed profile, driver
    rng.ts           seeded random
  data/              cars.ts, tracks.ts, tuning.ts
  input/             keyboard.ts, keys.ts, gamepad.ts, manager.ts
  render/            renderer.ts, post.ts, carView.ts, trackView.ts, scenery/, fx/, camera.ts
  audio/             engine.ts, sfx.ts, music.ts, scene.ts (cutscenes)
  ui/                router.ts, focus.ts, screens/, hud.ts, minimap.ts, styles.css
  save/              storage.ts (versioned, validated)
tools/               convert_assets.py, optimize.mjs, contact_sheet.py, trace_track.py
tests/               unit/, e2e/
```

## Core interfaces
```ts
interface CarInput { throttle: number; brake: number; steer: number; drift: boolean; boost: boolean } // 0..1, 0..1, -1..1
interface TrackDef { id: string; name: string; points: [x: number, z: number, y: number, width: number][]; theme: ThemeId; laps: number }
interface RaceState { phase: 'grid' | 'countdown' | 'racing' | 'finished'; time: number; cars: RaceCar[] }
interface InputSource { poll(dt: number): CarInput; menu(): MenuAction[]; kind: 'keyboard' | 'xbox' | 'playstation' | 'generic' }
```
The player, the AI and ghosts all produce `CarInput` or recorded transforms. The sim never knows which is which.

## Loop
Accumulator at 1/120 s, at most 12 steps per frame, then drop the remaining time. Pause when the tab is hidden. Store the previous and current transforms and interpolate for rendering, using shortest-arc interpolation for yaw.

## Track
`buildTrack()` in `PHYSICS.md` samples the closed spline every 2 m with position, tangent, width, grade and curvature. Everything derives from those samples: road mesh, edge strips, barriers, minimap, racing line, checkpoints, scenery placement and AI. Render geometry and collision can therefore never disagree.

- Car height comes from interpolating the sample height. Pitch follows the grade. Body roll and squat are visual only.
- Interpolate between samples for rendering. Snapping to the nearest sample causes visible jitter.
- Keep scenery at least 4 m outside the walls. Check every placement against **all** parts of the track, not only the nearest section.

## Input

### Keyboard
Use `event.code`. Ramp steering toward the target at 5/s and back to centre at 8/s. Clear all keys on `blur`. Call `preventDefault` on arrows, Space and every bound key. Bindings are in `src/input/keys.ts`, two keys per action, saved as `keys`. Menu keys are fixed. Full screen (`src/ui/fullscreen.ts`) needs a key press or click; Esc is locked to the game where the browser allows it, and elsewhere leaving full screen pauses the race.

### Controllers
Uses the Gamepad API. Xbox and DualSense both report the `standard` mapping in current Chrome, Edge and Safari. Firefox added DualSense mapping in version 153.

Standard indices: `0` A/Cross, `1` B/Circle, `2` X/Square, `3` Y/Triangle, `4` LB/L1, `5` RB/R1, `6` LT/L2, `7` RT/R2, `8` View/Create, `9` Menu/Options, `12-15` D-pad up/down/left/right, axis `0` left stick X, axis `1` left stick Y.

- Call `navigator.getGamepads()` every frame. In Chrome the objects are snapshots, so never cache them.
- A controller stays invisible to the page until a button is pressed. The start screen says "Press any button".
- Read triggers from `buttons[6|7].value`, not `.pressed`.
- Stick deadzone 0.12 rescaled to 0..1, then response curve `sign(x) * |x|^1.6`. Trigger deadzone 0.04.
- Detect PlayStation by `054c`, `DualSense` or `DualShock` in `id`. Detect Xbox by `045e`, `Xbox` or `XInput`. Otherwise show generic labels.
- If `mapping !== 'standard'`, offer the remap screen: "press the button for Accelerate", and so on. Save it by controller `id`.
- Menus are edge-triggered. Held directions repeat after 400 ms, then every 120 ms. A button that closed a menu must be released before it does anything in the race.
- Vibration: `vibrationActuator?.playEffect('dual-rumble', ...)`, feature-detected and with rejections caught. Firefox has no support. Use it for walls, drift and boost.
- Adaptive triggers and the DualSense speaker are not available through this API. Do not attempt them.

## Rendering
- ACES filmic tone mapping, sRGB output, half-float render targets.
- Post chain: render, bloom (`UnrealBloomPass`), output pass, antialiasing. Only surfaces with emissive intensity above 1 should bloom, so start with threshold 1.0, strength 0.5, radius 0.5.
- Windows are a shader or emissive texture on merged or instanced buildings, never one mesh per window.
- Neon lights are emissive geometry plus fake glow planes. Use at most 4 real lights per scene, and one shadow-casting light that follows the player.
- Road reflections: a cheap stretched glow under lights. Real planar reflection only on the car-select floor.
- Exponential fog matched to the horizon colour, hiding the far plane.
- Dispose geometry, materials and textures when changing tracks. Changing track 10 times must not grow `renderer.info.memory`.
- Handle WebGL context loss with a reload prompt, and missing WebGL 2 with a clear message.

### Cameras
Chase (default), far chase, hood. Chase sits 6.2 m behind and 2.3 m up, aimed 6 m ahead. Follow the velocity direction more than the car's heading so drifts show the side of the car. Smooth with `1 - exp(-k * dt)`, never a fixed per-frame lerp. Never let it pass through a building.

### Performance budgets (High, 1080p, mid-range laptop GPU)
| Item | Budget |
|---|---|
| Frame time | 16.6 ms |
| Draw calls | 250 |
| Triangles in view | 900k |
| Each car model | 40k triangles, 1.5 MB |
| Each track's scenery | 6 MB |
| Allocations in the sim step | none |

Quality levels change pixel ratio, bloom resolution, shadows, scenery density and draw distance. Auto starts at Medium and adjusts after sampling 3 s of frame times. Cap pixel ratio at 2.

## Saves
One `localStorage` key, `overdrive.v1`. Validate on load, fall back to defaults on any problem, and wrap all access in try/catch. Ghosts are stored at 15 Hz with quantised values, best lap per track only.

## Test hooks
Enabled in dev and with `?test=1`:
- URL parameters: `track`, `car`, `mode`, `autostart=1`, `bot=1`, `seed`, `quality`, `laps`
- `window.__overdrive`: `getState()`, `advance(seconds)` (steps the sim without waiting for real time), `setInput()`, `renderOnce()`, `info()` (draw calls, triangles, memory)

Headless browsers often use software rendering, which is very slow. In e2e tests use `advance()` and `renderOnce()` instead of waiting out a race in real time, and never treat headless frame rate as evidence of real performance.

## Hosting
Static `dist/` with relative asset paths (`base: './'`). Include a `netlify.toml` with the build command, publish folder and long-lived caching for hashed files. Do not deploy.

## Cutscenes
`transcript.txt` holds the words. `npm run script` (`tools/script.mjs`) copies them unchanged into `src/data/script.json`: lines, captions, name plates, briefings, radio calls, results and odds. A unit test fails if the two differ. `src/data/scenes.ts` holds the filming: for each shot a camera, place, people, cars and props in a short notation, plus pauses and sound cues, and `timing()` works out when everything happens from the length of the recordings. `render/cinema.ts` places everybody and moves the camera, `render/people.ts` builds the characters in code, `render/sets.ts` builds the rooms 400 m above the track, `render/props.ts` builds what is in them, and `render/fx/blast.ts` does explosions. All of it is made on demand and freed when a race starts. Rooms change the colour and direction of the existing lights rather than adding any, so no shader is rebuilt.
