# Overdrive: game spec

## 1. The game in one paragraph
You pick a track and a car, then race five AI rivals over three laps through a neon city, a desert highway or a high-speed oval. Handling is arcade: fast, grippy and forgiving, with a drift button that swings the car sideways and fills a boost meter. A race lasts about two to three minutes. It should feel good within ten seconds of touching the controls.

**Priorities, in order:** handling feel, stable frame rate, the neon look, race structure, menus.

## 2. Scope

**In v1**
- Modes: Race (you + 5 AI, 3 laps) and Time Trial (solo, endless laps, best-lap ghost)
- Story: a season of six episodes, three events each (added at the player's request)
- Nine tracks and four cars
- Keyboard and controller play, including every menu
- Settings, pause, results, saved best times

**Not in v1:** garage, unlocks outside the story, currency, customization, multiplayer, accounts, online leaderboards, weather, touch controls, level editor. The original plan marked the garage as a later add-on. Do not build it or show a "coming soon" button for it.

## 3. Screens
This follows the team's original UI map: Start Screen > Play > Track Selection > Car Selection > Play Game, plus Settings.

| Screen | Contents |
|---|---|
| Loading | Emblem on black with a progress bar. Real progress, not a fake timer |
| Start | OVERDRIVE wordmark over a live 3D city scene with a slow camera. Play, Story, Time Trial, Settings. Small credit: "M.O.N.C.H. Studios" |
| Track select | Nine tracks: name, length, map outline drawn from the spline, your best lap |
| Season | Story only. Six episodes, their three events with stars, rival strength, damage and speed units |
| Cutscene | Story only. A thriller told like television, filmed live with the game's cars, blocky low-poly people and sets built in code (studio, Bay 6 in five versions, control room, winners' stage and more): an opening with a recap per episode, a scene before each event, and an ending with a teaser after each main event. Juno is the host. `transcript.txt` is the script and the authority on plot, words and pictures. Plays once; next, skip, and watch again from the briefing. Every line is spoken and captioned, over engine, crowd and background sound. The Live badge is off in scenes nobody was meant to see. Races have spoken radio calls, and results show a line and Longshot's odds on you |
| Briefing | Story only. The event's track live behind the dialogue, the rules, and what each star takes |
| Car select | Rotating 3D car on a reflective floor, four stat bars (speed, acceleration, grip, drift) |
| Race | HUD as described below |
| Pause | Resume, Restart, Settings, Quit |
| Results | Finishing order, total time, best lap, new-record marker. Race again, Change track, Menu |
| Settings | Master/music/effects volume, quality (low/medium/high/auto), camera shake, controller vibration, speed units (km/h or mph), mini-map (whole track, or a close view that turns with the player), full screen, and a Controls page where every key and controller button can be changed |

**HUD:** position (3/6), lap (2/3), current and best lap, speed (as a GT3 car would read, see PHYSICS.md), boost meter, minimap. Also a wrong-way warning, countdown and lap split messages. Keep the centre of the screen clear.

**Navigation:** arrow keys/D-pad/left stick move focus, Enter/A/Cross confirms, Esc/B/Circle goes back. Mouse works too. Exactly one element is visibly focused at any time. Button hints switch to match the last device used (keyboard, Xbox or PlayStation glyphs).

## 4. Controls

| Action | Keyboard | Xbox | PS5 |
|---|---|---|---|
| Steer | A/D or left/right | Left stick, D-pad | Left stick, D-pad |
| Accelerate | W or up | RT (analog) | R2 (analog) |
| Brake, then reverse | S or down | LT (analog) | L2 (analog) |
| Drift | Space | A or RB | Cross or R1 |
| Boost | Shift | X | Square |
| Look back | C | B | Circle |
| Change camera | V | Y | Triangle |
| Reset to track | R | View | Create |
| Pause | Esc or P | Menu | Options |
| Full screen | F | - | - |

These are the defaults. All can be changed except Esc, which always pauses, and the menu controls.

The player can switch devices mid-race with no setting to change. If the active controller disconnects during a race, pause and say so.

## 5. Driving
Numbers and code are in `PHYSICS.md`. What the player should feel:
- **Grip:** the car goes where you point it. Keyboard steering ramps, so taps make small corrections.
- **Drift:** hold drift while steering above 15 m/s. The car rotates more tightly and loses some speed. Drifting fills boost.
- **Boost:** hold to spend. A full meter lasts 3 seconds and lifts top speed by 18%.
- **Walls:** glancing hits scrape and slow you a little. Head-on hits cost a lot. You never get stuck or leave the track.
- **Reset:** puts you on the centreline, facing forward, at low speed. Triggers automatically after 3 s of being stationary with throttle held.
- **Car contact:** cars push each other apart. Nobody spins out from a light touch. Hitboxes match the visible models.
- **Damage:** Off, Light or Realistic. Hard hits on walls and cars dent the bodywork and cost speed, acceleration and grip. Rivals take damage too. Time Trial has none.

### Cars
Stats come from the `CARS` table in `PHYSICS.md`. Descriptions are new writing for this version.

| Car | Character |
|---|---|
| Zenra | Balanced all-rounder, the default |
| Quinque | High top speed, slower to get there |
| Retura-E | Electric: quickest launch, lowest top speed |
| Goliath | Heavy and fast, with big lazy drifts |

### Race rules
- Grid of 6 in a staggered 2-wide formation behind the line. The player starts 6th.
- 3-2-1-GO countdown with inputs locked. Engines rev during it.
- A lap counts only after passing all checkpoints in order (8, evenly spaced).
- Position is ranked by lap, then distance along the track.
- The race ends when the player finishes. Rivals still running are given estimated times.
- Going the wrong way for more than 1.5 s shows the warning.

### Story
The player is a late replacement on a televised street-racing season, Overdrive Live. Text and events are in `src/data/story.ts`.
- **Race:** 1st, 2nd or 3rd of six earns three, two or one star.
- **Duel:** one rival. A win earns three stars, a loss none.
- **Hot Lap:** alone, best of two laps against three target times. No damage.
- **Knockout:** last place is cut 35 s after GO, then every 20 s. The last car running wins.
- The main event opens with 3 stars from the episode's other two events. Any star in it opens the next episode, and the first three hand over a car.
- The story starts with Zenra only. Quick races and Time Trial always have every car.
- The player's rival strength setting still applies. Episodes shift it from -20 to +12.

### AI rivals
Rivals drive with the same physics and the same input format as the player. Rival strength (0 to 100) is chosen on the track screen and changes how much of the racing line they use, how fast they corner, how late they brake and how well they use boost. Each rival has a slightly different racing line and pace so they spread out. They steer around slower cars. Rubber-banding is limited to 4% of top speed either way.

**Target:** at strength 50, someone competent wins about half the time by their third try.

## 6. Tracks

| Track | Length | Mood | Reference lap (Zenra bot) |
|---|---|---|---|
| Neon City | 2.24 km | Night, purple haze, towers of lit windows, magenta and amber road edges | 41.5 s |
| Desert Run | 2.87 km | Dusk, orange to violet sky, mountains, long sweepers and elevation | 52.2 s |
| Overdrive Oval | 2.18 km | Stadium night race, floodlights, wide and flat-out | 32.1 s |
| Harbor Nine | 2.75 km | Container port at night: stacks, cranes, ships and city lights over water | 49.8 s |
| Reactor Loop | 1.95 km | Underground, orange on black, ribs over the road, a live core inside the lap | 32.9 s |
| Glasshouse | 2.48 km | Glowing trees and mushrooms, glass domes and tunnels, green and violet | 47.0 s |
| Skybridge | 3.05 km | Dusk above the clouds, tower tops, flying traffic | 48.0 s |
| Polar Array | 2.73 km | Snow, ice, radar domes and dishes under an aurora | 51.6 s |
| Orbital Ring | 2.46 km | Space station beside a planet, open void below, very fast | 35.5 s |

The last six were added at the player's request. In the story every track appears exactly twice.

Each needs a start gantry, direction chevrons on sharp corners, continuous edge lighting and roadside objects dense enough to sell the speed.

## 7. Art direction
Judge the look against the team's own renders (see `ASSETS.md`), especially `PROJECT_OVERDRIVE.png` and `CarRenderFogBuildingsSideViewV5.png`.

**What defines it**
- Dark buildings covered in grids of glowing pink, white and pale blue windows, some cylindrical, some boxy, some with chevron bands
- Near-black road, amber edge strips, white dashed centre line
- Violet-to-indigo fog that swallows the distance
- Low-poly cars with clean flat panels, cyan light strips and magenta accents
- Glow used on lights only. If the whole image looks hazy or washed out, bloom is too strong

**Palette:** cyan `#19F0F0`, magenta `#F000F0`, window pink `#F08CF0`, window blue `#C8F5FF`, amber `#FFB43C`, violet fog `#6A3FA8`, indigo `#2A1F8A`, near-black `#07060D`. These are eyeballed from the renders; sample the images and correct them.

**Emblem:** two interlocking angular brackets, cyan above and magenta below, forming a stylised S. Use the original image. Do not redraw it.

**Type:** the original wordmark is a glowing rounded, inline-stroke retro face. Use the image for the title. For the UI, use one bundled open-licensed geometric sans, with tabular numerals for times and speed.

**UI style:** flat dark panels, thin cyan lines, magenta for the focused item, slight forward slant on headings. No glass cards, no gradient buttons, no emoji.

**Speed feel:** field of view 65 to 82 degrees with speed, camera pulls back slightly on boost, light streaks above 60 m/s, tyre smoke and skid marks when drifting, subtle shake. Respect `prefers-reduced-motion` by turning off shake and streaks.

## 8. Audio
All synthesised with WebAudio, so there are no files to license. The one exception is the cutscene voices: recordings made ahead of time with `tools/voices.mjs` and shipped with the game (see `ASSETS.md`).
- Engine: layered oscillators, pitch from speed with 6 simulated gears. Retura-E gets an electric whine instead
- Tyre squeal from slip, wind from speed, boost whoosh, wall scrape, collision thud, countdown beeps, UI ticks
- Music: a generated synthwave loop (bass arpeggio, pad, drums), one key and tempo per track, seamless
- Audio starts on the first user input. Everything mutes when the tab is hidden

## 9. Definition of done
Every item must be verified, not assumed.

1. From a clean clone, `npm install && npm run check` passes.
2. Start to finish works in a real browser: menu, track, car, countdown, 3 laps, results, race again.
3. The same flow works with a mocked controller only, and with keyboard only.
4. All nine tracks and all four cars load and can be raced.
5. Bots complete 3 clean laps on every track in every car.
6. With `public/assets/models` removed, the game still loads and races on fallbacks.
7. No console errors or warnings during a full race.
8. Best laps, ghosts and settings survive a reload. Corrupt or blocked storage does not crash it.
9. First load is under 25 MB. Performance budgets in `ARCHITECTURE.md` are met.
10. Screenshots of every screen and track have been looked at and compared with the reference renders.
11. "Project Overdrive" appears nowhere the player can see.
12. `README.md` covers running, building, controls, asset conversion and known issues.
