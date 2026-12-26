import type { CarId } from '../../data/cars';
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
  startRace(): void;
  resume(): void;
  settingsChanged(): void;
}

export interface FinishSummary { race: Race; record: boolean; best: number }
