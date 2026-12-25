# Overdrive

A neon arcade racer for the browser: nine tracks, four low-poly supercars, keyboard and controller. It revives an unfinished 2021-22 Unity game by M.O.N.C.H. Studios, using the team's original Blender models. Static site, no backend, nothing loaded from other domains.

## Run it

Needs Node 20.19 or newer. `npm install` also downloads the Chromium build used by the browser tests.

```
npm install
npm run dev
```

Open the address it prints. Refresh the page yourself after changing code: live reload is off so that it cannot interrupt a race. For the production version:

```
npm run build
npm run preview
```

`dist/` can go on any static host. `netlify.toml` is included. It must be served over HTTP; opening `index.html` from disk will not work.

## Controls

| Action | Keyboard | Xbox | PlayStation |
|---|---|---|---|
| Accelerate | W or Up | RT | R2 |
| Brake, reverse | S or Down | LT | L2 |
| Steer | A D or Left Right | Left stick or D-pad | Left stick or D-pad |
| Drift | Space | A or RB | Cross or R1 |
| Boost | Shift | X | Square |
| Look back | C | B | Circle |
| Change camera | V | Y | Triangle |
| Reset to track | R | View | Create |
| Pause | Esc or P | Menu | Options |
| Full screen | F | - | - |

Change any of these in **Settings > Controls and key bindings**: pick one, then press the new key or button. If it was in use, the two swap. Full screen is also on the main menu and in Settings. Browsers only allow it from a key press or click, not a controller.

**Story** is a TV season of six episodes with races, duels, hot laps and knockouts. Earn stars to open main events, and win those for new cars and the next episode. Your rival strength and damage settings apply there too. Cutscenes play once each: Enter for the next line, Esc to skip, and "Watch scene again" on the briefing. Every line is spoken, with a voice per character (the Effects volume controls them). To change the words, edit `transcript.txt`, run `npm run script`, then record the new lines (see `ASSETS.md`). **Restart season** at the top right of the season screen clears stars, story cars and seen cutscenes, after asking; best laps and settings stay.

**Rival strength** runs from 0 to 100 on the track screen. **Damage** is Off, Light or Realistic, for you and your rivals: hard hits dent the car and cost speed, acceleration and grip, and on Realistic a bent side pulls the steering. It can also be changed in Settings, even mid-race. **Speed units** (km/h or mph) are on the track screen, the season screen and in Settings. Time Trial has no damage.

**Mini-map** in Settings shows the whole track, or a close-up that turns with you so the road ahead is always up. It can be changed mid-race.

Drifting through a corner fills the boost bar. Browsers hide a controller until you press a button on it. If yours is not recognised, the game offers to remap it, and the Controls page can do it at any time.

## Tests

| Command | What it does |
|---|---|
| `npm test` | Headless simulation, music and allocation tests |
| `npm run e2e` | Real-browser flows, every track and car, screenshots in `test-results/shots/`. Needs a build first |
| `npm run check` | Lint, unit tests, build, then e2e |
| `node tools/perf.mjs [width height [tracks]]` | Frame cost on High for each track, from the production build |

## Converting the models

The converted files in `public/assets/` are committed, so you only need this after changing a source model.

1. Put the original files in `assets-raw/` (see `ASSETS.md`).
2. Install Blender 5. Set `BLENDER` to its path if it is not in a standard place.
3. Run `npm run assets`.

`tools/convert_assets.py` cleans and exports each model in Blender with script auto-run turned off. `tools/optimize.mjs` compresses them and writes `public/assets/manifest.json`. A model that is missing or broken is replaced by a procedural one when the game loads.

## Where things are

- `src/sim/`: car physics, tracks, AI and race rules. Deterministic, no browser code
- `src/render/`: three.js scenes, scenery, effects and quality levels
- `src/input/`, `src/audio/`, `src/save/`, `src/ui/`: one job each
- `src/data/`: every tuning number, car, track and story event

## Known issues

- Controllers are tested with a simulated gamepad only, not real Xbox or PlayStation hardware. Vibration works only where the browser supports it (mainly Chrome and Edge).
- The team's original city circuit is too tight for these cars' speeds, so the tracks use new layouts.
- Goliath's source model had no wheels, lights or glass. Those parts are new.
- Quality starts on Auto and steps down if frames are slow. On a laptop running on battery, expect it to pick Medium.
- Tested in Chromium. Firefox and Safari should work but have not been checked.
