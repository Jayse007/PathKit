// Names and tooltips of the icon-only controls (task 36.4.5a, design R9; Requirements 18.1, 18.2). Pure: no DOM.
//
// An icon-only control (step back, play or pause, step forward, and the x on a camera chip) has no visible text,
// so its accessible name and its tooltip carry the key where it has one, for example "Play (Space)". The Hint
// line copies the tooltip. The keys are read from the key map (logic/key-map.ts) and written as words here;
// a key with no word in KEY_WORDS throws, so a key changed in the key map cannot silently leave a wrong name.

import { PRIMARY_KEYS } from '../logic/key-map.js';
import type { KeyAction } from '../logic/key-map.js';

/** How a key is written in a name. Only the keys the icon-only controls use. */
const KEY_WORDS: Readonly<Record<string, string>> = {
  ' ': 'Space',
  ArrowLeft: 'Left arrow',
  ArrowRight: 'Right arrow',
};

const STEP_BACK_NOTE = 'Go back one frame and pause.';
const STEP_FORWARD_NOTE = 'Go forward one frame and pause.';
const PLAY_NOTE = 'Play the shot from the current frame, at 30 frames per second. It stops at the last frame.';
const PAUSE_NOTE = 'Pause on the current frame.';

export type IconButtonId = 'step-back' | 'play' | 'step-forward';

export interface IconButtonText {
  /** The accessible name (aria-label), with the key where there is one. */
  readonly name: string;
  /** The tooltip (title): the name, then what the control does. */
  readonly tooltip: string;
}

function keyWord(action: KeyAction): string {
  const row = PRIMARY_KEYS.find((r) => r.action === action);
  if (row === undefined) throw new Error(`iconButtonText: the key map has no key for "${action}"`);
  const word = KEY_WORDS[row.key];
  if (word === undefined) throw new Error(`iconButtonText: no name for the key "${row.key}" of "${action}"`);
  return word;
}

/**
 * The accessible name and tooltip of the step back, play (or pause) and step forward buttons. `playing` only
 * matters for the play button, which becomes "Pause (Space)" while the shot is playing.
 */
export function iconButtonText(id: IconButtonId, playing: boolean): IconButtonText {
  switch (id) {
    case 'step-back': {
      const name = `Step back (${keyWord('step-back')})`;
      return { name, tooltip: `${name}. ${STEP_BACK_NOTE}` };
    }
    case 'step-forward': {
      const name = `Step forward (${keyWord('step-forward')})`;
      return { name, tooltip: `${name}. ${STEP_FORWARD_NOTE}` };
    }
    case 'play': {
      const key = keyWord('toggle-play');
      return playing
        ? { name: `Pause (${key})`, tooltip: `Pause (${key}). ${PAUSE_NOTE}` }
        : { name: `Play (${key})`, tooltip: `Play (${key}). ${PLAY_NOTE}` };
    }
  }
}

/**
 * The accessible name and tooltip of the x on a camera chip: "Remove cam-2". It has no key. Throws an Error when
 * the id is empty.
 */
export function removeCameraText(cameraId: string): IconButtonText {
  if (cameraId === '') throw new Error('removeCameraText: the camera id is empty');
  const text = `Remove ${cameraId}`;
  return { name: text, tooltip: text };
}
