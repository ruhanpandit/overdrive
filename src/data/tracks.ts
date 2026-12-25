export type ThemeId = 'city' | 'desert' | 'stadium' | 'harbor' | 'sky' | 'garden' | 'polar' | 'reactor' | 'orbit';
export type TrackId = 'neon-city' | 'desert-run' | 'overdrive-oval' | 'harbor-nine' | 'reactor-loop' | 'glasshouse' | 'skybridge' | 'polar-array' | 'orbital-ring';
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

/** Three lobes, rising and falling once around each. */
const ORBIT: TrackPoint[] = Array.from({ length: 24 }, (_, i) => {
  const a = (i / 24) * Math.PI * 2 + 0.2, r = 370 + 62 * Math.cos(3 * a), round = (v: number) => Math.round(v);
  return [round(Math.sin(a) * r), round(Math.cos(a) * r), round(9 - 9 * Math.cos(3 * a)), 21];
});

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
    blurb: 'Floodlit stadium. Wide, fast and flat-out.',
    points: [[0, -250, 0, 24], [0, 0, 0, 24], [0, 250, 0, 24], [55, 390, 0, 25], [180, 450, 0, 26], [305, 390, 0, 25], [360, 250, 0, 24], [360, 0, 0, 24], [360, -250, 0, 24], [305, -390, 0, 25], [180, -450, 0, 26], [55, -390, 0, 25]],
  },
  {
    id: 'harbor-nine', name: 'Harbor Nine', theme: 'harbor', laps: 3,
    blurb: 'Container port. Square corners between the cranes and the water.',
    points: [[0, 0, 0, 18], [0, 170, 0, 18], [0, 330, 0, 18], [-50, 420, 0, 17], [-150, 430, 0, 17], [-225, 360, 0, 17], [-245, 240, 0, 17], [-310, 165, 0, 17], [-400, 185, 0, 17], [-440, 280, 0, 17], [-460, 390, 0, 17], [-540, 450, 0, 17], [-640, 410, 0, 17], [-670, 300, 0, 18], [-670, 120, 0, 18], [-655, -60, 0, 18], [-580, -160, 0, 17], [-440, -175, 2, 17], [-290, -140, 5, 17], [-160, -190, 3, 17], [-55, -190, 0, 17], [-5, -105, 0, 18]],
  },
  {
    id: 'reactor-loop', name: 'Reactor Loop', theme: 'reactor', laps: 3,
    blurb: 'Deep underground. A short, hot lap around a live core.',
    points: [[0, 0, 0, 18], [0, 150, 0, 18], [30, 290, 0, 17], [130, 385, -3, 17], [265, 395, -7, 17], [355, 310, -10, 17], [350, 190, -12, 16], [285, 90, -12, 16], [285, -25, -12, 16], [355, -120, -10, 16], [360, -240, -7, 17], [270, -330, -4, 17], [130, -330, 0, 17], [30, -240, 0, 18], [0, -120, 0, 18]],
  },
  {
    id: 'glasshouse', name: 'Glasshouse', theme: 'garden', laps: 3,
    blurb: 'Glowing gardens under glass. One bend runs into the next.',
    points: [[0, 0, 0, 18], [0, 160, 0, 18], [35, 285, 1, 17], [140, 330, 3, 17], [240, 275, 5, 17], [340, 240, 7, 17], [430, 300, 8, 17], [490, 410, 8, 17], [610, 440, 6, 17], [705, 360, 4, 17], [700, 240, 3, 17], [600, 165, 4, 17], [510, 85, 6, 17], [505, -40, 6, 17], [500, -170, 4, 17], [400, -245, 2, 17], [280, -225, 1, 17], [180, -205, 0, 17], [70, -235, 0, 17], [5, -125, 0, 18]],
  },
  {
    id: 'skybridge', name: 'Skybridge', theme: 'sky', laps: 3,
    blurb: 'A highway above the clouds. Fast, wide and a long way down.',
    points: [[0, 0, 0, 20], [0, 220, 4, 20], [40, 420, 14, 20], [170, 540, 26, 19], [350, 560, 34, 19], [500, 470, 36, 19], [570, 320, 30, 19], [690, 230, 24, 19], [850, 230, 18, 20], [960, 130, 12, 20], [940, -40, 8, 20], [810, -130, 10, 19], [640, -115, 14, 19], [500, -180, 14, 19], [390, -300, 8, 19], [230, -330, 2, 20], [80, -270, 0, 20], [10, -140, 0, 20]],
  },
  {
    id: 'polar-array', name: 'Polar Array', theme: 'polar', laps: 3,
    blurb: 'Ice fields under the aurora. Climbs, drops and tight turns.',
    points: [[0, 0, 0, 18], [0, 180, 0, 18], [-20, 350, 6, 17], [-110, 450, 12, 17], [-235, 435, 18, 17], [-310, 335, 22, 17], [-415, 280, 24, 17], [-520, 335, 20, 17], [-610, 430, 14, 17], [-725, 430, 10, 17], [-790, 330, 6, 17], [-760, 210, 4, 17], [-655, 145, 6, 17], [-590, 50, 10, 17], [-605, -80, 12, 17], [-545, -190, 8, 17], [-425, -220, 4, 17], [-310, -160, 2, 17], [-190, -160, 0, 17], [-80, -210, 0, 17], [-5, -130, 0, 18]],
  },
  {
    id: 'orbital-ring', name: 'Orbital Ring', theme: 'orbit', laps: 3,
    blurb: 'A three-sided station in open space. Flat-out if you dare.',
    points: ORBIT,
  },
];

export const trackById = (id: string): TrackDef => TRACKS.find((t) => t.id === id) ?? TRACKS[0]!;
