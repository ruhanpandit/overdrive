import type { CarId } from '../../data/cars';
import type { StoryEvent } from '../../data/story';
import type { TrackId } from '../../data/tracks';
import type { InputManager } from '../../input/manager';
import type { Store } from '../../save/storage';
import type { Race, RaceMode } from '../../sim/race';
import type { Router } from '../router';

/** What menu screens may ask of the game. */
export interface GameApi {
  readonly store: Store;
  readonly input: InputManager;
  readonly router: Router;
  mode: RaceMode;
  goStart(): void;
  goTracks(mode?: RaceMode): void;
  goCars(): void;
  previewCar(id: CarId): void;
  chooseTrack(id: TrackId): void;
  /** The story event being played, if any. */
  readonly event: StoryEvent | null;
  goStory(): void;
  openEvent(e: StoryEvent): void;
  /** Plays an event's cutscenes again. */
  watchAgain(e: StoryEvent): void;
  /** Clears stars, story cars and seen cutscenes. Best laps and settings stay. */
  restartSeason(): void;
  /** From the results back to the season, by way of a closing scene if there is a new one. */
  leaveResults(): void;
  /** Leaves a race: back to the season from the story, otherwise to the menu. */
  quit(): void;
  startRace(): void;
  resume(): void;
  settingsChanged(): void;
}

export interface FinishSummary { race: Race; record: boolean; best: number }
