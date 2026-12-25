import { TextureLoader, SRGBColorSpace, type Texture } from 'three';
import { AudioSystem } from './audio';
import { carById, type CarId } from './data/cars';
import { callDue, DRIVER_CARS, EPISODES, episodeOf, episodeOpen, eventOpen, hotLapTargets, KNOCKOUT, starsFor, starsOf, storyCars, storyStrength, type Call, type StoryEvent } from './data/story';
import type { Sound, Theme } from './data/film/lang';
import { clean } from './data/speech';
import { afterEpisode, beforeEvent, openingOf, sceneCar, SCENES, spokenSeconds, timing, type Scene } from './data/scenes';
import { trackById, type TrackId } from './data/tracks';
import { DAMAGE_LEVELS, MAX_STEPS_PER_FRAME, SIM_DT, type DamageLevel } from './data/tuning';
import { readLayout } from './input/keys';
import { InputManager } from './input/manager';
import { CAMERA_MODES } from './render/camera';
import { loadModels, type Models } from './render/models';
import { hasWebGL2, Renderer, type QualityLevel } from './render/renderer';
import { Showroom } from './render/showroom';
import { World } from './render/world';
import { GhostPlayer, GhostRecorder } from './save/ghost';
import { Store } from './save/storage';
import { idleInput, type CarInput } from './sim/car';
import { Race, RIVAL_NAMES, type RaceMode } from './sim/race';
import { formatTime, ordinal } from './ui/dom';
import { onLeftFullscreen, toggleFullscreen } from './ui/fullscreen';
import { Hud } from './ui/hud';
import { Router, type Screen } from './ui/router';
import type { GameApi } from './ui/screens/api';
import { carScreen, loadingScreen, messageScreen, pauseScreen, restoringScreen, resultsScreen, startScreen, trackScreen } from './ui/screens/menus';
import { briefingScreen, seasonScreen, storyResultScreen, type StoryOutcome } from './ui/screens/story';
import { Cutscene } from './ui/screens/scene';
import { remapScreen } from './ui/screens/settings';

type Stage = 'boot' | 'menu' | 'showroom' | 'race';
const RESULTS_DELAY = 2.2;

export class Game implements GameApi {
  readonly store = new Store();
  readonly input = new InputManager(window);
  readonly router: Router;
  mode: RaceMode = 'race';
  event: StoryEvent | null = null;

  private readonly hud: Hud;
  private readonly audio = new AudioSystem();
  private renderer!: Renderer;
  private models!: Models;
  private emblem: Texture | null = null;
  private world: World | null = null;
  private showroom: Showroom | null = null;
  private stage: Stage = 'boot';
  private race: Race | null = null;
  private paused = false;
  private accumulator = 0;
  private lastFrame = 0;
  private lastCount = 0;
  private laps = 0;
  private startedLap = false;
  private record = false;
  private outcome: StoryOutcome | null = null;
  private cutscene: Cutscene | null = null;
  private lastOut: Race['lastOut'] = null;
  private calls: Call[] = [];
  /** Seconds until the radio falls silent, then below 0 for as long as it has been. */
  private onRadio = 0;
  private cutBeep = 0;
  private resultsIn = 0;
  private readonly recorder = new GhostRecorder();
  private ghost: GhostPlayer | null = null;
  private lastInput: CarInput = idleInput();
  private rumbleIn = 0;
  private readonly calm = window.matchMedia('(prefers-reduced-motion: reduce)');

  private readonly query = new URLSearchParams(location.search);
  private readonly testing = import.meta.env.DEV || this.query.get('test') === '1';
  private manual = false;
  private forced: CarInput | null = null;
  private seed = (Date.now() ^ (Math.random() * 1e9)) >>> 0;
  private frameTimes: number[] = [];
  private autoLocked = false;

  constructor(private readonly canvas: HTMLCanvasElement, private readonly ui: HTMLElement, hud: HTMLElement) {
    this.router = new Router(ui);
    this.hud = new Hud(hud);
    this.input.pads.mappings = this.store.data.pads;
    this.input.keys.map = this.store.data.keys;
    this.input.keys.onFullscreen = () => void toggleFullscreen();
    onLeftFullscreen(() => this.pause(null));
    void readLayout();
    this.input.onKind = (k) => this.router.setKind(k);
    this.input.onActivity = () => this.audio.unlock();
    this.router.onSound = (s) => this.audio.tick(s);
    this.input.pads.onLost = () => {
      if (this.stage === 'race' && !this.paused && this.input.kind !== 'keyboard' && this.race?.phase !== 'finished') this.pause('Controller disconnected. Reconnect it, or carry on with the keyboard.');
    };
    this.input.pads.onUnmapped = () => {
      const back = this.router.current;
      if (this.stage === 'race' && !this.paused) this.pause(null);
      if (this.router.current) this.router.show(remapScreen(this, () => (this.stage === 'race' ? this.router.show(pauseScreen(this, null)) : back?.name === 'start' || !back ? this.goStart() : this.router.show(back))));
    };
    window.addEventListener('resize', () => this.renderer?.resize());
    document.addEventListener('visibilitychange', () => {
      this.audio.setHidden(document.hidden);
      if (document.hidden && this.stage === 'race' && !this.manual) this.pause(null);
      this.lastFrame = 0;
    });
  }

  async boot(): Promise<void> {
    const loading = loadingScreen();
    this.ui.replaceChildren(loading.el);
    if (!hasWebGL2()) return this.fatal('Overdrive needs WebGL 2', 'Turn on hardware acceleration in your browser settings, or try a recent version of Chrome, Edge, Firefox or Safari.');
    try {
      this.renderer = new Renderer(this.canvas);
    } catch {
      return this.fatal('Graphics could not start', 'Close other tabs that use 3D graphics, then reload.');
    }
    this.renderer.onContextLost = () => this.graphicsLost();
    this.renderer.onContextRestored = () => this.graphicsBack();
    this.applyQuality();
    this.audio.setVolumes(this.store.data.settings);
    // Real progress: a share for each thing that is actually being fetched or built.
    let done = 0;
    const step = (share: number) => { done += share; loading.set(done); };
    const image = new TextureLoader().loadAsync(`${import.meta.env.BASE_URL}assets/img/emblem.webp`).then((t) => { t.colorSpace = SRGBColorSpace; t.anisotropy = 8; this.emblem = t; }, () => {}).then(() => step(0.05));
    const fonts = Promise.all([document.fonts.load('600 20px "Jost Variable"'), document.fonts.load('italic 700 20px "Jost Variable"')]).catch(() => {}).then(() => step(0.1));
    const models = loadModels((f) => loading.set(done + f * 0.6)).then((m) => { this.models = m; step(0.6); });
    await Promise.all([image, fonts, models]);
    await nextPaint();
    this.useWorld('neon-city');
    this.world!.cruise(0);
    this.renderer.render(this.world!.scene, this.world!.camera.camera);
    step(0.25);
    await nextPaint();

    if (this.testing) this.hooks();
    const q = this.query;
    if (this.testing && q.has('seed')) this.seed = Number(q.get('seed')) >>> 0;
    if (this.testing && q.get('mode') === 'trial') this.mode = 'trial';
    const { last } = this.store.data;
    if (this.testing && q.has('track')) last.track = trackById(q.get('track')!).id;
    if (this.testing && q.has('car')) last.car = carById(q.get('car')!).id;
    if (this.testing && q.has('difficulty')) last.difficulty = Number(q.get('difficulty'));
    if (this.testing && DAMAGE_LEVELS.includes(q.get('damage') as DamageLevel)) this.store.data.settings.damage = q.get('damage') as DamageLevel;
    if (this.testing && q.get('autostart') === '1') this.startRace();
    else this.goStart();
    requestAnimationFrame(this.frame);
  }

  private fatal(title: string, text: string): void {
    this.hud.hide();
    this.router.show(messageScreen(title, text, 'Reload', () => location.reload()));
  }

  /** What was on screen when the graphics went, and the timer for giving up on them. */
  private lost: { screen: Screen | null; track: TrackId; timer: number } | null = null;

  /** Gets the current world ready for the scene that is playing. */
  private rehearse: () => void = () => {};

  private graphicsLost(): void {
    if (this.lost) return;
    // A race waits, paused. The results countdown carries on afterwards.
    if (this.stage === 'race') this.paused = true;
    if (this.race) this.audio.updateRace(this.race, SIM_DT, false, 0);
    this.audio.hushScene();
    this.input.mute();
    this.lost = {
      screen: this.router.current, track: this.world?.def.id ?? 'neon-city',
      timer: window.setTimeout(() => this.fatal('Graphics were interrupted', 'The browser did not bring the 3D view back. Your best laps and story progress are saved.'), 6000),
    };
    this.hud.hide();
    this.router.show(restoringScreen(), false);
    // Let go of everything now: these objects mean nothing to the context that comes back.
    this.world?.dispose();
    this.world = null;
    this.showroom?.dispose();
    this.showroom = null;
    // The graphics chip was struggling, so Auto asks less of it from here on.
    if (this.store.data.settings.quality === 'auto' && this.renderer.level !== 'low') {
      this.renderer.setQuality(this.renderer.level === 'high' ? 'medium' : 'low');
      this.autoLocked = true;
    }
  }

  /** Builds everything on the GPU again and returns to the same place, race included. */
  private graphicsBack(): void {
    if (!this.lost) return;
    const { screen, track, timer } = this.lost;
    this.lost = null;
    clearTimeout(timer);
    this.useWorld(track);
    if (this.race) this.world!.setRace(this.race, this.ghost?.ghost.car ?? null);
    if (this.stage === 'showroom') {
      this.showroom = new Showroom(this.models, this.renderer);
      this.router.show(carScreen(this));
    } else if (screen) {
      this.router.show(screen);
      // The new world knows nothing of the scene yet.
      if (this.cutscene) { this.rehearse(); this.cutscene.refilm(); }
    } else this.router.show(pauseScreen(this, 'The graphics were interrupted. Your race is still here.'), false);
    this.lastFrame = 0;
  }

  // Navigation

  goStart(): void {
    this.endRace();
    this.event = null;
    this.showroom?.dispose();
    this.showroom = null;
    this.useWorld('neon-city');
    this.stage = 'menu';
    this.audio.music('city');
    this.router.show(startScreen(this));
  }

  goTracks(mode = this.mode): void {
    this.mode = mode;
    this.event = null;
    this.endRace();
    this.stage = 'menu';
    this.audio.music('city');
    this.router.show(trackScreen(this));
  }

  goStory(): void {
    const from = this.event;
    this.endRace();
    this.event = null;
    this.stage = 'menu';
    this.audio.music('city');
    this.router.show(seasonScreen(this, from), false);
  }

  openEvent(e: StoryEvent): void {
    const { seen } = this.store.data;
    this.play(e, this.reel(e, false).filter(([x]) => !seen.includes(x.id)), () => this.brief(e));
  }

  watchAgain(e: StoryEvent): void {
    this.play(e, this.reel(e, true), () => this.brief(e));
  }

  /** The scenes around an event, each with the track it was written for. An episode's opening belongs to its first event, whichever is entered first. */
  private reel(e: StoryEvent, again: boolean): [Scene, TrackId][] {
    const i = episodeOf(e), [first, , main] = EPISODES[i]!.events;
    return [
      ...(!again || e === first ? [[openingOf(i), first.track] as [Scene, TrackId]] : []), [beforeEvent(e.id), e.track],
      ...(again && e === main && starsOf(this.store.data.story, e.id) ? [[afterEpisode(i), main.track] as [Scene, TrackId]] : []),
    ];
  }

  restartSeason(): void {
    const { data } = this.store;
    data.story = {};
    data.seen = [];
    this.store.save();
    this.event = null;
    this.goStory();
  }

  leaveResults(): void {
    const o = this.outcome, i = o ? episodeOf(o.event) : 0, after = afterEpisode(i);
    if (o && o.stars > 0 && o.event === EPISODES[i]!.events[2] && !this.store.data.seen.includes(after.id)) this.play(o.event, [[after, o.event.track]], () => this.goStory());
    else this.goStory();
  }

  /** Runs cutscenes one after another. */
  private play(e: StoryEvent, reel: [Scene, TrackId][], then: () => void): void {
    const [scene, track] = reel[0] ?? [];
    this.cutscene = null;
    this.audio.endScene();
    if (!scene || !track) { this.world?.clearCars(); return then(); }
    this.endRace();
    this.event = e;
    this.useWorld(track);
    this.stage = 'menu';
    const { theme } = trackById(track), { data } = this.store, owned = storyCars(data.story), car = owned.includes(data.last.car) ? data.last.car : owned[0]!, episode = Number(scene.id[2]) - 1;
    this.audio.music(theme);
    this.audio.startScene(theme, scene.shots.flatMap((x, i) => timing(scene.id, x, i).steps.map((s) => s.clip)));
    this.rehearse = () => this.world!.rehearse(car, episode, { sound: (x) => this.audio.cue(x as Sound), music: (x, level) => this.audio.score(x as Theme | null, level) });
    this.rehearse();
    this.cutscene = new Cutscene(scene, {
      film: (take, t, opens) => {
        const w = this.world!, { set } = take.take;
        w.shoot(take, t);
        this.audio.sceneShot(take.events.filter((x) => x.who[0] === '@').map((x) => x.who.slice(1)).filter((x, i, all) => all.indexOf(x) === i).slice(0, 2).map((x) => carById(sceneCar(x, car)).electric), { ...opens, indoors: set !== 'road' && set !== 'cabin' });
      },
      say: (clip) => this.audio.say(clip),
    }, () => {
      if (!data.seen.includes(scene.id)) { data.seen.push(scene.id); this.store.save(); }
      this.play(e, reel.slice(1), then);
    });
    this.router.show(this.cutscene.screen, false);
    this.cutscene.start();
  }

  private brief(e: StoryEvent): void {
    this.event = e;
    this.mode = e.kind === 'hotlap' ? 'trial' : 'race';
    this.useWorld(e.track);
    this.stage = 'menu';
    this.router.show(briefingScreen(this, e), false);
  }

  quit(): void {
    if (this.event) this.goStory();
    else this.goStart();
  }

  goCars(): void {
    this.showroom ??= new Showroom(this.models, this.renderer);
    this.stage = 'showroom';
    this.router.show(carScreen(this));
  }

  previewCar(id: CarId): void {
    this.showroom?.show(id);
  }

  chooseTrack(id: TrackId): void {
    this.store.data.last.track = id;
    this.store.save();
  }

  private useWorld(id: TrackId): void {
    if (this.world?.def.id === id) return;
    this.world?.dispose();
    this.world = new World(trackById(id), this.models, this.renderer, this.emblem);
    this.renderer.gl.renderLists.dispose();
  }

  startRace(): void {
    const { last } = this.store.data, e = this.event, q = this.query, car = last.car;
    const track = e?.track ?? last.track, difficulty = e ? storyStrength(e, last.difficulty) : last.difficulty;
    this.endRace();
    this.showroom?.dispose();
    this.showroom = null;
    this.useWorld(track);
    const world = this.world!, def = trackById(track);
    const laps = this.testing && q.has('laps') ? Number(q.get('laps')) : e?.laps;
    const field = e && RIVAL_NAMES.filter((n) => e.kind !== 'duel' || n === e.rival).map((name) => ({ name, car: DRIVER_CARS[name]! }));
    this.race = new Race({ track: def, mode: this.mode, playerCar: car, difficulty, damage: this.damage, seed: this.seed++, laps, field: field ?? undefined, knockout: e?.kind === 'knockout' ? KNOCKOUT : undefined, bot: this.testing && q.get('bot') === '1' }, world.track);
    const saved = this.store.data.records[track]?.ghost;
    this.ghost = !e && this.mode === 'trial' && saved ? new GhostPlayer(saved) : null;
    world.setRace(this.race, this.ghost?.ghost.car ?? null);
    this.stage = 'race';
    this.paused = false;
    this.accumulator = this.resultsIn = this.laps = 0;
    this.lastCount = 4;
    this.startedLap = this.record = false;
    this.outcome = this.lastOut = null;
    this.cutBeep = 0;
    this.recorder.reset();
    this.router.clear();
    this.hud.begin(this.race, e?.kind === 'hotlap' ? hotLapTargets(e.track, difficulty)[2] : 0);
    this.input.mute(true);
    this.audio.music(def.theme);
    this.audio.startRace(this.race);
    this.calls = [...(e?.radio ?? [])];
    this.onRadio = 0;
    this.audio.loadVoices(this.calls.map((c) => c.clip));
    this.race.start();
    world.update(this.race, 1, 0, { lookBack: false, streaks: false, ghost: null });
    this.lastFrame = 0;
    this.frameTimes.length = 0;
  }

  private endRace(): void {
    this.audio.stopRace();
    this.hud.hide();
    this.world?.clearCars();
    this.race = null;
    this.calls = [];
    this.paused = false;
  }

  private pause(notice: string | null): void {
    if (this.stage !== 'race' || this.paused || this.resultsIn < 0) return;
    this.paused = true;
    this.input.mute();
    if (this.race) this.audio.updateRace(this.race, SIM_DT, false, 0);
    this.audio.hushRadio();
    this.onRadio = Math.min(this.onRadio, 0);
    this.hud.hide();
    this.router.show(pauseScreen(this, notice), false);
  }

  resume(): void {
    this.paused = false;
    this.hud.root.hidden = false;
    this.router.clear();
    this.input.mute(true);
    this.lastFrame = 0;
  }

  /** Time Trial is endless laps against the clock, so nothing breaks there. */
  private get damage(): DamageLevel {
    return this.mode === 'trial' ? 'off' : this.store.data.settings.damage;
  }

  settingsChanged(): void {
    if (this.race && this.race.damage !== this.damage) {
      this.race.setDamage(this.damage);
      this.hud.showDamage(this.race);
    }
    this.audio.setVolumes(this.store.data.settings);
    this.applyQuality();
  }

  private applyQuality(): void {
    const forced = this.testing ? this.query.get('quality') : null, want = forced ?? this.store.data.settings.quality;
    this.frameTimes.length = 0;
    this.autoLocked = false;
    this.setLevel(want === 'auto' ? 'medium' : (want as QualityLevel));
  }

  private setLevel(l: QualityLevel): void {
    if (this.renderer.level === l && this.world) return;
    this.renderer.setQuality(l);
    this.world?.applyQuality(this.renderer.preset);
  }

  /** Auto quality: judge three seconds of frames, step once, and never bounce back up after a drop. */
  private judge(dt: number): void {
    if (this.store.data.settings.quality !== 'auto' || this.autoLocked || this.manual || (this.testing && this.query.has('quality')) || dt > 0.25) return;
    this.frameTimes.push(dt);
    const total = this.frameTimes.reduce((a, b) => a + b, 0);
    if (total < 3) return;
    const sorted = [...this.frameTimes].sort((a, b) => a - b), slow = sorted[Math.floor(sorted.length * 0.8)]!, l = this.renderer.level;
    this.frameTimes.length = 0;
    if (slow > 0.0195) {
      if (l !== 'low') this.setLevel(l === 'high' ? 'medium' : 'low');
      if (l === 'high' || l === 'low') this.autoLocked = true;
    } else if (l === 'medium') this.setLevel('high');
    else this.autoLocked = true;
  }

  // Loop

  private readonly frame = (now: number): void => {
    requestAnimationFrame(this.frame);
    const dt = this.lastFrame ? Math.min(0.25, (now - this.lastFrame) / 1000) : 1 / 60;
    this.lastFrame = now;
    if (document.hidden) return;
    if (this.manual) {
      // Tests own the clock. Keep menus responsive but do not move the race or draw.
      this.input.pads.poll(dt);
      this.handleInput();
      return;
    }
    if (this.stage === 'race' && !this.paused) this.judge(dt);
    this.tick(dt);
    this.draw();
  };

  private handleInput(): void {
    if (this.router.current) {
      this.input.race();
      this.router.handle(this.input.menu());
      return;
    }
    this.input.menu();
    for (const b of this.input.race()) {
      if (this.stage !== 'race' || !this.race) break;
      if (b === 'pause') { this.pause(null); break; }
      if (b === 'camera') {
        const cam = this.world!.camera;
        cam.mode = CAMERA_MODES[(CAMERA_MODES.indexOf(cam.mode) + 1) % CAMERA_MODES.length]!;
        cam.snap();
      }
      if (b === 'reset' && this.race.phase === 'racing') { this.race.reset(this.race.player); this.world!.camera.snap(); }
    }
  }

  private tick(dt: number): void {
    const input = this.input.poll(dt);
    this.handleInput();
    if (this.lost) return;
    if (this.stage === 'race' && this.race) this.runRace(dt, this.forced ?? input);
    else if (this.stage === 'showroom') this.showroom!.update(dt);
    else if (this.cutscene) {
      // Another screen may be in front, such as controller setup.
      if (this.router.current !== this.cutscene.screen) { this.audio.hushScene(); return; }
      this.cutscene.tick(dt);
      // The last line may have ended the scene.
      if (this.cutscene && this.world?.look) this.audio.updateScene(dt, this.world.film(this.cutscene.now, dt, this.calm.matches, this.cutscene.voice, this.cutscene.minute));
    } else this.world?.cruise(dt);
  }

  private runRace(dt: number, input: CarInput): void {
    const race = this.race!, world = this.world!, p = race.player;
    if (this.paused) {
      world.update(race, 1, 0, { lookBack: false, streaks: false, ghost: null });
      return;
    }
    this.lastInput = input;
    this.accumulator += dt;
    let steps = 0, impact = 0;
    while (this.accumulator >= SIM_DT - 1e-9 && steps < MAX_STEPS_PER_FRAME) {
      race.step(SIM_DT, input);
      this.accumulator -= SIM_DT;
      steps++;
      impact = Math.max(impact, p.car.impact);
      this.afterStep(race);
    }
    if (steps === MAX_STEPS_PER_FRAME) this.accumulator = 0;

    if (race.phase === 'countdown') {
      const n = Math.ceil(race.countdown);
      if (n !== this.lastCount && n > 0) { this.lastCount = n; this.hud.setCount(String(n)); this.audio.beep(false); }
    } else if (this.lastCount > 0) {
      this.lastCount = 0;
      this.hud.setCount('GO');
      this.audio.beep(true);
    }

    // Tick down the last three seconds for whoever is about to be cut.
    const left = race.phase === 'racing' && p.position === race.running ? Math.ceil(race.nextCut - race.time) : 0;
    if (left !== this.cutBeep) {
      this.cutBeep = left;
      if (left > 0 && left <= 3) this.audio.beep(false);
    }

    this.feedback(impact, p.bump, dt);
    p.car.impact = impact;
    p.bump = 0;
    const settings = this.store.data.settings;
    const g = this.ghost && this.startedLap ? this.ghost.at(race.time - p.lapStart) : null;
    world.viewport = this.renderer.height;
    world.camera.shakeAmount = settings.shake && !this.calm.matches ? 1 : 0;
    world.update(race, this.accumulator / SIM_DT, dt, { lookBack: this.input.lookBack, streaks: !this.calm.matches, ghost: g ? { ...g, u: this.nearest(g.x, g.z) } : null });
    this.hud.update(race, this.store.data.records[race.def.id]?.lap ?? 0, settings, dt);
    this.audio.updateRace(race, dt, true, race.phase === 'countdown' ? input.throttle : p.input.throttle);

    this.radio(race, dt);
    if (this.resultsIn > 0) {
      this.resultsIn -= dt;
      if (this.resultsIn <= 0) {
        this.resultsIn = -1;
        this.hud.hide();
        this.input.mute();
        this.router.show(this.outcome ? storyResultScreen(this, this.outcome) : resultsScreen(this, { race, record: this.record, best: p.bestLap }), false);
      }
    }
  }

  /** Plays each of an event's radio calls once, one at a time. */
  private radio(race: Race, dt: number): void {
    this.onRadio -= dt;
    const call = this.calls[0], p = race.player;
    if (!call || this.onRadio > 0 || race.phase !== 'racing') return;
    if (!callDue(call, { time: race.time, lap: Math.max(0, p.progress) / race.track.n, nextCut: race.nextCut, quiet: -this.onRadio, ahead: (n) => race.cars.some((c) => c.name === n && c.position > p.position) })) return;
    this.calls.shift();
    this.onRadio = spokenSeconds(call.clip, call.says) + 0.5;
    this.hud.radio(call.who, clean(call.says), this.onRadio + 0.8);
    this.audio.radio(call.clip);
  }

  private ghostHint = -1;
  private nearest(x: number, z: number): number {
    const s = this.world!.track.samples, n = s.length;
    let best = 0, d = Infinity;
    const from = this.ghostHint < 0 ? 0 : this.ghostHint - 30, to = this.ghostHint < 0 ? n - 1 : this.ghostHint + 30;
    for (let q = from; q <= to; q++) {
      const i = (q + n) % n, e = (s[i]!.x - x) ** 2 + (s[i]!.z - z) ** 2;
      if (e < d) { d = e; best = i; }
    }
    this.ghostHint = d > 900 ? -1 : best;
    const a = s[best]!;
    return best + ((x - a.x) * a.tx + (z - a.z) * a.tz) / this.world!.track.ds;
  }

  /** Lap bookkeeping, checked after every sim step so times are exact. */
  private afterStep(race: Race): void {
    const p = race.player;
    this.lapDone(race);
    if (race.lastOut !== this.lastOut) {
      this.lastOut = race.lastOut;
      if (race.phase === 'racing') this.hud.say(`${race.lastOut!.name} is out`, 'info', 2.5);
      this.audio.thud(9);
    }
    if (race.phase !== 'finished' || this.resultsIn) return;
    if (this.event) this.outcome = this.settle(this.event, race);
    const text = race.lastOut ? (p.outAt ? 'You are out' : 'Last one running') : race.mode === 'trial' ? `Best lap  ${formatTime(p.bestLap)}` : `Finished ${ordinal(p.position)}`;
    this.hud.say(text, 'good', RESULTS_DELAY);
    this.resultsIn = RESULTS_DELAY;
    this.audio.chime(!this.outcome || this.outcome.stars > 0);
  }

  /** Saves the stars for a finished event at once, and works out what they opened. */
  private settle(event: StoryEvent, race: Race): StoryOutcome {
    const p = this.store.data.story, i = episodeOf(event), main = EPISODES[i]!.events[2], next = EPISODES[i + 1];
    const strength = storyStrength(event, this.store.data.last.difficulty), stars = starsFor(event, strength, race.player);
    const before = { cars: storyCars(p), main: eventOpen(p, main), next: next && episodeOpen(p, i + 1), won: starsOf(p, event.id) > 0 };
    if (stars > starsOf(p, event.id)) { p[event.id] = stars; this.store.save(); }
    const opened = storyCars(p).filter((c) => !before.cars.includes(c)).map((c) => `${carById(c).name} is yours to drive`);
    if (!before.main && eventOpen(p, main)) opened.push(`Main event open: ${main.name}`);
    if (next && !before.next && episodeOpen(p, i + 1)) opened.push(`Episode ${i + 2} open: ${next.name}`);
    return { event, race, stars, strength, opened, champion: !next && event === main && stars > 0 && !before.won };
  }

  private lapDone(race: Race): void {
    const p = race.player;
    if (!this.startedLap) {
      if (p.nextCheckpoint === 0) return;
      this.startedLap = true;
    }
    if (p.lapsDone > this.laps) {
      this.laps = p.lapsDone;
      const lap = p.lastLap, old = this.store.data.records[race.def.id]?.lap;
      const ghost = this.recorder.finish(p.def.id, lap);
      this.recorder.reset();
      this.ghostHint = -1;
      const record = this.store.submitLap(race.def.id, p.def.id, lap, ghost);
      this.record ||= record;
      if (!this.event && race.mode === 'trial' && record && ghost) {
        this.ghost = new GhostPlayer(ghost);
        this.world!.setGhost(ghost.car);
      }
      const delta = old ? ` (${lap < old ? '-' : '+'}${Math.abs(lap - old).toFixed(3)})` : '';
      if (race.phase !== 'finished') {
        this.hud.say(`${record ? 'New best lap' : `Lap ${this.laps}`}  ${formatTime(lap)}${delta}${this.laps === race.laps - 1 ? '  Final lap' : ''}`, record ? 'good' : 'info', 3);
        this.audio.chime(record);
      }
    }
    if (race.phase === 'racing') this.recorder.record(race.time - p.lapStart, p.car.x, p.car.z, p.car.yaw);
  }

  /** Sound and vibration for hits, drifting and boost. */
  private feedback(wall: number, bump: number, dt: number): void {
    const c = this.race!.player.car, on = this.store.data.settings.vibration && this.input.kind !== 'keyboard';
    const hit = Math.max(wall, bump);
    if (hit > 2.5) {
      this.audio.thud(hit);
      if (on) this.input.pads.rumble(hit * 0.06, hit * 0.04, 160);
      this.rumbleIn = 0.16;
      if (bump > 3) this.world!.camera.bump(bump * 0.04);
    }
    this.rumbleIn -= dt;
    if (on && this.rumbleIn <= 0 && (c.boosting || c.drifting)) {
      this.input.pads.rumble(c.boosting ? 0.3 : 0.05, c.boosting ? 0.35 : 0.12 + c.slip * 0.4, 120);
      this.rumbleIn = 0.1;
    }
  }

  private draw(): void {
    if (this.lost) return;
    if (this.stage === 'showroom') {
      const s = this.showroom!;
      s.camera.aspect = window.innerWidth / Math.max(1, window.innerHeight);
      s.camera.updateProjectionMatrix();
      this.renderer.render(s.scene, s.camera);
    } else if (this.world) {
      const cam = this.world.camera.camera, aspect = window.innerWidth / Math.max(1, window.innerHeight);
      if (cam.aspect !== aspect) { cam.aspect = aspect; cam.updateProjectionMatrix(); }
      this.renderer.render(this.world.scene, cam, this.world.exposure, this.world.look, this.cutscene?.now);
    }
  }

  private hooks(): void {
    const w = window as unknown as { __overdrive: object };
    w.__overdrive = {
      getState: () => ({
        stage: this.stage, screen: this.router.current?.name ?? null, focus: this.router.focus.current?.dataset.nav ?? null, paused: this.paused, device: this.input.kind,
        camera: this.world?.camera.mode, missing: this.models.missing, ghost: this.ghost?.ghost.lap ?? null,
        fx: this.world ? { smoke: this.world.smoke.alive, sparks: this.world.sparks.alive, skid: this.world.skid.laid, streaks: this.world.streaks.strength, fov: this.world.camera.camera.fov } : null,
        input: { ...this.lastInput },
        race: this.race && {
          track: this.race.def.id, mode: this.race.mode, phase: this.race.phase, time: this.race.time, countdown: this.race.countdown, n: this.race.track.n, running: this.race.running, nextCut: this.race.nextCut,
          cars: this.race.cars.map((r) => ({ name: r.name, car: r.def.id, original: this.models.cars[r.def.id].original, ...r.car, progress: r.progress, laps: r.lapsDone, position: r.position, best: r.bestLap, finish: r.finishTime, resets: r.resets, out: r.outAt, damage: { ...r.damage }, wear: { ...r.wear } })),
        },
      }),
      /** Steps input, sim, effects and HUD in 1/60 s frames without waiting or drawing. */
      advance: (seconds: number) => { this.manual = true; for (let t = 0; t < seconds - 1e-6; t += 1 / 60) this.tick(1 / 60); },
      setInput: (i: Partial<CarInput> | null) => { this.forced = i ? { ...idleInput(), ...i } : null; },
      setCar: (i: Partial<Race['player']['car']>) => { const r = this.race!.player; Object.assign(r.car, i); r.px = r.car.x; r.pz = r.car.z; r.pyaw = r.car.yaw; },
      setCamera: (m: 'chase' | 'far' | 'hood') => { this.world!.camera.mode = m; this.world!.camera.snap(); },
      free: (p: [number, number, number], t: [number, number, number]) => { const c = this.world!.camera.camera; c.position.set(...p); c.lookAt(...t); this.draw(); },
      angle: (a: number) => { this.showroom?.setAngle(a); this.showroom?.update(0); },
      renderOnce: () => this.draw(),
      /** Jumps to a moment of a cutscene, for looking at one shot at a time. */
      scene: (id: string, shot: number, t: number) => {
        const s = SCENES.find((x) => x.id === id)!, i = Number(id[2]) - 1, ev = EPISODES[i]!.events[id.endsWith('open') ? 0 : id.endsWith('end') ? 2 : Number(id[4]) - 1]!;
        this.manual = true;
        if (this.cutscene?.id !== id) this.play(ev, [[s, ev.track]], () => {});
        this.cutscene!.jump(shot, t);
      },
      realtime: () => { this.manual = false; this.lastFrame = 0; },
      info: () => ({ ...this.renderer.info(), audio: this.audio.info() }),
    };
  }
}

const nextPaint = () => new Promise<void>((r) => requestAnimationFrame(() => setTimeout(r, 0)));
