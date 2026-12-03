// The app's colours as named "#rrggbb" strings (the format contrastRatio takes), grouped by role.
// Pure: no DOM, no three, no imports. The values are the L1-H tokens of restyle-brief.md section 2 (black with
// orange). index.html is NOT generated from this file: the CSS variables there are written by hand, and the
// palette test (test/view/palette.test.ts) is what keeps the two honest. If a value changes here, change the
// same value there. three.js colours written as numbers (0x1d1f21) are the same colours as the strings below:
// the *_HEX exports give them, so a view never needs its own copy.
//
// The LEGACY_* exports of the first restyle tasks are gone (task 36.4.8): every 3D view takes its stage colours from
// this file. The CAR_* exports below stay until the Spark car (task 36.4.9c).

// ---- helpers ------------------------------------------------------------------------------------------

const HEX_COLOUR = /^#[0-9a-fA-F]{6}$/;

function checkColour(name: string, value: string): void {
  if (!HEX_COLOUR.test(value)) throw new Error(`${name}: "${value}" is not a #rrggbb colour`);
}

function channel(hex: string, index: number): number {
  return parseInt(hex.slice(1 + 2 * index, 3 + 2 * index), 16);
}

/**
 * The colour `fraction` of the way from `from` to `to`, per channel, rounded, as lower-case "#rrggbb".
 * Throws an Error naming the value when a colour is not #rrggbb or the fraction is not a number from 0 to 1.
 */
export function mixHex(from: string, to: string, fraction: number): string {
  checkColour('mixHex from', from);
  checkColour('mixHex to', to);
  if (!Number.isFinite(fraction) || fraction < 0 || fraction > 1) {
    throw new Error(`mixHex: fraction must be a number from 0 to 1, got ${String(fraction)}`);
  }
  let out = '#';
  for (let i = 0; i < 3; i++) {
    const a = channel(from, i);
    const b = channel(to, i);
    out += Math.round(a + (b - a) * fraction)
      .toString(16)
      .padStart(2, '0');
  }
  return out;
}

/** "#rrggbb" as the number Three.js takes (0xrrggbb). Throws an Error naming the value for anything else. */
export function hexNumber(colour: string): number {
  checkColour('hexNumber', colour);
  return parseInt(colour.slice(1), 16);
}

// ---- surfaces and text (index.html --page-bg, --panel-bg, --view-bg, --control-bg, --border, ...) ----------

export const PAGE_BACKGROUND = '#0e0f11';
export const PANEL_BACKGROUND = '#17181a';
export const VIEW_BACKGROUND = '#1d1f21'; // the 3D views
export const CONTROL_BACKGROUND = '#232527'; // select, number input and button
export const BORDER = '#303235'; // "line": panel border, tile border, ground-grid lines
// "strong": inputs, menus, buttons and the off check squares. 3.47:1 on the panel and 3.01:1 on the control
// background, so it reaches the 3:1 minimum for non-text indicators (WCAG 1.4.11).
export const CONTROL_BORDER = '#6b6e73';

export const TEXT = '#f2f2f1';
export const TEXT_MUTED = '#b0b2b5';

// ---- accent and warning -------------------------------------------------------------------------------

export const ACCENT = '#ff8a1f'; // lines, rings, markers
export const ACCENT_GRADIENT_START = '#ffa62e'; // 145 degrees: start, then the mid stop at 55 percent, then the end
export const ACCENT_GRADIENT_MID = '#ff7a0d';
export const ACCENT_GRADIENT_END = '#f26200';
export const ACCENT_TEXT = '#ffa24d';
export const TEXT_ON_ACCENT = '#240d00'; // text and icons on a filled orange control
/** The accent at 18 percent over the panel: the selected chip and tile. The CSS (--selected-tint) uses color-mix. */
export const SELECTED_TINT = mixHex(PANEL_BACKGROUND, ACCENT, 0.18);

// Pink-red, reserved for the Motion check and findings. Always used with a text label.
export const WARNING = '#ff5c7a';

// The focus ring is the text colour (2 px, offset 2 px), so it sits on the panel and not on the orange.
export const FOCUS_RING = TEXT;

// Caption backgrounds are the page colour at 88 percent (CSS --caption-bg); the text on them is the text colour.
export const CAPTION_BACKGROUND = PAGE_BACKGROUND;
export const CAPTION_TEXT = TEXT;

// ---- stage colours (main-view, aux-renderer, coverage-grid, shot-strip, stage-overview, subject-view) -----

export const STAGE_BACKGROUND = VIEW_BACKGROUND;
export const GRID_LINE = BORDER; // ground grid lines = line
export const GRID_CENTRE_LINE = CONTROL_BORDER; // grid centre line = strong
export const ROAD = mixHex(VIEW_BACKGROUND, TEXT, 0.1); // the view mixed 10 percent toward the text colour
export const ROAD_CENTRE_LINE = mixHex(VIEW_BACKGROUND, TEXT, 0.62); // the view mixed 62 percent toward the text colour
export const MAIN_CAMERA = ACCENT; // the main camera marker in the overview (with a page-colour ring)
export const OTHER_CAMERA = TEXT_MUTED;
export const CAR_MARKER = TEXT;
export const RAIL = '#6fa8ff'; // the brief gives no rail colour: unchanged

// The same stage colours as numbers, for Three.js.
export const STAGE_BACKGROUND_HEX = hexNumber(STAGE_BACKGROUND);
export const PAGE_BACKGROUND_HEX = hexNumber(PAGE_BACKGROUND);
export const GRID_LINE_HEX = hexNumber(GRID_LINE);
export const GRID_CENTRE_LINE_HEX = hexNumber(GRID_CENTRE_LINE);
export const ROAD_HEX = hexNumber(ROAD);
export const ROAD_CENTRE_LINE_HEX = hexNumber(ROAD_CENTRE_LINE);
export const MAIN_CAMERA_HEX = hexNumber(MAIN_CAMERA);
export const OTHER_CAMERA_HEX = hexNumber(OTHER_CAMERA);
export const CAR_MARKER_HEX = hexNumber(CAR_MARKER);
export const RAIL_HEX = hexNumber(RAIL);

// ---- the Spark car (task 36.4.9a, restyle-brief.md section 7) -------------------------------------------------
// The car's colours, each written once, here. car-profile.ts takes them from this file and writes none of its own, so
// the stray-colour test needs no exception for it. The body colour is not to be darkened: it reaches 5.35 against the
// road on the lit surfaces and about 3.56 on the shaded side.
export const SPARK_BODY = '#ff8a4d';
export const SPARK_ROOF = '#232733'; // the roof faces of the cabin (normal pointing mostly up)
export const SPARK_WINDOW = '#1b2434'; // every other face of the cabin
export const SPARK_TYRE = '#15171d'; // also the dark trim: the under-body block, door bars, mirrors, grille, hood line
export const SPARK_SIDE_WALL = '#232731';
export const SPARK_RIM_DISC = '#20232c';
export const SPARK_SPOKE = '#d5d9e2';
export const SPARK_HEADLIGHT = '#eaf7ff';
export const SPARK_FOG_LIGHT = '#ffd9a8';
export const SPARK_TAIL_LIGHT = '#ff4b4b';
// The two colours of the baked shading (task 36.4.9b): the shadow is mixed toward the tint, the highlight toward warm white.
export const SPARK_SHADOW_TINT = '#1b2136';
export const SPARK_WARM_WHITE = '#fff1dc';

// ---- still used by subject-view.ts until the Spark car is built there (task 36.4.9c) -------------------

// The old car (subject-view.ts). Removed in task 36.4.9c with the Spark car.
export const CAR_BODY = '#c0392b';
export const CAR_CABIN = '#34495e';
export const CAR_WHEEL = '#111111';
export const CAR_FRONT_BAR = '#f1c40f';

// ---- contrast pairs -----------------------------------------------------------------------------------

/** WCAG 2.x minimum for text. Equal to CONTRAST_MIN_RATIO in logic/constants.ts (4.5), which the test uses. */
export const TEXT_CONTRAST_MIN = 4.5;
/** WCAG 2.x 1.4.11 minimum for non-text indicators (focus ring, selection border, marks). */
export const NON_TEXT_CONTRAST_MIN = 3;

export interface ColourPair {
  readonly label: string;
  readonly foreground: string;
  readonly background: string;
}

/** Every text-on-background pair the app shows. Each must reach 4.5 (Requirements 17.13, 19.1, 19.2). */
export const TEXT_PAIRS: readonly ColourPair[] = [
  { label: 'text on panel', foreground: TEXT, background: PANEL_BACKGROUND },
  { label: 'text on page', foreground: TEXT, background: PAGE_BACKGROUND },
  { label: 'text on control', foreground: TEXT, background: CONTROL_BACKGROUND },
  { label: 'text on view', foreground: TEXT, background: VIEW_BACKGROUND },
  { label: 'muted on panel', foreground: TEXT_MUTED, background: PANEL_BACKGROUND },
  { label: 'muted on page', foreground: TEXT_MUTED, background: PAGE_BACKGROUND },
  { label: 'muted on view', foreground: TEXT_MUTED, background: VIEW_BACKGROUND },
  { label: 'muted on control', foreground: TEXT_MUTED, background: CONTROL_BACKGROUND },
  { label: 'accent text on panel', foreground: ACCENT_TEXT, background: PANEL_BACKGROUND },
  { label: 'accent text on selected tint', foreground: ACCENT_TEXT, background: SELECTED_TINT },
  { label: 'text on accent, gradient start', foreground: TEXT_ON_ACCENT, background: ACCENT_GRADIENT_START },
  { label: 'text on accent, gradient mid', foreground: TEXT_ON_ACCENT, background: ACCENT_GRADIENT_MID },
  { label: 'text on accent, gradient end', foreground: TEXT_ON_ACCENT, background: ACCENT_GRADIENT_END },
  { label: 'warning on panel', foreground: WARNING, background: PANEL_BACKGROUND },
  { label: 'warning on page', foreground: WARNING, background: PAGE_BACKGROUND },
];

/** Non-text indicators on the background they sit on. Each must reach 3 (WCAG 1.4.11; Requirement 17.13). */
export const NON_TEXT_PAIRS: readonly ColourPair[] = [
  { label: 'accent on panel', foreground: ACCENT, background: PANEL_BACKGROUND },
  { label: 'strong on panel', foreground: CONTROL_BORDER, background: PANEL_BACKGROUND },
  { label: 'strong on control', foreground: CONTROL_BORDER, background: CONTROL_BACKGROUND },
  { label: 'orange fill on panel', foreground: ACCENT_GRADIENT_MID, background: PANEL_BACKGROUND },
  { label: 'focus ring on panel', foreground: FOCUS_RING, background: PANEL_BACKGROUND },
];
