import type { Sound, Theme } from '../data/film/lang';
import type { ThemeId } from '../data/tracks';
import type { Race } from '../sim/race';
import { EngineVoice } from './engine';
import { Mixer } from './mixer';
import { renderSong } from './music';
import { SceneSounds, type Heard, type SceneOptions } from './scene';
import { blip, burst, NoiseLoop } from './sfx';

interface RaceSounds { engine: EngineVoice; rival: EngineVoice | null; squeal: NoiseLoop; wind: NoiseLoop; scrape: NoiseLoop; boost: NoiseLoop; wasBoosting: boolean; scraping: number }

/** All sound is synthesised. Nothing exists until the player's first input. */
export class AudioSystem {
  private mix: Mixer | null = null;
  private failed = false;
  private race: RaceSounds | null = null;
  private pendingRace: Race | null = null;
  private readonly songs = new Map<ThemeId, Promise<AudioBuffer>>();
  private playing: { theme: ThemeId; src: AudioBufferSourceNode; gain: GainNode } | null = null;
  private wanted: ThemeId | null = null;
  private volumes = { master: 0.8, music: 0.6, effects: 0.8 };
  private hidden = false;
  private scene: SceneSounds | null = null;
  private speaking = '';
  private readonly voices = new Map<string, Promise<AudioBuffer | null>>();
  /** Lines spoken so far, for tests. */
  private spoken = 0;

  /** Call from a user gesture. Safe to call often. */
  unlock(): void {
    if (this.failed) return;
    if (!this.mix) {
      // Creating a context before the browser counts a gesture logs a warning, so wait for one.
      if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
      try {
        this.mix = new Mixer();
      } catch {
        this.failed = true;
        return;
      }
      this.setVolumes(this.volumes);
      if (this.wanted) this.music(this.wanted);
      if (this.pendingRace) this.startRace(this.pendingRace);
    }
    if (this.mix.ctx.state === 'suspended' && !this.hidden) void this.mix.ctx.resume().catch(() => {});
  }

  setHidden(hidden: boolean): void {
    this.hidden = hidden;
    if (!this.mix) return;
    void (hidden ? this.mix.ctx.suspend() : this.mix.ctx.resume()).catch(() => {});
  }

  setVolumes(v: { master: number; music: number; effects: number }): void {
    this.volumes = { master: v.master, music: v.music, effects: v.effects };
    if (!this.mix) return;
    const t = this.mix.ctx.currentTime;
    this.mix.master.gain.setTargetAtTime(v.master ** 1.6, t, 0.02);
    this.mix.music.gain.setTargetAtTime(this.scene ? 0 : v.music ** 1.6 * 0.55, t, 0.02);
    if (this.scene) this.scene.score.volume = v.music ** 1.6 * 0.9;
    this.mix.effects.gain.setTargetAtTime(v.effects ** 1.6 * 0.9, t, 0.02);
  }

  music(theme: ThemeId): void {
    this.wanted = theme;
    const mix = this.mix;
    if (!mix || this.playing?.theme === theme) return;
    if (!this.songs.has(theme)) {
      this.songs.set(theme, renderSong(theme));
      // About 9 MB each: keep the menu's and the latest three.
      const old = [...this.songs.keys()].filter((k) => k !== 'city' && k !== theme && k !== this.playing?.theme);
      if (this.songs.size > 4 && old[0]) this.songs.delete(old[0]);
    }
    void this.songs.get(theme)!.then((buffer) => {
      if (this.wanted !== theme || this.playing?.theme === theme) return;
      const t = mix.ctx.currentTime, old = this.playing;
      if (old) {
        old.gain.gain.setTargetAtTime(0, t, 0.25);
        old.src.stop(t + 1.2);
      }
      const src = mix.ctx.createBufferSource(), gain = mix.ctx.createGain();
      src.buffer = buffer;
      src.loop = true;
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(1, t + 0.8);
      src.connect(gain).connect(mix.music);
      mix.begin(src);
      this.playing = { theme, src, gain };
    }).catch(() => this.songs.delete(theme));
  }

  startRace(race: Race): void {
    this.stopRace();
    this.pendingRace = race;
    const m = this.mix;
    if (!m) return;
    this.race = {
      engine: new EngineVoice(m, race.player.def.electric, 1),
      rival: race.cars.length > 1 ? new EngineVoice(m, false, 0.5, 1.12) : null,
      squeal: new NoiseLoop(m, 'bandpass', 1500, 7), wind: new NoiseLoop(m, 'bandpass', 520, 0.6),
      scrape: new NoiseLoop(m, 'bandpass', 2600, 1.4), boost: new NoiseLoop(m, 'bandpass', 900, 1.1),
      wasBoosting: false, scraping: 0,
    };
  }

  stopRace(): void {
    this.pendingRace = null;
    this.hushRadio();
    const r = this.race;
    if (!r) return;
    for (const s of [r.engine, r.rival, r.squeal, r.wind, r.scrape, r.boost]) s?.stop();
    this.race = null;
  }

  /** Follows the player's car each frame. `active` is false while paused. */
  updateRace(race: Race, dt: number, active: boolean, throttle: number): void {
    const s = this.race, c = race.player.car;
    if (!s || dt <= 0) return;
    const on = active ? 1 : 0, v = Math.abs(c.vf) / race.player.def.params.vTop;
    s.engine.update(dt, v, throttle, c.boosting, on);
    s.squeal.set(on * (c.vf > 8 ? Math.min(0.5, Math.max(0, c.slip - 0.1) * 1.7) : 0), 0.85 + v * 0.35);
    s.wind.set(on * v * v * 0.2, 0.7 + v);
    s.boost.set(on * (c.boosting ? 0.4 : 0), c.boosting ? 1.7 : 0.7);
    s.scraping = c.hit ? 0.12 : Math.max(0, s.scraping - dt);
    s.scrape.set(on * (s.scraping > 0 && Math.abs(c.vf) > 4 ? 0.32 : 0));
    if (c.boosting && !s.wasBoosting && this.mix) burst(this.mix, 2600, 0.5, 0.45, 'bandpass');
    s.wasBoosting = c.boosting;
    if (s.rival) {
      let best = race.cars[1]!, near = Infinity;
      for (const r of race.cars) {
        if (r.isPlayer || r.gone) continue;
        const d = Math.hypot(r.car.x - c.x, r.car.z - c.z);
        if (d < near) { near = d; best = r; }
      }
      s.rival.update(dt, best.car.vf / best.def.params.vTop, best.input.throttle, best.car.boosting, best.gone ? 0 : on / (1 + (near / 9) ** 2));
    }
  }

  /** Fetches recordings ahead of time and forgets the ones before. */
  loadVoices(clips: string[]): void {
    const m = this.mix;
    this.voices.clear();
    if (!m) return;
    for (const id of clips) {
      this.voices.set(id, fetch(`${import.meta.env.BASE_URL}assets/voice/${id}.mp3`).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(id)))).then((b) => m.ctx.decodeAudioData(b)).catch(() => null));
    }
  }

  /** Starts the sound of a cutscene and fetches its voices. The track's own music is silent until `endScene`. */
  startScene(theme: ThemeId, clips: string[]): void {
    this.endScene();
    const m = this.mix;
    if (!m) return;
    this.scene = new SceneSounds(m, theme);
    this.setVolumes(this.volumes);
    this.loadVoices(clips);
  }

  /** Any new view. Whoever is speaking carries on. */
  sceneShot(electric: boolean[], opts: SceneOptions): void {
    this.scene?.shot(electric, opts);
  }

  cue(what: Sound): void { this.scene?.cue(what); }
  /** A theme, or how loud it is. */
  score(theme: Theme | null, level: number | null): void { const s = this.scene?.score; if (theme) { s?.play(theme); s?.level(level ?? 1); } else if (level !== null) s?.level(level); }

  /** Speaks a line, or falls silent without one. */
  say(clip: string): void {
    const s = this.scene;
    if (!s) return;
    s.quiet();
    this.speaking = clip;
    if (!clip) return;
    void this.voices.get(clip)?.then((buffer) => {
      // The player may have moved on while it loaded.
      if (this.scene !== s || this.speaking !== clip) return;
      if (buffer) { s.say(buffer); this.spoken++; } else s.chirp();
    });
  }

  /** A call from the pits, over the noise of the race. */
  radio(clip: string): void {
    const m = this.mix, race = this.race;
    if (!m || !race) return;
    this.hushRadio();
    burst(m, 2600, 0.1, 0.16, 'bandpass');
    void this.voices.get(clip)?.then((buffer) => {
      if (!buffer || this.race !== race) return;
      const src = m.ctx.createBufferSource(), gain = m.ctx.createGain();
      src.buffer = buffer;
      gain.gain.value = 2.1;
      src.connect(gain).connect(m.effects);
      m.begin(src);
      this.caller = src;
      this.spoken++;
    });
  }
  private caller: AudioBufferSourceNode | null = null;
  hushRadio(): void {
    try { this.caller?.stop(); } catch { /* already over */ }
    this.caller = null;
  }

  updateScene(dt: number, heard: Heard[]): void {
    this.scene?.update(dt, heard, 78);
  }

  hushScene(): void {
    this.speaking = '';
    this.scene?.hush();
  }

  endScene(): void {
    if (!this.scene) return;
    this.scene.stop();
    this.scene = null;
    this.speaking = '';
    this.setVolumes(this.volumes);
  }

  thud(strength: number): void {
    if (!this.mix) return;
    blip(this.mix, 120, 0.22, Math.min(0.8, 0.12 + strength * 0.05), 'sine', 40);
    burst(this.mix, 900, 0.16, Math.min(0.6, strength * 0.05));
  }
  beep(go: boolean): void {
    if (this.mix) blip(this.mix, go ? 1046 : 523, go ? 0.6 : 0.18, 0.22, 'square');
  }
  tick(kind: 'move' | 'confirm' | 'back'): void {
    if (!this.mix) return;
    if (kind === 'move') blip(this.mix, 980, 0.04, 0.09, 'triangle');
    else if (kind === 'confirm') blip(this.mix, 660, 0.12, 0.13, 'square', 1320);
    else blip(this.mix, 520, 0.12, 0.11, 'square', 300);
  }
  chime(record: boolean): void {
    if (!this.mix) return;
    blip(this.mix, 784, 0.16, 0.14, 'triangle');
    if (record) blip(this.mix, 1175, 0.4, 0.16, 'triangle', 1568);
  }

  info() {
    return { state: this.mix?.ctx.state ?? 'off', sources: this.mix?.sources ?? 0, song: this.playing?.theme ?? null, scene: !!this.scene, score: this.scene?.score.playing ?? null, spoken: this.spoken };
  }
}
