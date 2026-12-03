// Layout rules (task 36.1): pure data for the page layout. No DOM, no Three.js, so a test may import it.
// The wording of every explanation comes from term-text.ts; this file only says which element gets which line.
// The two messages for the empty regions are written here and are the only new wording of task 36.1.

import { MEASURE_TERMS } from '../logic/term-text.js';
import type { TermLine } from '../logic/term-text.js';

/** An element that gets a one-line explanation (hover through `title`, keyboard focus through the hint line). */
export interface TermBinding {
  /** Id of the element in index.html. */
  readonly elementId: string;
  /** The line from term-text.ts. */
  readonly line: TermLine;
}

/**
 * The elements index.html has from the start. The two guide checkboxes are made later by main.ts, which
 * passes MEASURE_TERMS.thirdsGuide and MEASURE_TERMS.safeAreaGuide to createGuideToggle itself.
 * The stage gets the zoom line because the mouse wheel over it changes the lens only.
 */
export const TERM_BINDINGS: readonly TermBinding[] = [
  { elementId: 'lens-presets', line: MEASURE_TERMS.lens },
  { elementId: 'stage', line: MEASURE_TERMS.lensZoom },
];

/** A region that can be empty, and the message it shows then. The message says what the User can do next. */
export interface EmptyRegion {
  /** Id of the element that holds the message. */
  readonly messageId: string;
  readonly message: string;
}

export const EMPTY_REGIONS: readonly EmptyRegion[] = [
  {
    messageId: 'controls-empty',
    message:
      'The camera controls are not built yet. For now: pick a lens and turn the guides on or off here, click a camera tile under the main view to make it the main camera, and press Play on the timeline.',
  },
  {
    messageId: 'readout-empty',
    message:
      'The readout is empty. Press Play on the timeline to watch the shot. The angle, framing, field of view and distance will appear here once the readout is built.',
  },
];

/**
 * The caption over the top left corner of the main view (design.md, R2): "Main camera view · cam-1", with the id of the
 * main camera, so it must be written again when the main camera changes. Throws an Error naming the id when it is empty.
 */
export function stageCaptionText(cameraId: string): string {
  if (cameraId === '') throw new Error('stageCaptionText: the camera id must not be empty, got ""');
  return `Main camera view \u00b7 ${cameraId}`;
}

/** Shown in the hint line when nothing explainable has keyboard focus. */
export const HINT_PLACEHOLDER = 'Press Tab to move to a control. Its one-line explanation shows here.';

/** The text for the hint line: the title of the focused element, or the placeholder when it has none. */
export function hintTextFor(title: string | null | undefined): string {
  if (title === null || title === undefined) return HINT_PLACEHOLDER;
  const trimmed = title.trim();
  return trimmed === '' ? HINT_PLACEHOLDER : trimmed;
}

// ---- sizing (task 36.4.2a, design R2): the main view, the Timeline and the filmstrip for a window size ----

// View-only values (not in the design's Named constants table). CSS px.
export const PAGE_MARGIN_PX = 12;
export const GAP_PX = 12;
export const LEFT_RAIL_WIDTH_PX = 244;
export const RIGHT_RAIL_WIDTH_PX = 280;
/** The width the side columns take: two page margins, the two rails and the two gaps between the three columns. */
export const SIDE_RESERVED_PX = 2 * PAGE_MARGIN_PX + LEFT_RAIL_WIDTH_PX + RIGHT_RAIL_WIDTH_PX + 2 * GAP_PX;
/** Windows smaller than this behave as this size (the page scrolls there). */
export const MIN_VIEWPORT_WIDTH_PX = 1280;
export const MIN_VIEWPORT_HEIGHT_PX = 640;
/**
 * The small-window notice (Requirement 17.19) appears under this height. It is lower than the layout minimum on
 * purpose: between 600 and 639 px high the layout works but the page scrolls slightly, and no notice is shown.
 */
export const NOTICE_MIN_HEIGHT_PX = 600;
export const FILMSTRIP_MIN_PX = 54;
export const FILMSTRIP_MAX_PX = 70;
/** The Timeline panel is the filmstrip plus this much (its border and padding, the ruler row). */
export const TIMELINE_CHROME_PX = 42;
export const STATUS_GAP_PX = 10;
export const STATUS_BLOCK_HEIGHT_PX = 52;
const FRAME_WIDTH_PARTS = 16; // the main view is 16:9
const FRAME_HEIGHT_PARTS = 9;

export interface LayoutSizes {
  /** Width of the centre column: the main view, the Timeline and the Status_Block. */
  readonly centreWidth: number;
  readonly mainWidth: number;
  /** floor(mainWidth x 9 / 16), except when capped to keep the Timeline and Status_Block on the page. */
  readonly mainHeight: number;
  /** 54 to 70. */
  readonly filmstripHeight: number;
  /** filmstripHeight + 42. */
  readonly timelineHeight: number;
}

function checkViewportSize(name: string, value: number, caller: string = 'computeLayoutSizes'): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new Error(`${caller}: ${name} must be a finite number, got ${String(value)}`);
  }
  return Math.floor(value);
}

/**
 * The small-window notice (Requirement 17.19): null when the window is 1280 px wide and 600 px high or more,
 * otherwise one sentence with the real window size (both sizes floored). Pure. The sentence names the size the
 * app is made for (the two layout minimums, 1280 x 640). Throws an Error naming the value when a size is not a
 * finite number.
 */
export function windowSizeNotice(width: number, height: number): string | null {
  const w = checkViewportSize('width', width, 'windowSizeNotice');
  const h = checkViewportSize('height', height, 'windowSizeNotice');
  if (w >= MIN_VIEWPORT_WIDTH_PX && h >= NOTICE_MIN_HEIGHT_PX) return null;
  return (
    `This app works best in a desktop window of ${MIN_VIEWPORT_WIDTH_PX} x ${MIN_VIEWPORT_HEIGHT_PX} or larger. ` +
    `Your window is ${w} x ${h}. Make the window larger, or zoom the page out (Ctrl and minus).`
  );
}

/**
 * The sizes of the centre column for a window of `viewportWidth` x `viewportHeight` CSS px. Pure. Fractions are
 * floored, and a window smaller than 1280 x 640 is treated as 1280 x 640. The main view is as wide as the centre
 * column leaves it, at 16:9; when that would be too tall for the Timeline (at its smallest) and the Status_Block
 * to fit under it, the height is capped and the width follows (rounded). The filmstrip takes the height that is
 * left, from 54 to 70. Throws an Error naming the value when a size is not a finite number.
 */
export function computeLayoutSizes(viewportWidth: number, viewportHeight: number): LayoutSizes {
  const width = Math.max(checkViewportSize('viewportWidth', viewportWidth), MIN_VIEWPORT_WIDTH_PX);
  const height = Math.max(checkViewportSize('viewportHeight', viewportHeight), MIN_VIEWPORT_HEIGHT_PX);

  const column = height - 2 * PAGE_MARGIN_PX;
  // The Timeline at its smallest, the Status_Block and the three gaps stay under the main view.
  const belowMain = GAP_PX + (FILMSTRIP_MIN_PX + TIMELINE_CHROME_PX) + STATUS_GAP_PX + STATUS_BLOCK_HEIGHT_PX;
  const maxMainHeight = column - belowMain;

  let mainWidth = width - SIDE_RESERVED_PX;
  let mainHeight = Math.floor((mainWidth * FRAME_HEIGHT_PARTS) / FRAME_WIDTH_PARTS);
  if (mainHeight > maxMainHeight) {
    mainHeight = maxMainHeight;
    mainWidth = Math.round((maxMainHeight * FRAME_WIDTH_PARTS) / FRAME_HEIGHT_PARTS);
  }

  const room = column - mainHeight - GAP_PX - TIMELINE_CHROME_PX - STATUS_GAP_PX - STATUS_BLOCK_HEIGHT_PX;
  const filmstripHeight = Math.min(Math.max(room, FILMSTRIP_MIN_PX), FILMSTRIP_MAX_PX);
  return {
    centreWidth: mainWidth,
    mainWidth,
    mainHeight,
    filmstripHeight,
    timelineHeight: filmstripHeight + TIMELINE_CHROME_PX,
  };
}
