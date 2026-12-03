// Tour button icons, drawn in code in a 24 x 24 box (Requirement 16.1). No file, no hex colour: fill is currentColor.
// DOM only in createIcon. The path strings are plain data and are tested.

export type IconName = 'play' | 'pause' | 'stop';

export const ICON_PATHS: Readonly<Record<IconName, string>> = {
  play: 'M8 5L19 12L8 19Z',
  pause: 'M7 5h3.5v14H7z M13.5 5H17v14h-3.5z',
  stop: 'M6 6h12v12H6z',
};

const SVG_NS = 'http://www.w3.org/2000/svg';

/** An inline svg for the icon. aria-hidden and not focusable: the button carries the accessible name. */
export function createIcon(doc: Document, name: IconName): SVGSVGElement {
  const svg = doc.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  const path = doc.createElementNS(SVG_NS, 'path');
  path.setAttribute('d', ICON_PATHS[name]);
  path.setAttribute('fill', 'currentColor');
  svg.appendChild(path);
  return svg;
}
