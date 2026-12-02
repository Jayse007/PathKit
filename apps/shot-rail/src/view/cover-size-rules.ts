// Cover render size (task 36.4.5a, design R5). Pure: no DOM, no Three.js.
//
// A filmstrip picture or a camera tile is a box of any shape that shows a 16:9 render. The render is made just big
// enough to cover the box and is shown with `object-fit: cover`, so no part of the box is left empty. The size
// is in device pixels: the CSS size times the pixel ratio, with the ratio capped (DEVICE_PIXEL_RATIO_CAP).

import { DEVICE_PIXEL_RATIO_CAP } from '../logic/constants.js';

const FRAME_WIDTH_PARTS = 16;
const FRAME_HEIGHT_PARTS = 9;

export interface CoverSize {
  /** Whole device pixels. */
  readonly width: number;
  /** Whole device pixels. */
  readonly height: number;
}

function checkPositive(name: string, value: number): void {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
    throw new Error(`coverRenderSize: ${name} must be a finite number above 0, got ${String(value)}`);
  }
}

/**
 * The smallest 16:9 render, in whole device pixels, that covers a box of `boxWidth` x `boxHeight` CSS px.
 * In CSS px: width = ceil(max(boxWidth, boxHeight x 16 / 9)) and height = ceil(width x 9 / 16). Each is then
 * multiplied by min(devicePixelRatio, dprCap) and rounded up. `dprCap` defaults to DEVICE_PIXEL_RATIO_CAP (2).
 * Throws an Error naming the value when a size, the ratio or the cap is not a finite number above 0.
 */
export function coverRenderSize(
  boxWidth: number,
  boxHeight: number,
  devicePixelRatio: number,
  dprCap: number = DEVICE_PIXEL_RATIO_CAP,
): CoverSize {
  checkPositive('boxWidth', boxWidth);
  checkPositive('boxHeight', boxHeight);
  checkPositive('devicePixelRatio', devicePixelRatio);
  checkPositive('dprCap', dprCap);
  const cssWidth = Math.ceil(Math.max(boxWidth, (boxHeight * FRAME_WIDTH_PARTS) / FRAME_HEIGHT_PARTS));
  const cssHeight = Math.ceil((cssWidth * FRAME_HEIGHT_PARTS) / FRAME_WIDTH_PARTS);
  const ratio = Math.min(devicePixelRatio, dprCap);
  return { width: Math.ceil(cssWidth * ratio), height: Math.ceil(cssHeight * ratio) };
}
