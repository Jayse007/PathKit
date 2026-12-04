// Samples menu (task 40.1): a labelled drop-down list of the sample shots, at the top of the controls column.
// Choosing a sample asks the caller to load it. The caller does the work (pause, re-bake, redraw, back to
// frame 0), so loading takes the same path as any other change of settings and never starts playback.
//
// It touches the DOM, so no test imports this file. The settings built from a sample are in
// samples-menu-rules.ts (pure). The menu is a native <select>, so it works with the keyboard (arrow keys).
// Each option's tooltip is the Term_Text line of its shot type.
//
// Task 56: when the shot has more than one camera, choosing a sample loads nothing. A prompt under the menu asks
// "Replace" or "Keep mine" (Escape = Keep mine). The text, the labels and the count rule are in samples-menu-rules.ts.

import type { SampleShot } from '../logic/samples.js';
import { SHOT_TYPE_TERMS } from '../logic/term-text.js';
import { FIELD_KEY_HINT, withKeyHint } from './controls-rules.js';
import {
  SAMPLE_KEEP_LABEL,
  SAMPLE_REPLACE_LABEL,
  sampleConfirmText,
  sampleNeedsConfirm,
} from './samples-menu-rules.js';

// View-only values (not in the design's Named constants table).
const SELECT_ID = 'sample-shot';
const FIELD_CLASS = 'field';
// Requirement 10.7. The longer wording "Load sample (replaces all cameras)" is about 235 px at 14 px, and the rail has about
// 218 px inside its padding, so it would wrap. This is the shorter wording the requirement allows.
const LABEL_TEXT = 'Load sample (replaces all)';
const PROMPT_CLASS = 'sample-prompt';
const PROMPT_BUTTONS_CLASS = 'sample-prompt-buttons';
const REPLACE_TOOLTIP = 'Replace your cameras with the chosen sample.';
const KEEP_TOOLTIP = 'Keep your cameras and change nothing. The Escape key does the same.';
// The select has no key of its own (the arrow keys change a focused select), so its key text goes in the tooltip,
// which the Hint line copies (Requirement 18.2: no room for a key chip here).
const SELECT_TOOLTIP = withKeyHint(
  'Load a ready-made shot. It replaces all your cameras and settings with one camera and leaves the timeline paused at frame 0.',
  FIELD_KEY_HINT,
);

export interface SamplesMenuOptions {
  /** The samples to list, in order. */
  samples: readonly SampleShot[];
  /** The index shown at the start (the sample the app started with). */
  initialIndex: number;
  /** Load the sample at this index. Returns false when it could not be loaded (the old settings stay). */
  onLoad: (index: number) => boolean;
  /** The number of cameras in the shot now. More than one means a sample asks before it replaces them. */
  getCameraCount: () => number;
  /** The User kept their cameras (Keep mine or Escape). Nothing was loaded. Receives the camera count. */
  onKeep: (cameraCount: number) => void;
}

export interface SamplesMenu {
  /** Show the sample at this index without loading it. */
  show(index: number): void;
}

/** Builds the menu inside `container`. Call once. */
export function createSamplesMenu(container: HTMLElement, options: SamplesMenuOptions): SamplesMenu {
  const { samples, onLoad, getCameraCount, onKeep } = options;

  const wrap = document.createElement('div');
  wrap.className = FIELD_CLASS;

  const label = document.createElement('label');
  label.htmlFor = SELECT_ID;
  label.textContent = LABEL_TEXT;
  label.title = SELECT_TOOLTIP;

  const select = document.createElement('select');
  select.id = SELECT_ID;
  select.title = SELECT_TOOLTIP;
  for (let i = 0; i < samples.length; i++) {
    const option = document.createElement('option');
    option.value = String(i);
    option.textContent = samples[i].name;
    option.title = SHOT_TYPE_TERMS[samples[i].shotType].text;
    select.appendChild(option);
  }

  // The prompt (Requirements 10.8 to 10.13): under the select, inside the same wrapper. Hidden until a sample is chosen
  // while the shot has more than one camera. The question has role="alert", so a screen reader announces it.
  const prompt = document.createElement('div');
  prompt.className = PROMPT_CLASS;
  prompt.hidden = true;
  const question = document.createElement('p');
  question.setAttribute('role', 'alert');
  const buttons = document.createElement('div');
  buttons.className = PROMPT_BUTTONS_CLASS;
  const replaceButton = document.createElement('button');
  replaceButton.type = 'button';
  replaceButton.textContent = SAMPLE_REPLACE_LABEL;
  replaceButton.title = REPLACE_TOOLTIP;
  const keepButton = document.createElement('button');
  keepButton.type = 'button';
  keepButton.textContent = SAMPLE_KEEP_LABEL;
  keepButton.title = KEEP_TOOLTIP;
  // Keep mine first: it takes focus when the prompt opens, so one Tab reaches Replace (Requirement 10.13).
  buttons.append(keepButton, replaceButton);
  prompt.append(question, buttons);

  wrap.append(label, select, prompt);
  container.replaceChildren(wrap);

  let shownIndex = options.initialIndex;
  let pendingIndex: number | null = null; // the sample the open prompt asks about; null while the prompt is closed
  const show = (index: number): void => {
    shownIndex = index;
    select.value = String(index);
  };
  show(options.initialIndex);

  // Closes the prompt and forgets the pending sample. It does not touch the select or the focus.
  const closePrompt = (): number | null => {
    const pending = pendingIndex;
    pendingIndex = null;
    prompt.hidden = true;
    return pending;
  };

  replaceButton.addEventListener('click', () => {
    const pending = closePrompt();
    if (pending !== null) {
      if (onLoad(pending)) {
        shownIndex = pending;
      } else {
        show(shownIndex); // the old settings stay, so the menu keeps showing the sample they came from
      }
    }
    select.focus();
  });

  const keep = (): void => {
    if (closePrompt() === null) return;
    show(shownIndex); // nothing was loaded: the menu goes back to the sample it showed before
    onKeep(getCameraCount());
    select.focus();
  };
  keepButton.addEventListener('click', keep);
  prompt.addEventListener('keydown', (event: KeyboardEvent) => {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    keep();
  });

  select.addEventListener('change', () => {
    const index = Number(select.value);
    if (!Number.isInteger(index) || index < 0 || index >= samples.length) {
      show(shownIndex);
      return;
    }
    const count = getCameraCount();
    if (sampleNeedsConfirm(count)) {
      // Load nothing yet and leave the Timeline alone. The select keeps showing the pending sample.
      const wasOpen = pendingIndex !== null;
      pendingIndex = index;
      prompt.hidden = false; // shown before the text is written, so the alert is announced
      question.textContent = sampleConfirmText(count, samples[index].name);
      // Focus moves on the first open only; a second pick while it is open must not pull focus off the select,
      // or the arrow keys could not move on to the next sample.
      if (!wasOpen) keepButton.focus();
      return;
    }
    if (onLoad(index)) {
      shownIndex = index;
    } else {
      show(shownIndex); // the old settings stay, so the menu keeps showing the sample they came from
    }
  });

  return { show };
}
