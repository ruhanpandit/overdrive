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

## Changes after the player's first session (passed)
Asked for by the player. `SPEC.md` and `PHYSICS.md` were edited to match.
- **Collisions:** the two-circle contact in `PHYSICS.md` left gaps at the waist and corners, so racing cars overlapped by up to 1.12 m. Cars are now oriented boxes sized from the converted models, against each other and the walls. Worst overlap in full races is 0.002 m (`tests/unit/contact.test.ts`).
- **Damage:** Off, Light (default) or Realistic, for every car. Front, rear, left and right are tracked separately and cost top speed, acceleration and grip. Realistic adds a steering pull. Bodywork crumples, lights go out, a wrecked nose smokes, and the HUD shows the four zones. A wrecked car keeps at least 70% of its top speed, so a race can always be finished. Time Trial has none, so best laps stay comparable.
- **Rival strength:** 0 to 100 in steps of 5, default 50. The old Easy, Normal and Hard are 25, 50 and 75, and old saves are converted. Mean lap time falls at every step of 25 on every track.
- Realistic races at 50 and 100 finish on all three tracks with no car stuck (`tests/unit/damage.test.ts`).
- The first version of the box collisions raised allocations to 385 bytes per step. Passing the size object instead of two numbers brought it back to 97 (limit 150).

## Phase 7: finish (11 of 12 items passed; item 9 only partly)
Definition of done, `SPEC.md` section 9:

| # | Evidence |
|---|---|
| 1 | Fresh `git clone`, `npm install`, `npm run check`: exit 0, 52 unit and 29 browser tests |
| 2, 3 | `flow.spec.ts`: menu to "race again", once with keyboard only and once with a mocked pad only |
| 4 | `content.spec.ts`: all tracks and cars |
| 5 | `sim.test.ts`: three clean laps on every track in every car |
| 6 | Production build with `assets/models` deleted: raced to the results screen, no console output |
| 7 | Browser tests fail on any console message. A real-time three-lap race was also silent |
| 8 | `saves.spec.ts`: reload, corrupt, hostile and blocked storage |
| 9 | Whole build is 1.9 MB. At most 132 draw calls and 357k triangles. **Frame time met only while the laptop is cool**, see below. The sim step allocates about 97 bytes (boxed numbers, no objects) against a budget of none |
| 10 | Screenshots of every screen and track looked at. Comparison notes under Phase 4 |
| 11 | No match in `src`, `index.html`, `public`, `README.md` or the build |
| 12 | `README.md` |

- **Frame time** (High, 1080p, Radeon 780M, on battery, waiting for the GPU every frame): the median was about 11.5 ms on a cool machine and 17 to 22 ms once it throttled, p95 27 to 29 ms. So 60 fps is not guaranteed on High on this laptop. The Auto quality setting is there for that. The build from before damage was added, alternated with the new one, gave the same figures. Not measured on mains power.
- Rebuilding a dented body takes about 3 to 8 ms, once per hit, with a few peaks of 17 ms.
- **Independent test** by a fresh agent, before the changes above: all 12 items passed, with p95 frame time marginal. It found ten defects, all fixed and covered by `regressions.spec.ts`.
- **Not verified:** physical controllers, Firefox and Safari, and how it feels to a person beyond the player's first session.

## Story mode (passed)
Asked for by the player: "a story mode type thing similar to split/second". Built as a TV season with its own show, characters, event types and names. `SPEC.md` was edited to match.
- **Decisions:** existing rivals became the cast, each with a fixed car and colour. The rival strength and damage settings apply inside the story, because the player asked for those controls. Unlocks exist only in the story, so nothing already playable was taken away. Player-triggered track events (the other half of Split/Second) were left out as a separate feature.
- `tests/unit/story.test.ts`: knockout timing and order, unlocking, save validation, all 18 events run to a result, and hot lap targets that a driver of the same strength meets in every car.
- `tests/e2e/story.spec.ts`: played with keyboard and with a mocked controller, unlocks, the final, reload, and four small window sizes. Screenshots looked at.
- Also fixed: a mouse resting on the page could take focus from the keyboard when a new screen appeared under it.
- **Not verified:** whether the season's difficulty curve feels right to a person.

## Races reloading by themselves (fixed)
Reported by the player: "sometimes in the middle of the race the game just reloads itself back to the main screen". Two causes, both reproduced before fixing; which one the player hit is not known.
- When the browser dropped the 3D context, the only button was "Reload", and drift (Space, or A on a pad) pressed it. The game now pauses, rebuilds the scene and offers the same race. If the graphics never return, Reload appears after 6 s and ignores presses for its first second.
- The Vite dev server reloads the page when a source file is saved or the server restarts. Live reload is now off.
- `content.spec.ts` loses the context mid-race, in the menu and on car select while drift and Enter are being tapped.

## Six new tracks (passed)
Asked for by the player: "build your own tracks that follow the same futuristic theme to also implement in story mode". Harbor Nine, Reactor Loop, Glasshouse, Skybridge, Polar Array and Orbital Ring. `SPEC.md` and `PHYSICS.md` were edited to match.
- **Decisions:** each has its own layout, palette, sky, ground, scenery and song, all built in code with no new files to download. The first three tracks are unchanged. They are open in Play and Time Trial from the start. The season now uses each of the nine tracks exactly twice, never back to back. Event ids are the same, so saved stars survive, but five of the six main events moved track.
- Track select is a 3 by 3 grid. The first version ran off the edge at 600x1000 and 640x360 and the test missed it, so the test now checks that every item is on screen.
- `sim.test.ts` checks every layout's bends, slopes and spacing. The reference lap table still covers only the three tracks in the original `PHYSICS.md`.
- Songs take about 9 MB each in memory, so at most four are kept.
- Whole laps of each looked at in screenshots. High, 1080p, same laptop: median 10.4 ms on Harbor Nine, 11.7 on Glasshouse and 11.5 on Polar Array, against 12.2 on Neon City. At most 174 draw calls and 402k triangles, both on Glasshouse. The other three were not timed; their draw calls and triangles are lower.
- **Not verified:** how the new tracks feel to a person, and how the songs sound beyond the automatic checks for clipping, silence and seams.
- Final run: 119 unit tests and 58 browser tests pass, build and lint clean.

## Harder rivals, calmer brightness, speed units and cutscenes
Asked for by the player: "the ai difficulty is not hard enough", "allow a setting to change from kmh to mph", "some of the tracks (like desert run) are a little too bright", "more detail in the story mode (like add cut scenes in between episodes/races)".
- **Rivals:** they drove near the middle of the road and rarely boosted. They now follow a racing line worked out for each track, brake later, pass more cleanly, drift wider bends for boost and spend it out of corners. The scale is still 0 to 100. On Neon City the field averaged 43.0 s at 50 and 40.5 s at 100; now it is about 41 s and 37 s, so 50 is close to the old maximum. 0 is about as gentle as before. Physics, rubber-banding and the player's car are unchanged. Hot lap targets were measured again and are faster too.
- **Brightness:** each theme has an `exposure`. Lowered on Desert Run, Skybridge, Polar Array, Reactor Loop, Harbor Nine and Orbital Ring.
- **Speed units:** the setting already existed in Settings but was easy to miss. It is now also on the track and season screens.
- **Cutscenes:** 30, all filmed live with the game's own cars and tracks (`src/data/scenes.ts`, `src/render/cinema.ts`): an opening per episode, one before each event and one after each main event. They play once, can be stepped or skipped, and can be watched again from the briefing. A new thread runs through them: why the player's seat was empty. No voices; captions only.
- **Not verified:** whether 50 now feels right to a person, and whether the scenes are the right length.
- Final run: 123 unit tests and 59 browser tests pass, build and lint clean.

## Cutscene voices and sound, and restarting the season
Asked for by the player: "can you add sounds to the cutscenes?", "say out the words in different voices", "reset my progress so i can redo season 1".
- **Voices:** all 80 lines are spoken, one voice per character (7), rendered ahead of time by `tools/voices.mjs` and shipped as 2.2 MB of MP3. This replaces "captions only" above. A shot never ends before its line does. Lines cut off when the player skips.
- **Other sound:** engines of the cars in shot, background air per track, a crowd after main events, and quieter music during scenes.
- **Restart season:** the save lives in the player's browser, so it is a button on the season screen, with a confirmation. Clears stars, story cars and seen cutscenes only.
- **Checked:** a speech recogniser transcribed all 80 clips: 28 differences in 1202 words, nearly all spelling (such as "11,000"). Clip loudness is within about 5 dB.
- **Not verified:** nobody has listened to the acting, or to the balance of voices, engines and music.
- Final run: 124 unit tests and 61 browser tests pass, build and lint clean.

## Legal racing, a real story with people in it, and a turning mini-map
Asked for by the player: the fifth-place car always cuts in at the start ("only legal racing", but keep the difficulty), cutscenes like a TV racing show with "an actual story line", Juno clearly the host, "render actual people" in the cars' blocky style, and a mini-map that turns with the driver.
- **Cut-in:** the fifth car started on the left, 4.5 m ahead of the player, with its own lane on the far right. In 432 scripted starts a rival crossed the player's lane in 315 and touched in 165 (154 of them that car). Now everyone's lane is on the side they start from, nobody moves toward a car alongside or across the nose of one about to be, a boxed-in car splits the gap or yields, and nobody leans on a car they cannot pass. Same starts: 0 cut-ins, 28 contacts, looked into and mostly the flat-out script running into the back of a car braking for a bend.
- **Difficulty:** kept. Average best laps are within 1% of before at 0, 50, 75 and 100.
- **Story:** all 30 scenes rewritten as one plot, summarised at the top of `src/data/scenes.ts`, with recaps, teasers, fast cuts and explosions. Our own characters and plot. Briefings match. New scene ids, so everybody sees the new scenes.
- **People:** ten characters in the script, nine of them seen, built in code (`src/render/people.ts`), and four sets (`src/render/sets.ts`). Juno has a desk with their name on it, a microphone, and "Host of Overdrive Live" beside every line.
- **Voices:** 103 lines rendered again, 2.9 MB. A speech recogniser found 23 differences in 1416 words, nearly all spelling.
- **Shot length:** a shot now ends 0.6 s after its line instead of 1.1 s, for pace. The unit test was changed to match (at least 0.5 s).
- **Mini-map:** Settings > Mini-map, "Whole track" (default) or "Turns with you".
- **Not verified:** nobody has listened to the voices, and how the racing feels to a person.
- Final run: 135 unit tests and 62 browser tests pass, build and lint clean.

## Full screen, key bindings, dimmer centre line and a GT3 speedometer
Asked for by the player: dim the middle lines, "add a full screen mode", "add a keybinds page to customize buttons", and show speeds like a high-end GT3 car without changing the real speed. Drifting is good as it is, so it was left alone.
- **Centre line:** glows at about 28% of what it did, on every track. Edge strips unchanged.
- **Full screen:** main menu, Settings and F. The main menu button reads "Enter full screen" or "Exit full screen", whichever it will do. Browsers refuse it from a controller, and the game then says which key to press. If the browser leaves full screen on Esc, the race pauses.
- **Controls page:** two keys and one controller button per action. A key or button already in use swaps. Esc and menu keys are fixed so nobody can lock themselves out. The step-by-step controller setup is still there.
- **Speedometer:** top speed already matched a GT3 car (174 mph) but corners read 105 mph and up, and 60 came up in 1.7 s. It now reads through a curve: tight corners about 45 to 80, 60 mph in 2.6 s, 165 to 184 flat out, under 200 on boost. The simulation is untouched.
- Final run: 143 unit tests and 66 browser tests pass, build and lint clean. Settings was then tightened to fit without scrolling at 720p, and the menu and controls tests rerun.

## Cutscenes rebuilt from the player's own transcript
Asked for by the player: "i have updated the transcript to my liking. recreate the cutscenes based on this new transcript". `transcript.txt` is theirs, committed as they wrote it.
- **Words:** imported, not retyped, so all 309 lines and 22 radio calls match the file exactly. Briefings, results lines, odds and "didn't make the cut" lines come from it too.
- **Pictures:** all 159 shots filmed again, with new places (tent, potting shed, cargo module, corridor, bedroom, truck, car cabin, above the control room), props, poses and costume changes.
- **New in races:** radio calls, spoken and captioned, when the transcript says. Results show a line and Longshot's price.
- **Voices:** 331 clips. Juno has two voices; the off-air one is first heard in the episode 4 closing scene, as section 13 asks. Pell and the voice on the phone are new. The rest is stock Kokoro voices as before.
- **Decisions:** each scene plays at its own event's track. Briefings and results lines are text only. In a duel the "missed" line comes from the rival who beat you; otherwise it is random, never the same twice running, and Sable's wait until episode 4. Shot lengths follow the recordings, so running times differ a little from the estimates in the file.
- **Simplified:** faces are blocks, so small acting such as Kestrel's wink is not there, and some handling of small objects is implied by a pose or a cut.
- **Checked:** every view of every shot looked at in screenshots, with captions in step. A speech recogniser went through the clips; what it got wrong was numbers written as digits and names.
- **Not verified:** nobody has listened to the acting.
- Final run: 148 unit tests and 69 browser tests pass, build and lint clean.
