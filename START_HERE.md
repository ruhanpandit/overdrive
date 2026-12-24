# Start here

For Ruhan, not for Claude Code. About 15 minutes of setup, then one prompt.

## 1. Make the project folder
```
overdrive/
  CLAUDE.md  SPEC.md  ARCHITECTURE.md  PHYSICS.md  ASSETS.md  BUILD_PLAN.md
  assets-raw/
```
Run `git init` inside it.

## 2. Download the assets
From the [MONCH folder](https://drive.google.com/drive/folders/15xEs12kiNlh_USy5Esr__IN_M_h2oTHJ), signed in to your personal Gmail, download these and unzip them into `assets-raw/`:
- `MONCH Asset Archive`
- `Overdrive`
- `Instagram`

Skip `FinalMonchBlog` (an old website) and `Funny Testing Stuff`.

## 3. Install the tools
- Node.js LTS
- Blender: `winget install BlenderFoundation.Blender`
- ffmpeg (optional): `winget install Gyan.FFmpeg`

Without Blender, the game still gets built, but with stand-in models instead of yours.

## 4. Run it
Start a fresh Claude Code session in the folder, pick Opus 5.6, and use a permission mode that lets it edit files and run commands without asking each time. Then paste:

> Build Overdrive, the complete game described in this repo. Read CLAUDE.md, SPEC.md, ARCHITECTURE.md, PHYSICS.md, ASSETS.md and BUILD_PLAN.md in full first. Then work through every phase of BUILD_PLAN.md in order, meeting each gate before moving on, and keep PROGRESS.md up to date. Don't stop to ask me questions: use the documented fallbacks, make sensible decisions and write them down. Look at your own screenshots and fix what looks wrong. You're finished when every item in section 9 of SPEC.md is verified with evidence. Don't deploy or push.

If the session stops early, start another and say: `Read PROGRESS.md and continue BUILD_PLAN.md from where it stopped.`

## 5. Test what it can't
- Plug in a real Xbox or PS5 controller and press a button on the start screen
- Check the frame rate on your laptop
- Drive for ten minutes. All handling numbers live in `src/data/tuning.ts`

| If it feels | Change |
|---|---|
| Slides too much | raise `gripRate` |
| Won't turn enough at speed | raise `latAccel` |
| Drift too weak | lower `driftGripRate` or raise `driftYawMul` |
| Twitchy | lower `yawResponse` |

## Before you share it publicly
Check that your friends are happy with their models being used, and how they'd like to be credited.
