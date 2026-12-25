# Overdrive: assets

Source: the team's shared Google Drive folder, downloaded by hand into `assets-raw/`. Claude Code cannot log in to that Drive.

**What is known:** file names and the images described below were checked in Drive on 24 Dec 2026. The `.blend` and `.fbx` files have **not** been opened. Scale, orientation, polygon counts, materials, missing textures and what some files contain are all unknown. Inspect first, and trust the files over this document.

## Expected layout
```
assets-raw/
  MONCH Asset Archive/    newest collected copies
  Overdrive/              original project folder
  Instagram/              renders
```
Search recursively by file name. Drive may split a download into several zips or add suffixes such as ` (1)`.

## Source files

| Use | First choice | Also try |
|---|---|---|
| Zenra | `ZENRAoverdrive.blend` | `Zenra/ZENRA.blend`, `Zenra/ZENRA.fbx` |
| Quinque | `QUINQUE.blend` | `Quinque/QUINQUE.fbx`, `QUINQUE_Nascar.blend` |
| Retura-E | `RETURA-Eoverdrive-FIXED (1).blend` | `Retura/RETURA-E.blend`, `Retura/RETURA-E.fbx` |
| Goliath | `Goliath/GOLIATH.blend` | `Goliath/GOLIATH.blend1` (Blender backup, rename a copy to `.blend`) |
| Zenra wheel | `ZENRAonlyonewheel.fbx` | wheels inside the car file |
| City scenery | `city-no-cams.blend` | `City Test/city-no-cams.fbx`, `citytest.blend`, `citytestcopy.blend`, `citytestcopy2.blend` |
| Buildings | `building1.blend`, `buildingthing.blend`, `towerfergam.blend` | |
| Bridge | `bridge.blend` | |
| Mountains | `Environments/mountain.blend` | |
| Props | `barrier_1.blend`, `laserfence.blend`, `stopsign.blend`, `stopsign1.fbx`, `Barrel_01_2k.fbx` | |
| Neon City layout | `overdrivemap244.blend` or `.fbx` | `overdrivetrack2.blend`, `TrackThingIDFK.fbx` |
| Oval layout | `Tracks/NascarTrack2.0.blend` | |
| Emblem | `Overdrive Logo/LOGO.fbx`, `LOGO.blend` | `newlogo.blend` |

**Contents unclear, look before using:** `Car3.fbx`, `carstuf.blend`, `carstuf (1).blend`, `suvs.blend`, `anotheronebitesthedust.blend`, `untitled.blend`, `MONCH-Racing-Game-Prototype.blend`.

**Do not ship:** `cybertruck.blend` (a real manufacturer's design). `Barrel_01_2k.fbx` looks like a downloaded stock model; use it only if its source and licence can be confirmed, otherwise make a barrel. Give any car model with a real badge a clean, badge-free nose.

There is no desert track source; that folder is empty.

## Reference images

| File | Shows |
|---|---|
| `Overdrive Logo/PROJECT_OVERDRIVE.png` | Key art: glowing OVERDRIVE wordmark, two cars, neon city, "2022 M.O.N.C.H. STUDIOS". The image itself says only OVERDRIVE, so it is safe to show |
| `Overdrive Logo/OVERDRIVE-RENDER.png` | Same scene with the emblem and no text. Good menu backdrop |
| `Overdrive Logo/Overdrive Loading screen Logo.png` | Cyan and magenta emblem on black. Use on the loading screen |
| `Instagram/CarRenderFogBuildingsSideViewV5.png` | Best target for in-game look: car at speed, amber road strips, towers, fog |
| `Overdrive/0001-0300.mkv` | Drive through the city. Extract 6 frames with ffmpeg for road and building reference |
| `Instagram/Copy of sample.jpg` | White open-wheel race car with cyan and magenta livery |
| `Instagram/Copy of car3.jpg` | White low-poly supercar with cyan stripes |
| `prototype .../logo.jpg` | Studio mark: purple and cyan slanted "m" |

It is not known which car name matches which render. Build the contact sheet, then match them by eye.

## Conversion pipeline
Use Blender in background mode. Find it on `PATH`, then in `C:\Program Files\Blender Foundation\`, then `/Applications`. If it is missing, try `pip install bpy` in a virtual environment. If that fails too, go straight to fallbacks and say so in the README.

Always pass `--disable-autoexec` so scripts embedded in the files do not run.

1. **Inspect.** For every file write JSON: objects, triangle count, dimensions, materials, modifiers, missing images. Save to `tools/reports/`.
2. **Contact sheet.** Render each file from three-quarter, side and top views at 512 px. **Look at it** before deciding anything.
3. **Clean.** Remove cameras, lights and helper objects. Apply modifiers, then transforms. Join by material. Fix flipped normals.
4. **Normalise cars.** Metres, +Z forward and +Y up in the exported glTF, origin on the ground at the centre, length about 4.6 m (5.4 m for an open-wheeler). Separate wheels into nodes `wheel_FL`, `wheel_FR`, `wheel_RL`, `wheel_RR` with the origin at each hub. If wheels cannot be separated reliably, delete them and use procedural wheels.
5. **Materials.** Only Principled BSDF survives glTF export. Procedural nodes and Eevee effects do not. Rebuild materials in code from a small shared set: `body`, `glass`, `trim`, `tyre`, `neonCyan`, `neonMagenta`, `headlight`, `taillight`. Assign by original material name and colour.
6. **Reduce.** Decimate to the budgets in `ARCHITECTURE.md`, checking silhouettes afterwards. Export GLB, then use glTF-Transform to deduplicate, weld and compress with Meshopt. Textures become WebP, 1024 px maximum.
7. **Verify.** Load each GLB in the game's car-select view and take a screenshot. Check that it faces forward, sits on the ground and has four wheels in the right places.

`npm run assets` must be repeatable and write `public/assets/manifest.json`. Commit the converted output so the game builds without Blender.

## Original track layouts
Tested layouts are already in `PHYSICS.md`. Optionally replace Neon City and the Oval with the team's originals:
1. Render the track file from directly above and look at it.
2. If it is clearly a closed circuit, place 12 to 40 control points along the road centre, scaled so the road is 16 to 24 m wide.
3. Overlay the resulting spline on the render and check it matches.
4. It must pass every track test in `PHYSICS.md`.

Limit this to two attempts per track, then keep the tested layout. Record which one shipped.

## Fallbacks
Build these first, so the game is playable before any conversion:
- **Cars:** four distinct low-poly silhouettes from extruded side profiles with tapered cabins, light strips and procedural wheels
- **City:** instanced boxes and cylinders with the window shader
- **Desert:** displaced ridges, rock clusters, sparse roadside signs
- **Oval:** tiered stands, floodlight towers, catch fencing

## Prototype build (optional, 20 minutes maximum)
`Overdrive/Prototype 1/` holds a compiled Unity build. If the .NET SDK is present, decompile `Assembly-CSharp.dll` with `ilspycmd` to read the team's own scripts for lap rules, car stats or menu text. Reading only. Never run the build, and do not port its physics. Skip this if the file was not downloaded.

## Cutscene voices
`public/assets/voice/<scene>-<shot>-<line>.mp3` for cutscenes and `radio-<event>-<call>.mp3` for race radio, one per line in `transcript.txt` (331 clips, 7 MB). Computer-generated on this machine with Kokoro 82M (model and `kokoro-js` are both Apache-2.0), using its stock voices rather than a recording or copy of any particular person. Neither the model nor the library ships with the game or is in `package.json`.

After changing a line, run `npm run script`, then `node tools/voices.mjs <folder with kokoro-js>` (setup is at the top of the file). It makes only the changed clips and updates `src/data/voiceLines.json`; a unit test fails if a clip is missing or out of date. Fallback: with a missing clip the caption still shows, with a short radio click.
