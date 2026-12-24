export type ThemeId = 'city' | 'desert' | 'stadium';
export type TrackId = 'neon-city' | 'desert-run' | 'overdrive-oval';
/** [x, z, y, width] in metres. The curve is closed and sample 0 is the start line. */
export type TrackPoint = [x: number, z: number, y: number, width: number];

export interface TrackDef {
  id: TrackId;
  name: string;
  blurb: string;
  theme: ThemeId;
  laps: number;
  points: TrackPoint[];
}

export const TRACKS: TrackDef[] = [
  {
    id: 'neon-city', name: 'Neon City', theme: 'city', laps: 3,
    blurb: 'Night. Tight blocks between towers of lit windows.',
    points: [[0, 0, 0, 18], [0, 180, 0, 18], [0, 360, 0, 18], [45, 450, 0, 17], [150, 480, 2, 16], [260, 450, 6, 16], [300, 360, 10, 16], [370, 290, 12, 16], [480, 290, 12, 17], [580, 250, 8, 17], [610, 150, 3, 17], [570, 50, 0, 16], [470, 10, 0, 16], [400, -60, 0, 16], [390, -170, 0, 17], [310, -240, 0, 17], [190, -240, 0, 17], [60, -215, 0, 18], [5, -120, 0, 18]],
  },
  {
    id: 'desert-run', name: 'Desert Run', theme: 'desert', laps: 3,
    blurb: 'Dusk. Long sweepers over rolling ground.',
    points: [[0, 0, 0, 20], [20, 220, 2, 20], [60, 430, 8, 20], [170, 560, 16, 18], [330, 570, 24, 18], [440, 470, 28, 18], [560, 400, 24, 18], [700, 440, 16, 19], [830, 400, 10, 19], [880, 270, 6, 19], [810, 150, 4, 18], [670, 120, 8, 18], [560, 40, 12, 18], [570, -110, 8, 18], [480, -220, 4, 18], [330, -230, 2, 18], [230, -150, 0, 18], [120, -190, 0, 19], [25, -140, 0, 20]],
  },
  {
    id: 'overdrive-oval', name: 'Overdrive Oval', theme: 'stadium', laps: 3,
    blurb: 'Floodlit stadium. Wide, banked in light and flat-out.',
    points: [[0, -250, 0, 24], [0, 0, 0, 24], [0, 250, 0, 24], [55, 390, 0, 25], [180, 450, 0, 26], [305, 390, 0, 25], [360, 250, 0, 24], [360, 0, 0, 24], [360, -250, 0, 24], [305, -390, 0, 25], [180, -450, 0, 26], [55, -390, 0, 25]],
  },
];

export const trackById = (id: string): TrackDef => TRACKS.find((t) => t.id === id) ?? TRACKS[0]!;
