// The Camera views tiles (task 36.4.7a: design R7, Requirements 7.1, 7.4, 7.5, 17.14, 18.1). Pure rules only:
// which slots the six places hold, and the texts a tile carries. Every expected value is written by hand from the
// design: the tile's aria-label is "cam-1, high angle, medium" (plus ", main camera") and its title is
// "cam-1: High angle · Medium". The slot count is the camera limit of Requirement 7.5 (6), written here as a literal.
//
// Source lines these tests should catch:
//   - forget the capital letters in the title ("cam-1: high angle · medium");
//   - leave ", main camera" out of the main tile's name, or add it to the others;
//   - keep an Add tile when all six cameras exist, or show a wrong number of empty slots.
import { describe, expect, it } from 'vitest';
import { TILE_SLOT_COUNT, tileAriaLabel, tileSlots, tileTitle } from '../../src/view/coverage-grid-rules.js';

describe('tileSlots: six places, cameras first, then the Add tile, then empty slots', () => {
  it('there are six places', () => {
    expect(TILE_SLOT_COUNT).toBe(6);
  });

  it.each([
    [0, true, 5],
    [1, true, 4],
    [2, true, 3],
    [3, true, 2],
    [4, true, 1],
    [5, true, 0],
    [6, false, 0],
  ])('%i cameras: Add tile %s, %i empty slots', (cameras, add, empty) => {
    expect(tileSlots(cameras)).toEqual({ add, empty });
  });

  it.each([[7], [-1], [1.5], [Number.NaN]])('throws an Error that names %s', (count) => {
    expect(() => tileSlots(count)).toThrowError(String(count));
  });
});

describe('tileAriaLabel: the name a screen reader reads', () => {
  it('names the camera, the angle and the framing', () => {
    expect(tileAriaLabel('cam-2', 'low angle', 'wide', false)).toBe('cam-2, low angle, wide');
  });

  it('adds ", main camera" for the main camera only', () => {
    expect(tileAriaLabel('cam-1', 'high angle', 'medium', true)).toBe('cam-1, high angle, medium, main camera');
    expect(tileAriaLabel('cam-1', 'high angle', 'medium', false)).toBe('cam-1, high angle, medium');
  });
});

describe('tileTitle: the tooltip and the Hint line', () => {
  it('"cam-1: High angle · Medium"', () => {
    expect(tileTitle('cam-1', 'high angle', 'medium')).toBe('cam-1: High angle · Medium');
  });

  it('every label gets a capital first letter', () => {
    expect(tileTitle('cam-3', 'eye level', 'close-up')).toBe('cam-3: Eye level · Close-up');
    expect(tileTitle('cam-4', 'overhead', 'wide')).toBe('cam-4: Overhead · Wide');
    expect(tileTitle('cam-5', 'low angle', 'medium')).toBe('cam-5: Low angle · Medium');
  });
});
