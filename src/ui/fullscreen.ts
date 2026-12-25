/** Full screen for the whole page. Browsers only allow it right after a key press or a click, never from a controller. */
type Lockable = Navigator & { keyboard?: { lock?: (keys: string[]) => Promise<void>; unlock?: () => void } };

let asked = false;
export const canFullscreen = (): boolean => !!document.fullscreenEnabled;
export const isFullscreen = (): boolean => !!document.fullscreenElement;

/** Resolves to false if the browser refused. */
export async function toggleFullscreen(): Promise<boolean> {
  try {
    if (isFullscreen()) {
      asked = true;
      await document.exitFullscreen();
    } else {
      await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
      // Where supported, a tap of Escape then reaches the game, and holding it leaves full screen.
      await (navigator as Lockable).keyboard?.lock?.(['Escape'])?.catch(() => {});
    }
    return true;
  } catch {
    asked = false;
    return false;
  }
}

/** Runs when the browser leaves full screen without being asked by the game, as Escape does in some browsers. */
export function onLeftFullscreen(run: () => void): void {
  document.addEventListener('fullscreenchange', () => {
    if (isFullscreen()) return;
    (navigator as Lockable).keyboard?.unlock?.();
    if (!asked) run();
    asked = false;
  });
}
