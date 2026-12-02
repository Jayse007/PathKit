// Icons (task 36.4.3a, design R9): small inline SVG drawn in code, in strokes of `currentColor`, so an icon takes
// the colour of the text around it. No image, icon font or file from outside the repository (Requirement 2.4).
// It touches the DOM, so no test imports this file. Later tasks add the transport, dock and chevron icons here.
//
// Every icon is decorative: it has aria-hidden and the control that holds it has its own accessible name and
// tooltip (Requirement 18.1, design R9). Each icon is made on request; none is made per frame.

const SVG_NAMESPACE = 'http://www.w3.org/2000/svg';
const VIEW_BOX = '0 0 24 24';
const DEFAULT_SIZE_PX = 16;
const DEFAULT_STROKE_WIDTH = 1.75;

/** The path data of each line icon, in a 24 x 24 box (design R9). */
const LINE_ICON_PATHS = {
  x: 'M6 6L18 18 M18 6L6 18',
  plus: 'M12 5v14 M5 12h14',
  check: 'M5 12.5L10 17.5L19 7',
  chevron: 'M9 6L15 12L9 18',
} as const;

export type LineIconName = keyof typeof LINE_ICON_PATHS;

export interface LineIconOptions {
  /** Width and height in CSS px. Default 16. */
  readonly size?: number;
  /** Stroke width in the 24 x 24 box. Default 1.75 (the check on the check squares uses 2.4 on and 1.75 off). */
  readonly strokeWidth?: number;
}

/** The path data of each solid icon (filled with `currentColor`), in a 24 x 24 box (design R9). */
const SOLID_ICON_PATHS = {
  play: 'M8 5L19 12L8 19Z',
  pause: 'M7 5h3.5v14H7z M13.5 5H17v14h-3.5z',
  stepBack: 'M6 5h2v14H6z M19 5L9 12L19 19Z',
  stepForward: 'M16 5h2v14h-2z M5 5L15 12L5 19Z',
  diamond: 'M12 3L21 12L12 21L3 12Z',
} as const;

export type SolidIconName = keyof typeof SOLID_ICON_PATHS;

/** A new `<svg>` for a solid icon (the transport glyphs and the finding diamond): `currentColor` fill, aria-hidden. */
export function createSolidIcon(name: SolidIconName, size: number = DEFAULT_SIZE_PX): SVGSVGElement {
  const svg = document.createElementNS(SVG_NAMESPACE, 'svg');
  svg.setAttribute('viewBox', VIEW_BOX);
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('fill', 'currentColor');
  svg.setAttribute('stroke', 'none');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  const path = document.createElementNS(SVG_NAMESPACE, 'path');
  path.setAttribute('d', SOLID_ICON_PATHS[name]);
  svg.appendChild(path);
  return svg;
}

/** A new `<svg>` for a line icon (x, plus, check or chevron). `currentColor` strokes, round caps and joins, aria-hidden. */
export function createLineIcon(name: LineIconName, options: LineIconOptions = {}): SVGSVGElement {
  const size = options.size ?? DEFAULT_SIZE_PX;
  const strokeWidth = options.strokeWidth ?? DEFAULT_STROKE_WIDTH;
  const svg = document.createElementNS(SVG_NAMESPACE, 'svg');
  svg.setAttribute('viewBox', VIEW_BOX);
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', String(strokeWidth));
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  const path = document.createElementNS(SVG_NAMESPACE, 'path');
  path.setAttribute('d', LINE_ICON_PATHS[name]);
  svg.appendChild(path);
  return svg;
}
