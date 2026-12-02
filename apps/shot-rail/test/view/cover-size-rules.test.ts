// Cover render size (task 36.4.5a: design R5 and Property 21). A picture box (a filmstrip picture or a camera
// tile) is filled from a 16:9 render that covers it (shown with object-fit: cover). The expected sizes are worked
// by hand: w = ceil(max(boxWidth, boxHeight x 16 / 9)); h = ceil(w x 9 / 16); then each times the pixel ratio,
// capped, and rounded up.
//
// Source lines these tests should catch:
//   - compute the width from the box height only, or from the box width only (the rows with a tall or a wide box);
//   - forget the pixel-ratio cap (the dpr 3 row);
//   - round down instead of up.
import { describe, expect, it } from 'vitest';
import { coverRenderSize } from '../../src/view/cover-size-rules.js';

describe('coverRenderSize at pixel ratio 1', () => {
  it('a wide box (102 x 54): the width decides, 54 x 16 / 9 = 96 is smaller than 102', () => {
    expect(coverRenderSize(102, 54, 1)).toEqual({ width: 102, height: 58 }); // 102 x 9 / 16 = 57.375, rounded up
  });

  it('a tall box (88 x 70): the height decides, 70 x 16 / 9 = 124.44 rounds up to 125', () => {
    expect(coverRenderSize(88, 70, 1)).toEqual({ width: 125, height: 71 }); // 125 x 9 / 16 = 70.3125, rounded up
  });

  it('a box that is exactly 16:9 height-wise (124 x 72): 72 x 16 / 9 = 128 exactly', () => {
    expect(coverRenderSize(124, 72, 1)).toEqual({ width: 128, height: 72 });
  });

  it('a box that is exactly 16:9 (160 x 90) stays 160 x 90', () => {
    expect(coverRenderSize(160, 90, 1)).toEqual({ width: 160, height: 90 });
  });

  it('a box of a camera tile (126 x 72, about the 1366 right rail): 72 x 16 / 9 = 128 beats 126', () => {
    expect(coverRenderSize(126, 72, 1)).toEqual({ width: 128, height: 72 });
  });
});

describe('coverRenderSize with a pixel ratio', () => {
  it('multiplies by the ratio and rounds up (ratio 2)', () => {
    expect(coverRenderSize(102, 54, 2)).toEqual({ width: 204, height: 116 }); // 102 x 2, 58 x 2
  });

  it('rounds a fractional result up (ratio 1.5: 125 x 1.5 = 187.5, 71 x 1.5 = 106.5)', () => {
    expect(coverRenderSize(88, 70, 1.5)).toEqual({ width: 188, height: 107 });
  });

  it('caps the ratio at 2 by default (ratio 3 gives the ratio 2 answer)', () => {
    expect(coverRenderSize(102, 54, 3)).toEqual({ width: 204, height: 116 });
  });

  it('caps at the cap that is passed (ratio 3, cap 1.5)', () => {
    expect(coverRenderSize(88, 70, 3, 1.5)).toEqual({ width: 188, height: 107 });
  });
});

describe('coverRenderSize: bad input', () => {
  it('throws an Error naming the value for a size or ratio that is not a finite number above 0', () => {
    expect(() => coverRenderSize(0, 54, 1)).toThrow('0');
    expect(() => coverRenderSize(102, -1, 1)).toThrow('-1');
    expect(() => coverRenderSize(Number.NaN, 54, 1)).toThrow('NaN');
    expect(() => coverRenderSize(102, 54, 0)).toThrow('0');
    expect(() => coverRenderSize(102, 54, Infinity)).toThrow('Infinity');
    expect(() => coverRenderSize(102, 54, 1, 0)).toThrow('0');
  });
});
