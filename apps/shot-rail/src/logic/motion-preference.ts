// Reduced motion (task 49.1, Requirements 19.5, 19.6). Pure: no DOM, no window.matchMedia, no clock, no I/O.
// The view reads the system setting and passes it in as an argument.
//
// This decides the duration of interface transitions only (for example a panel opening). It is never read by
// the playback, the Timeline's frame stepping or the Frame_Remap, so the Subject's eased speed profile is the
// same whether reduced is true or false (Requirement 19.6).

const NO_DURATION_MS = 0;

/**
 * The duration in milliseconds an interface transition should take: 0 when reduced motion is on (the change
 * jumps), otherwise `baseMs`. Throws a RangeError when `baseMs` is negative or not a finite number.
 */
export function transitionMs(baseMs: number, reduced: boolean): number {
  if (!Number.isFinite(baseMs) || baseMs < NO_DURATION_MS) {
    throw new RangeError(`transitionMs: baseMs must be a finite number of at least 0, got ${baseMs}`);
  }
  return reduced ? NO_DURATION_MS : baseMs;
}
