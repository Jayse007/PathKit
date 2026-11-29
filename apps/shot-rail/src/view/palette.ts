// The app's colours as named "#rrggbb" strings (the format contrastRatio takes), grouped by role.
// Pure: no DOM, no three, no imports. The values are the ones already used in index.html (:root) and in the
// view files. index.html is NOT generated from this file: the CSS variables there are written by hand, and the
// contrast test (task 47.2) is what keeps the two honest. If a value changes here, change the same value there.
// three.js colours written as numbers (0x20242a) in the view files are the same colours as the strings below.

// Page and panels (index.html --page-bg, --panel-bg, --view-bg, --control-bg, --border).
export const PAGE_BACKGROUND = '#14171b';
export const PANEL_BACKGROUND = '#1b1f25';
export const VIEW_BACKGROUND = '#20242a'; // the 3D views and the stage overview
export const CONTROL_BACKGROUND = '#2a2f37'; // select, number input and button
export const BORDER = '#4a515c'; // panel border, tile border, ground-grid lines
// Plain BORDER (#4a515c) is 2.07:1 on the panel, so the input boxes need a lighter edge to reach 3:1 (WCAG 1.4.11).
export const CONTROL_BORDER = '#707986'; // inputs, menus and buttons

// Text (index.html --text, --text-muted).
export const TEXT = '#f2f2f2';
export const TEXT_MUTED = '#b4bcc8';

// Main camera and accent (index.html --focus; the main marker in the stage overview; the main tile border).
export const FOCUS_RING = '#2ee6c4';
export const MAIN_CAMERA = '#2ee6c4';

// Other cameras (stage-overview.ts OTHER_MARKER_COLOUR).
export const OTHER_CAMERA = '#e8e8e8';

// Rail (stage-overview.ts RAIL_COLOUR).
export const RAIL = '#6fa8ff';

// The one warm amber accent, reserved for warnings (index.html --warning). Always used with a text label.
export const WARNING = '#ffb000';

// Findings mark on the timeline (timeline.ts MARK_COLOUR). A non-text indicator: each finding is also listed as text.
// It passes 3:1 on the panel by about 0.04 and each finding is also listed as text, so the colour is left as it is.
export const FINDING_MARK = '#c0392b';

// Ground grid (main-view.ts, coverage-grid.ts, shot-strip.ts).
export const GRID_CENTRE_LINE = '#8a93a0';
export const GRID_LINE = '#4a515c';

// Subject: road and car (subject-view.ts).
export const ROAD = '#3a3f47';
export const ROAD_CENTRE_LINE = '#d8d8d8';
export const CAR_BODY = '#c0392b';
export const CAR_CABIN = '#34495e';
export const CAR_WHEEL = '#111111';
export const CAR_FRONT_BAR = '#f1c40f';

// Camera tile and shot-strip captions (coverage-grid.ts, shot-strip.ts): the same colours as the page.
export const CAPTION_BACKGROUND = PAGE_BACKGROUND;
export const CAPTION_TEXT = TEXT;

/** WCAG 2.x minimum for text. Equal to CONTRAST_MIN_RATIO in logic/constants.ts (4.5), which the test uses. */
export const TEXT_CONTRAST_MIN = 4.5;
/** WCAG 2.x 1.4.11 minimum for non-text indicators (focus ring, selection border, marks). */
export const NON_TEXT_CONTRAST_MIN = 3;

export interface ColourPair {
  readonly label: string;
  readonly foreground: string;
  readonly background: string;
}

/** Every text-on-background pair the app shows. Each must reach 4.5 (Requirements 19.1, 19.2). */
export const TEXT_PAIRS: readonly ColourPair[] = [
  { label: 'text on page', foreground: TEXT, background: PAGE_BACKGROUND },
  { label: 'text on panel', foreground: TEXT, background: PANEL_BACKGROUND },
  { label: 'text on control', foreground: TEXT, background: CONTROL_BACKGROUND },
  { label: 'text on view (fallback message)', foreground: TEXT, background: VIEW_BACKGROUND },
  { label: 'caption text on caption background', foreground: CAPTION_TEXT, background: CAPTION_BACKGROUND },
  { label: 'muted text on page', foreground: TEXT_MUTED, background: PAGE_BACKGROUND },
  { label: 'muted text on panel', foreground: TEXT_MUTED, background: PANEL_BACKGROUND },
  { label: 'warning text on panel', foreground: WARNING, background: PANEL_BACKGROUND },
];

/** Non-text indicators on the background they sit on. Each must reach 3 (WCAG 1.4.11). */
export const NON_TEXT_PAIRS: readonly ColourPair[] = [
  { label: 'focus ring on panel', foreground: FOCUS_RING, background: PANEL_BACKGROUND },
  { label: 'focus ring on page', foreground: FOCUS_RING, background: PAGE_BACKGROUND },
  { label: 'main tile border on caption background', foreground: MAIN_CAMERA, background: CAPTION_BACKGROUND },
  { label: 'findings mark on panel', foreground: FINDING_MARK, background: PANEL_BACKGROUND },
  { label: 'control border on panel', foreground: CONTROL_BORDER, background: PANEL_BACKGROUND },
  { label: 'control border on control', foreground: CONTROL_BORDER, background: CONTROL_BACKGROUND },
];
