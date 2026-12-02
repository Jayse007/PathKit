// Motion check button and popover (task 36.4.6b, design R6; Requirements 9.1 to 9.8, 17.4, 18.1).
// The button sits at the right of the first line of the Status_Block. Its text and look come from
// motionCheckButtonState (motion-check-button-rules.ts, pure). Pressing it opens a popover above it with one row
// per finding. A finding with a frame is a button that moves the Timeline to that frame (the Timeline pauses when
// it moves; nothing here starts playback).
//
// It touches the DOM, so no test imports this file; index.html's stylesheet checks and the source checks in
// test/view/focus-ring.test.ts cover what they can. The rows, the wording and the frame to go to come from
// ../logic/motion-check-model.ts (pure). This file writes no finding wording.
//
// Open and close:
//   - A click on the button toggles the popover (aria-expanded and the chevron follow).
//   - Esc closes it. The listener is on the document in the capture phase and stops the event, so the first-time
//     hint (hints.ts, a bubble-phase document listener that ignores handled events) does not also close on that Esc.
//     Focus goes back to the button.
//   - A pointer press outside the box closes it. Focus goes back to the button only if it was inside the popover.
//   - Tab out of the box (focus moves to an element outside it) closes it and leaves focus where it went.
//
// update() runs after each re-bake only (never per frame). It rebuilds the rows only when they changed, and it
// writes the visually hidden status text only then, so a re-bake that gives the same findings announces nothing.
// The popover itself is not a live region.
//
// Severity is shown with a text label. A warning also gets the warning colour (--warning in index.html).

import { activateRow, buildMotionCheckRows } from '../logic/motion-check-model.js';
import type { MotionCheckRow } from '../logic/motion-check-model.js';
import type { Finding } from '../logic/pathkit.js';
import { createLineIcon, createSolidIcon } from './icons.js';
import { motionCheckButtonState } from './motion-check-button-rules.js';

// View-only values (not in the design's Named constants table).
const BUTTON_ID = 'motion-check-button';
const POPOVER_ID = 'motion-check-popover';
const POPOVER_LABEL = 'Motion check findings';
const WARNING_LABEL = 'Warning';
const ERROR_LABEL = 'Error';
const DIAMOND_SIZE_PX = 8;
const CHEVRON_SIZE_PX = 14;
const SIGNATURE_SEPARATOR = '\u0001';

const frameText = (frame: number): string => `Frame ${frame}`;
const rowTitle = (frame: number): string => `Go to frame ${frame} on the timeline.`;

export interface MotionCheckOptions {
  /** Called with the frame of the activated finding. Pass the Timeline's seekTo (it pauses). */
  onActivate: (frame: number) => void;
}

export interface MotionCheck {
  /**
   * Show the main camera's findings, or the failure of the check. Call it after each re-bake, never per frame.
   * `failureMessage` is the rig's "the motion check could not run: ..." message, or null.
   */
  update(findings: readonly Finding[], failureMessage: string | null): void;
}

function signatureOf(buttonText: string, rows: readonly MotionCheckRow[]): string {
  return [
    buttonText,
    ...rows.map((r) => [r.kind, r.severityLabel, r.wording, r.explanation, String(r.frame)].join(SIGNATURE_SEPARATOR)),
  ].join('\n');
}

/**
 * Builds the button and the popover inside `container` (#motion-check-box). Returns null when `container` is null.
 */
export function createMotionCheck(container: HTMLElement | null, options: MotionCheckOptions): MotionCheck | null {
  if (container === null) return null;

  const button = document.createElement('button');
  button.id = BUTTON_ID;
  button.type = 'button';
  button.className = 'mc-button';
  button.setAttribute('aria-expanded', 'false');
  button.setAttribute('aria-controls', POPOVER_ID);

  const diamond = document.createElement('span');
  diamond.className = 'mc-diamond';
  diamond.append(createSolidIcon('diamond', DIAMOND_SIZE_PX));

  const buttonText = document.createElement('span');
  buttonText.className = 'mc-text';

  const chevron = document.createElement('span');
  chevron.className = 'mc-chevron';
  chevron.append(createLineIcon('chevron', { size: CHEVRON_SIZE_PX }));

  button.append(diamond, buttonText, chevron);

  const popover = document.createElement('div');
  popover.id = POPOVER_ID;
  popover.className = 'mc-popover';
  popover.setAttribute('role', 'group');
  popover.setAttribute('aria-label', POPOVER_LABEL);
  popover.hidden = true;

  // Announced when the rows change (a re-bake), never while the popover is only opened or closed.
  const announcement = document.createElement('span');
  announcement.className = 'visually-hidden';
  announcement.setAttribute('role', 'status');

  container.append(button, popover, announcement);

  let rows: readonly MotionCheckRow[] = [];
  let shown = '';
  let isOpen = false;

  const onKeydown = (event: KeyboardEvent): void => {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    event.stopPropagation();
    close(true);
  };

  const onPointerdown = (event: PointerEvent): void => {
    const target = event.target;
    if (target instanceof Node && container.contains(target)) return;
    close(popover.contains(document.activeElement));
  };

  const onFocusout = (event: FocusEvent): void => {
    const next = event.relatedTarget;
    if (next instanceof Node && !container.contains(next)) close(false);
  };

  function open(): void {
    if (isOpen) return;
    isOpen = true;
    popover.hidden = false;
    button.setAttribute('aria-expanded', 'true');
    document.addEventListener('keydown', onKeydown, true);
    document.addEventListener('pointerdown', onPointerdown, true);
  }

  function close(returnFocus: boolean): void {
    if (!isOpen) return;
    isOpen = false;
    popover.hidden = true;
    button.setAttribute('aria-expanded', 'false');
    document.removeEventListener('keydown', onKeydown, true);
    document.removeEventListener('pointerdown', onPointerdown, true);
    if (returnFocus) button.focus();
  }

  button.addEventListener('click', () => {
    if (isOpen) close(false);
    else open();
  });
  container.addEventListener('focusout', onFocusout);

  const makeRow = (row: MotionCheckRow, index: number): HTMLElement => {
    const isWarning = row.severityLabel === WARNING_LABEL || row.severityLabel === ERROR_LABEL;
    const item = row.frame === null ? document.createElement('div') : document.createElement('button');
    item.className = isWarning ? 'mc-row is-warning' : 'mc-row';
    if (item instanceof HTMLButtonElement && row.frame !== null) {
      item.type = 'button';
      item.title = rowTitle(row.frame);
      item.addEventListener('click', () => {
        const frame = activateRow(rows, index);
        if (frame !== null) options.onActivate(frame);
      });
    }

    if (row.severityLabel !== '' || row.frame !== null) {
      const head = document.createElement('span');
      head.className = 'mc-head';
      if (row.severityLabel !== '') {
        const label = document.createElement('strong');
        label.className = isWarning ? 'mc-severity is-warning' : 'mc-severity';
        label.textContent = row.severityLabel;
        head.append(label);
      }
      if (row.frame !== null) {
        const where = document.createElement('span');
        where.className = 'mc-frame';
        where.textContent = frameText(row.frame);
        head.append(where);
      }
      item.append(head);
    }

    const wording = document.createElement('span');
    wording.className = 'mc-wording';
    wording.textContent = row.wording;
    item.append(wording);

    if (row.explanation !== '') {
      const explanation = document.createElement('span');
      explanation.className = 'mc-explanation';
      explanation.textContent = row.explanation;
      item.append(explanation);
    }
    return item;
  };

  return {
    update(findings: readonly Finding[], failureMessage: string | null): void {
      const next = buildMotionCheckRows(findings, failureMessage);
      const state = motionCheckButtonState(findings.length, failureMessage !== null);
      const signature = signatureOf(state.text, next);
      if (signature === shown) return; // same list: do not rebuild, so nothing is announced again
      shown = signature;
      rows = next;

      buttonText.textContent = state.text;
      diamond.hidden = !state.showDiamond;
      button.classList.toggle('is-warning', state.showDiamond);

      // A rebuilt popover would drop the focus of a row that had it; the button keeps it instead.
      const focusWasInside = popover.contains(document.activeElement);
      popover.replaceChildren(...next.map((row, index) => makeRow(row, index)));
      if (focusWasInside) button.focus();

      announcement.textContent = state.text;
    },
  };
}
