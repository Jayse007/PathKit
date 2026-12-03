// Which Tour buttons are enabled, and what each is called (Requirements 16.1, 16.4, 16.11).
// Pure: no DOM, no state. App code, no PathKit.

export type TourStatus = 'idle' | 'playing' | 'paused';

export interface TourButtonState {
  readonly enabled: boolean;
  /** The accessible name and the tooltip text of the button. */
  readonly name: string;
}

export interface TourButtonStates {
  readonly play: TourButtonState;
  readonly pause: TourButtonState;
  readonly stop: TourButtonState;
}

/** The sentence a screen reader gets while the Tour locks the other controls. */
export const TOUR_LOCKED_STATUS_TEXT = 'Tour is playing: the other controls are locked.';

function failUnknown(fn: string, status: unknown): never {
  throw new Error(`${fn}: unknown Tour status ${String(status)}`);
}

/** Play: enabled when idle or paused (the name changes). Pause: only while playing. Stop: while playing or paused. */
export function tourButtonStates(status: TourStatus): TourButtonStates {
  switch (status) {
    case 'idle':
      return {
        play: { enabled: true, name: 'Start tour' },
        pause: { enabled: false, name: 'Pause tour' },
        stop: { enabled: false, name: 'Stop tour' },
      };
    case 'playing':
      return {
        play: { enabled: false, name: 'Start tour' },
        pause: { enabled: true, name: 'Pause tour' },
        stop: { enabled: true, name: 'Stop tour' },
      };
    case 'paused':
      return {
        play: { enabled: true, name: 'Resume tour' },
        pause: { enabled: false, name: 'Pause tour' },
        stop: { enabled: true, name: 'Stop tour' },
      };
    default:
      return failUnknown('tourButtonStates', status);
  }
}

/** Text of the visually hidden status element: empty when idle, the locked sentence while playing or paused. */
export function tourLockedStatusText(status: TourStatus): string {
  switch (status) {
    case 'idle':
      return '';
    case 'playing':
    case 'paused':
      return TOUR_LOCKED_STATUS_TEXT;
    default:
      return failUnknown('tourLockedStatusText', status);
  }
}
