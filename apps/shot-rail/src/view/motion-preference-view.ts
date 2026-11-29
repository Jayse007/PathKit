// Reduced-motion wiring (task 49.1, Requirements 19.5, 19.6). Reads the system setting through
// window.matchMedia, keeps a data attribute on <html> in step with it, and listens for changes. It touches the
// DOM, so no test imports this file. The decision itself is the pure transitionMs in ../logic/motion-preference.ts.
//
// The index.html CSS has a prefers-reduced-motion rule, and the same rule for the data attribute. Nothing here
// runs per frame, and nothing here reads or changes playback, the Timeline or the Frame_Remap.

import { transitionMs } from '../logic/motion-preference.js';

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';
const REDUCED_MOTION_ATTRIBUTE = 'data-reduced-motion';

export interface MotionPreference {
  /** true while the system asks for reduced motion. */
  reduced(): boolean;
  /** The duration for an interface transition of `baseMs`: 0 while reduced, otherwise `baseMs`. */
  transitionMs(baseMs: number): number;
}

/** Never returns null. When matchMedia is missing, reduced is false and nothing is listened to. */
export function createMotionPreference(): MotionPreference {
  const query: MediaQueryList | null =
    typeof window.matchMedia === 'function' ? window.matchMedia(REDUCED_MOTION_QUERY) : null;
  let reduced = query !== null && query.matches;

  const apply = (): void => {
    document.documentElement.setAttribute(REDUCED_MOTION_ATTRIBUTE, reduced ? 'true' : 'false');
  };
  apply();

  if (query !== null) {
    query.addEventListener('change', (event: MediaQueryListEvent) => {
      reduced = event.matches;
      apply();
    });
  }

  return {
    reduced: () => reduced,
    transitionMs: (baseMs: number) => transitionMs(baseMs, reduced),
  };
}
