// Pure rules for the Timeline (task 34.1, extended in tasks 36.4.5a and 36.4.5b): the last frame of a shot, the
// time texts, the ruler, the playhead pill and the finding marks. No Three.js, no DOM, no I/O, no clock.
// Frames are whole numbers. (The old "Frame 12 of 239 (0.40 s)" counter text is gone: buildTimeTexts replaced it.)

import { FRAME_RATE } from '../logic/constants.js';
import { frameToSeconds, scrubToFrame } from '../logic/frame-mapper.js';

/** Shown when the shot has no findings (an empty region says what the User can do). */
export const NO_FINDING_MARKS_TEXT =
  'No findings to mark. A mark appears here at each frame where the motion check finds something.';

/**
 * The last frame of a shot: shotLengthFrames - 1.
 * Throws an Error naming the value when it is not a whole number >= 1.
 */
export function lastFrameOf(shotLengthFrames: number): number {
  if (!Number.isInteger(shotLengthFrames) || shotLengthFrames < 1) {
    throw new Error(`timeline: shotLengthFrames must be a whole number >= 1, got ${String(shotLengthFrames)}`);
  }
  return shotLengthFrames - 1;
}

/**
 * The frames that get a mark: whole numbers in [0, lastFrame], each frame once, in ascending order.
 * A finding frame outside the range is clamped to it; a frame that is not a finite number is skipped.
 */
export function findingMarkFrames(findings: readonly { readonly frame: number }[], lastFrame: number): number[] {
  const seen = new Set<number>();
  for (const finding of findings) {
    if (!Number.isFinite(finding.frame)) continue;
    seen.add(scrubToFrame(finding.frame, lastFrame));
  }
  return Array.from(seen).sort((a, b) => a - b);
}

// ---- task 36.4.5a (design R5): time texts, the ruler and the playhead pill ----------------------------------

/**
 * Width of the playhead pill and the hover pill in CSS px (a fixed width in the page CSS), so nothing is measured per
 * frame. 128: the longest text, "Frame 599 · 19.97 s" of a 600-frame shot, was measured at 112 px in a real browser
 * (12 px bold system font), and the pill has 6 px of padding on each side (116 px of text area).
 */
export const PILL_WIDTH_PX = 128;
/** A ruler label is kept this far from a pill box (the label box is widened by it on each side). */
export const RULER_LABEL_MARGIN_PX = 4;
/** A tick every half second: every 15 frames at 30 frames per second. */
const RULER_TICK_FRAMES = FRAME_RATE / 2;
/** A label every 2 s: every 60 frames. */
const RULER_LABEL_FRAMES = FRAME_RATE * 2;
/**
 * An estimate of one character of a 12 px ruler label, so the label width needs no measuring. Measured in a real
 * browser (Chromium): about 5.8 px a character ("0 s" is about 17 px wide); 6 is a little over, so a label hides a
 * little early and never late.
 */
const RULER_CHAR_WIDTH_PX = 6;
/** A press that moves more than this many px is a drag (it scrubs); less is a click on a picture. */
export const DRAG_THRESHOLD_PX = 4;
const MIDDLE_DOT = '\u00b7';
const SECONDS_DECIMALS = 2;

export interface TimeTexts {
  /** "96 / 239 · 3.20 s", the time readout under the transport buttons. Index = frame. */
  readonly readout: string[];
  /** "Frame 96 · 3.20 s", the playhead pill and the hover pill. Index = frame. */
  readonly pill: string[];
}

/**
 * Every time reading of the current or hovered frame (Requirement 17.16), built once per shot so that the frame
 * path only reads a string that already exists: the frame number first, then the seconds with two decimals.
 * Throws an Error naming the value when shotLengthFrames is not a whole number >= 1 (as lastFrameOf does).
 */
export function buildTimeTexts(shotLengthFrames: number): TimeTexts {
  const last = lastFrameOf(shotLengthFrames);
  const readout: string[] = [];
  const pill: string[] = [];
  for (let frame = 0; frame <= last; frame++) {
    const seconds = frameToSeconds(frame, FRAME_RATE).toFixed(SECONDS_DECIMALS);
    readout.push(`${frame} / ${last} ${MIDDLE_DOT} ${seconds} s`);
    pill.push(`Frame ${frame} ${MIDDLE_DOT} ${seconds} s`);
  }
  return { readout, pill };
}

export interface RulerTick {
  /** A whole frame, 0 up to the last frame. */
  readonly frame: number;
  /** Whether this tick has a text label (every 2 s). */
  readonly labelled: boolean;
  /** "0 s", "2 s", ... for a labelled tick, otherwise ''. */
  readonly label: string;
}

/**
 * The ruler ticks of a shot whose last frame is `lastFrame`: one every 15 frames from 0 up to and including the last
 * frame when it falls on a tick, a label ("2 s") on every 60th frame. Throws an Error naming the value when
 * lastFrame is not a whole number >= 0. Allocates; call it once per shot.
 */
export function rulerTicks(lastFrame: number): RulerTick[] {
  if (!Number.isInteger(lastFrame) || lastFrame < 0) {
    throw new Error(`timeline: lastFrame must be a whole number >= 0, got ${String(lastFrame)}`);
  }
  const ticks: RulerTick[] = [];
  for (let frame = 0; frame <= lastFrame; frame += RULER_TICK_FRAMES) {
    const labelled = frame % RULER_LABEL_FRAMES === 0;
    ticks.push({ frame, labelled, label: labelled ? `${frame / FRAME_RATE} s` : '' });
  }
  return ticks;
}

/** The estimated width of a ruler label in CSS px: 7 px a character. */
export function rulerLabelWidthPx(text: string): number {
  return text.length * RULER_CHAR_WIDTH_PX;
}

function checkFiniteNumber(name: string, value: number): void {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new Error(`timeline: ${name} must be a finite number, got ${String(value)}`);
  }
}

/**
 * Whether a ruler label may be shown. It is hidden when its box (from labelLeft, labelWidth wide) is within
 * `margin` of the box of a pill (from avoidLeft, avoidWidth wide): the label is shown only when the gap between the
 * two boxes is more than `margin`. All values are CSS px. Throws an Error naming the value when one is not finite.
 */
export function rulerLabelVisible(
  labelLeft: number,
  labelWidth: number,
  avoidLeft: number,
  avoidWidth: number,
  margin: number,
): boolean {
  checkFiniteNumber('labelLeft', labelLeft);
  checkFiniteNumber('labelWidth', labelWidth);
  checkFiniteNumber('avoidLeft', avoidLeft);
  checkFiniteNumber('avoidWidth', avoidWidth);
  checkFiniteNumber('margin', margin);
  const gapAfterPill = labelLeft - (avoidLeft + avoidWidth); // label to the right of the pill
  const gapBeforePill = avoidLeft - (labelLeft + labelWidth); // label to the left of the pill
  return Math.max(gapAfterPill, gapBeforePill) > margin;
}

/**
 * The centre of the pill along the track, kept so the whole pill stays inside it: x moved to at least half a pill
 * from the left end and at most half a pill from the right end. A track narrower than the pill gives its middle.
 * All values are CSS px. Throws an Error naming the value when one is not finite.
 */
export function pillCentre(x: number, pillWidth: number, trackWidth: number): number {
  checkFiniteNumber('x', x);
  checkFiniteNumber('pillWidth', pillWidth);
  checkFiniteNumber('trackWidth', trackWidth);
  const half = pillWidth / 2;
  if (trackWidth <= pillWidth) return trackWidth / 2;
  return Math.min(Math.max(x, half), trackWidth - half);
}

/**
 * The whole frame under a pointer at `x` px along a filmstrip `trackWidth` px wide, in a shot whose last frame is
 * `lastFrame`: x / trackWidth of the way, clamped to the ends, rounded. A one-frame shot is frame 0. Throws an
 * Error naming the value when x is not finite, trackWidth is not above 0 or lastFrame is not a whole number >= 0.
 */
export function frameAtPosition(x: number, trackWidth: number, lastFrame: number): number {
  checkFiniteNumber('x', x);
  if (typeof trackWidth !== 'number' || !Number.isFinite(trackWidth) || trackWidth <= 0) {
    throw new Error(`timeline: trackWidth must be a finite number above 0, got ${String(trackWidth)}`);
  }
  if (!Number.isInteger(lastFrame) || lastFrame < 0) {
    throw new Error(`timeline: lastFrame must be a whole number >= 0, got ${String(lastFrame)}`);
  }
  if (lastFrame === 0) return 0;
  return scrubToFrame((x / trackWidth) * lastFrame, lastFrame);
}

/** Whether a press that started at `startX` and is now at `x` has moved more than DRAG_THRESHOLD_PX (so it is a drag). */
export function dragExceedsThreshold(startX: number, x: number): boolean {
  checkFiniteNumber('startX', startX);
  checkFiniteNumber('x', x);
  return Math.abs(x - startX) > DRAG_THRESHOLD_PX;
}

/** Where a mark sits along the scrub track, from 0 (frame 0) to 1 (last frame). 0 when the shot has one frame. */
export function findingMarkFraction(frame: number, lastFrame: number): number {
  if (lastFrame <= 0) return 0;
  return Math.min(Math.max(frame / lastFrame, 0), 1);
}

/** Text form of the marks, so colour and position are not the only cue. */
export function findingMarksSummary(frames: readonly number[]): string {
  if (frames.length === 0) return NO_FINDING_MARKS_TEXT;
  return `Findings at frames ${frames.join(', ')}.`;
}
